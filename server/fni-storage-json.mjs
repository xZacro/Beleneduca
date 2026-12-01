import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import {
  buildCatalogAreaDtosFromSchema,
  buildCatalogIndicatorDtosFromSchema,
  buildFoundationSchoolRows,
  defaultIndicatorResponse,
  DEMO_SCHOOLS,
  DEFAULT_CYCLES,
  loadAreasSchema,
  normalizeWorkspaceSnapshot,
  defaultSubmissionRecord,
  isRecord,
} from "./fni-domain.mjs";
import { resolveApiDataDir } from "./fni-data-dir.mjs";
import { assertPermanentDeletionPlan, buildPermanentDeletionPlan } from "./fni-permanent-deletion.mjs";
import { assertCatalogDeletionPlan, buildCatalogDeletionPlan, buildDocumentCatalog } from "./fni-document-catalog.mjs";
import { assertRestorable, clearedTrashFields, isRecoverable, serializeTrashItem, trashFields } from "./fni-document-recovery.mjs";
import { assertPdfRequired, assertRequirementCurrent, nextRequirementTime, serializeDocumentRequirement } from "./fni-document-requirements.mjs";
import {
  assertEvidenceEditable,
  DocumentError,
  getLegacyDocumentId,
  serializeEvidence,
  serializePermanentDocument,
} from "./fni-documents.mjs";

// Persistencia JSON: pensada para desarrollo local y pruebas sin base externa.
const dataDir = resolveApiDataDir();
const dbPath = path.join(dataDir, "db.json");

function defaultDb() {
  return {
    workspaces: {},
    evidences: {},
    permanentDocuments: {},
    documentRequirements: {},
    meta: {
      cycles: {},
      catalogIndicators: {},
      seededAt: null,
      updatedAt: null,
    },
  };
}

function workspaceKey({ schoolId, cycleId }) {
  return `${schoolId}::${cycleId}`;
}

async function ensureDbFile() {
  try {
    await access(dbPath);
  } catch {
    await mkdir(dataDir, { recursive: true });
    await writeFile(dbPath, `${JSON.stringify(defaultDb(), null, 2)}\n`, "utf8");
  }
}

async function readDb() {
  await ensureDbFile();

  try {
    const raw = await readFile(dbPath, "utf8");
    const parsed = JSON.parse(raw);

    return {
      ...defaultDb(),
      ...parsed,
      workspaces: isRecord(parsed.workspaces) ? parsed.workspaces : {},
      documentRequirements: isRecord(parsed.documentRequirements) ? parsed.documentRequirements : {},
      meta: {
        ...defaultDb().meta,
        ...(isRecord(parsed.meta) ? parsed.meta : {}),
      },
    };
  } catch (error) {
    if (error.code === "ENOENT") return defaultDb();
    throw error;
  }
}

let writeQueue = Promise.resolve();

function updateDb(mutator) {
  const nextWrite = writeQueue.then(async () => {
    const db = await readDb();
    const result = await mutator(db);
    db.meta.updatedAt = new Date().toISOString();
    await mkdir(dataDir, { recursive: true });
    const pendingPath = `${dbPath}.tmp`;
    await writeFile(pendingPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");
    // Windows puede mantener abierta una lectura justo al reemplazar el archivo.
    // El reintento conserva el reemplazo atomico y la cola de escrituras.
    for (let attempt = 0; ; attempt += 1) {
      try { await rename(pendingPath, dbPath); break; }
      catch (error) {
        if (process.platform !== "win32" || !["EPERM", "EACCES", "EBUSY"].includes(error.code) || attempt >= 5) throw error;
        await delay(10 * (attempt + 1));
      }
    }
    return result;
  });

  writeQueue = nextWrite.catch(() => undefined);
  return nextWrite;
}

function getWorkspaceSnapshot(db, ref) {
  const key = workspaceKey(ref);
  const snapshot = normalizeWorkspaceSnapshot(db.workspaces[key]);
  snapshot.responses = Object.fromEntries(Object.entries(snapshot.responses).map(([id, response]) =>
    [id, { ...response, files: [], file: null }]
  ));
  for (const row of Object.values(db.evidences)) {
    if (row.deletedAt || row.schoolId !== ref.schoolId || row.cycleId !== ref.cycleId) continue;
    const response = snapshot.responses[row.indicatorId] ??= defaultIndicatorResponse();
    response.files.push(serializeEvidence(row));
    response.file = response.files[0];
  }
  for (const row of Object.values(db.documentRequirements)) {
    if (row.schoolId !== ref.schoolId || row.cycleId !== ref.cycleId) continue;
    const response = snapshot.responses[row.indicatorId] ??= defaultIndicatorResponse();
    response.documentRequirement = serializeDocumentRequirement(row);
  }
  return snapshot;
}

function setWorkspaceSnapshot(db, ref, snapshotPatch) {
  const key = workspaceKey(ref);
  const current = normalizeWorkspaceSnapshot(db.workspaces[key]);

  db.workspaces[key] = {
    ...current,
    ...snapshotPatch,
  };

}

function scopedEvidence(db, ref, indicatorId) {
  return Object.values(db.evidences).filter((row) =>
    !row.deletedAt && row.schoolId === ref.schoolId && row.cycleId === ref.cycleId && row.indicatorId === indicatorId
  );
}

function editWorkspaceEvidence(ref, schoolUser, edit) {
  return updateDb(async (db) => {
    const cycle = cycleExists(db, ref.cycleId) ? getCycleSnapshot(db, ref.cycleId) : null;
    const { submission } = normalizeWorkspaceSnapshot(db.workspaces[workspaceKey(ref)]);
    assertEvidenceEditable({ cycle, submissionStatus: submission.status, schoolUser });
    if (!DEMO_SCHOOLS.some((school) => school.id === ref.schoolId)) {
      throw new DocumentError(404, "No se encontró el colegio.");
    }
    return edit(db);
  });
}

function editEvidence(ref, indicatorId, schoolUser, edit, { removing = false, allowNotApplicable = false } = {}) {
  return editWorkspaceEvidence(ref, schoolUser, async (db) => {
    const schema = await loadAreasSchema();
    if (!removing && !schema.some((area) => area.indicators.some((indicator) =>
      indicator.id === indicatorId && indicator.hasDocumentFields
    ))) {
      throw new DocumentError(404, "El indicador no admite evidencias.");
    }
    if (!removing && !allowNotApplicable) assertPdfRequired(db.documentRequirements[`${workspaceKey(ref)}::${indicatorId}`]);
    const result = await edit(db, scopedEvidence(db, ref, indicatorId));
    return { ...result, files: scopedEvidence(db, ref, indicatorId).map(serializeEvidence) };
  });
}

function migrateLegacyEvidence(db) {
  for (const [key, workspace] of Object.entries(db.workspaces)) {
    const [schoolId, cycleId] = key.split("::");
    for (const [indicatorId, response] of Object.entries(workspace.responses ?? {})) {
      const files = Array.isArray(response?.files) ? response.files : response?.file ? [response.file] : [];
      for (const [index, file] of files.entries()) {
        if (!file?.name) continue;
        const id = `legacy:${key}:${indicatorId}:${index}`;
        const date = new Date(file.uploadedAt ?? response.updatedAt ?? Date.now());
        db.evidences[id] = {
          id, schoolId, cycleId, indicatorId, name: file.name, sizeBytes: file.size ?? 0,
          uploadedAt: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString(),
          legacyStorageKey: file.downloadUrl ?? file.dataUrl ?? (file.id ? `doc:${file.id}` : ""),
        };
      }
      if (isRecord(response)) {
        delete response.file;
        delete response.files;
      }
    }
  }
}

function withSuccessor(db, row) {
  return {
    ...row,
    successor: Object.values(db.permanentDocuments).some((candidate) => candidate.supersedesId === row.id),
  };
}

async function permanentDeletionPlan(db, schoolId, ids) {
  const schema = await loadAreasSchema();
  const labels = new Map(schema.flatMap((area) => area.indicators.map((indicator) => [indicator.id, indicator.name])));
  const uses = Object.values(db.evidences).filter((row) => ids.includes(row.permanentDocumentId)).map((row) => {
    const cycle = cycleExists(db, row.cycleId) ? getCycleSnapshot(db, row.cycleId) : null;
    return { ...row, indicatorLabel: labels.get(row.indicatorId) ?? "Indicador del ciclo", cycleName: cycle?.name ?? `Ciclo ${row.cycleId}`,
      preserved: !cycle || Boolean(cycle.closedAt) || ["CLOSED", "ARCHIVED"].includes(cycle.status) };
  });
  return buildPermanentDeletionPlan(schoolId, ids, Object.values(db.permanentDocuments).map((row) => withSuccessor(db, row)), uses);
}

function getCycleMetaStore(db) {
  if (!isRecord(db.meta.cycles)) {
    db.meta.cycles = {};
  }

  return db.meta.cycles;
}

async function documentCatalog(db, schoolId = "") {
  const schema = await loadAreasSchema();
  return buildDocumentCatalog({
    schools: DEMO_SCHOOLS,
    cycles: [...new Set([...DEFAULT_CYCLES.map((row) => row.id), ...Object.keys(db.meta.cycles)])].map((id) => getCycleSnapshot(db, id)),
    indicators: schema.flatMap((area) => area.indicators.map((row) => ({ ...row, areaId: area.id, areaName: area.name }))),
    evidences: Object.values(db.evidences).filter((row) => !schoolId || row.schoolId === schoolId),
    permanents: Object.values(db.permanentDocuments).filter((row) => !schoolId || row.schoolId === schoolId).map((row) => withSuccessor(db, row)),
  });
}

function getCatalogIndicatorMetaStore(db) {
  if (!isRecord(db.meta.catalogIndicators)) {
    db.meta.catalogIndicators = {};
  }

  return db.meta.catalogIndicators;
}

function hasOwn(object, key) {
  return Boolean(object) && Object.prototype.hasOwnProperty.call(object, key);
}

function hasKnownCycle(cycleId) {
  return DEFAULT_CYCLES.some((cycle) => cycle.id === cycleId);
}

function cycleExists(db, cycleId) {
  const cycles = getCycleMetaStore(db);
  return hasKnownCycle(cycleId) || isRecord(cycles[cycleId]);
}

function getCycleSnapshot(db, cycleId) {
  const knownCycle = DEFAULT_CYCLES.find((cycle) => cycle.id === cycleId);
  const overrides = getCycleMetaStore(db)[cycleId];
  const name =
    typeof overrides?.name === "string" && overrides.name.trim()
      ? overrides.name
      : knownCycle?.name ?? `Ciclo ${cycleId}`;
  const startsAt = hasOwn(overrides, "startsAt")
    ? overrides.startsAt ?? null
    : knownCycle?.startsAt?.toISOString?.() ?? null;
  const endsAt = hasOwn(overrides, "endsAt")
    ? overrides.endsAt ?? null
    : knownCycle?.endsAt?.toISOString?.() ?? null;
  const closedAt = hasOwn(overrides, "closedAt")
    ? overrides.closedAt ?? null
    : knownCycle?.closedAt?.toISOString?.() ?? null;
  const baseStatus =
    typeof overrides?.status === "string" ? overrides.status : knownCycle?.status ?? "OPEN";
  const status = closedAt ? "CLOSED" : baseStatus === "ARCHIVED" ? "ARCHIVED" : "OPEN";

  return {
    id: cycleId,
    name,
    status,
    startsAt,
    endsAt,
    closedAt,
    isClosed: Boolean(closedAt || status === "CLOSED"),
  };
}

function saveCycleSnapshot(db, cycleId, patch) {
  const cycles = getCycleMetaStore(db);
  const current = getCycleSnapshot(db, cycleId);

  cycles[cycleId] = {
    ...(isRecord(cycles[cycleId]) ? cycles[cycleId] : {}),
    name: patch.name ?? current.name,
    status: patch.status ?? current.status,
    startsAt: patch.startsAt === undefined ? current.startsAt : patch.startsAt,
    endsAt: patch.endsAt === undefined ? current.endsAt : patch.endsAt,
    closedAt: patch.closedAt === undefined ? current.closedAt : patch.closedAt,
  };

  return getCycleSnapshot(db, cycleId);
}

function buildDashboardIssues({ areasSchema, cycleId, getWorkspaceSnapshot }) {
  const areaById = new Map(areasSchema.map((area) => [area.id, area]));
  const indicatorById = new Map(
    buildCatalogIndicatorDtosFromSchema(areasSchema).map((indicator) => [indicator.id, indicator])
  );
  const schoolById = new Map(DEMO_SCHOOLS.map((school) => [school.id, school]));

  return DEMO_SCHOOLS.flatMap((school) => {
    const workspace = getWorkspaceSnapshot({ schoolId: school.id, cycleId });

    return Object.entries(workspace.reviews ?? {})
      .filter(([, review]) => review?.status === "observado" || review?.status === "bloqueado")
      .map(([indicatorId, review]) => {
        const indicator = indicatorById.get(indicatorId);
        const area = indicator ? areaById.get(indicator.areaId) : null;
        const schoolInfo = schoolById.get(school.id);

        return {
          schoolId: school.id,
          schoolCode: schoolInfo?.code ?? school.id,
          schoolName: schoolInfo?.name ?? school.id,
          indicatorId,
          indicatorCode: indicator?.code ?? indicatorId,
          indicatorName: indicator?.name ?? indicatorId,
          areaId: indicator?.areaId ?? null,
          areaName: area?.name ?? null,
          reviewStatus: review.status,
          detail: review.reviewComment?.trim() || "Sin detalle registrado.",
          reviewedAt: review.reviewedAt ?? null,
        };
      });
  }).sort((left, right) => {
    const leftTime = left.reviewedAt ? new Date(left.reviewedAt).getTime() : 0;
    const rightTime = right.reviewedAt ? new Date(right.reviewedAt).getTime() : 0;
    return rightTime - leftTime;
  });
}

function buildCatalogIndicatorMap(areasSchema) {
  return new Map(buildCatalogIndicatorDtosFromSchema(areasSchema).map((indicator) => [indicator.id, indicator]));
}

function mergeCatalogIndicator(baseIndicator, override) {
  if (!baseIndicator) return null;

  if (!isRecord(override)) {
    return baseIndicator;
  }

  return {
    ...baseIndicator,
    ...(typeof override.name === "string" && override.name.trim() ? { name: override.name.trim() } : {}),
    ...(typeof override.order === "number" ? { order: override.order } : {}),
    ...(override.status === "active" || override.status === "inactive" ? { status: override.status } : {}),
  };
}

export function createJsonStorage() {
  return {
    // El modo JSON expone la misma superficie que Prisma para no tocar el frontend.
    mode: "json",
    description: dbPath,
    async init() {
      await ensureDbFile();
      const db = await readDb();
      const hasLegacyEvidence = Object.values(db.workspaces).some((workspace) =>
        Object.values(workspace.responses ?? {}).some((response) => response?.file || response?.files?.length)
      );
      if (hasLegacyEvidence) await updateDb(migrateLegacyEvidence);
    },
    async checkReadiness() {
      const db = await readDb();
      return {
        ok: true,
        mode: "json",
        dataFile: dbPath,
        workspaceCount: Object.keys(db.workspaces ?? {}).length,
        updatedAt: db.meta.updatedAt ?? null,
      };
    },
    async countDocuments() {
      const db = await readDb();
      return Object.values(db.evidences).filter((row) =>
        row.legacyStorageKey == null && !row.permanentDocumentId && (!row.deletedAt || row.restoreUntil)
      ).length + Object.values(db.permanentDocuments).filter((row) => !row.deletedAt || row.restoreUntil || Object.values(db.evidences).some((evidence) => evidence.permanentDocumentId === row.id)).length;
    },
    async close() {},
    async getWorkspace(ref) {
      const db = await readDb();
      return getWorkspaceSnapshot(db, ref);
    },
    async listDocumentCatalog(schoolId) {
      return documentCatalog(await readDb(), schoolId);
    },
    async previewCatalogDeletion(selected) {
      return buildCatalogDeletionPlan(await documentCatalog(await readDb()), selected);
    },
    async deleteCatalogDocuments(selected, token, deletedByName) {
      return updateDb(async (db) => {
        const plan = buildCatalogDeletionPlan(await documentCatalog(db), selected);
        assertCatalogDeletionPlan(plan, token);
        const fields = trashFields(deletedByName);
        for (const document of plan.documents) {
          if (document.kind === "permanent") {
            for (const use of document.uses) if (!use.closed) delete db.evidences[use.evidenceId];
            Object.assign(db.permanentDocuments[document.id], fields);
          } else Object.assign(db.evidences[document.id], fields);
        }
        return plan;
      });
    },
    async saveResponses(ref, responses) {
      await updateDb((db) => {
        const answers = Object.fromEntries(Object.entries(responses).map(([indicatorId, response]) => {
          const payload = isRecord(response) ? response : {};
          return [indicatorId, {
            answers: isRecord(payload.answers) ? payload.answers : {},
            comments: typeof payload.comments === "string" ? payload.comments : "",
            documentRef: typeof payload.documentRef === "string" ? payload.documentRef : "",
            updatedAt: payload.updatedAt ?? new Date().toISOString(),
          }];
        }));
        setWorkspaceSnapshot(db, ref, { responses: answers });
      });
    },
    async setDocumentRequirement(ref, indicatorId, schoolUser, input, updatedByName) {
      return editEvidence(ref, indicatorId, schoolUser, (db, files) => {
        const key = `${workspaceKey(ref)}::${indicatorId}`;
        const current = db.documentRequirements[key];
        assertRequirementCurrent(current, input.expectedUpdatedAt);
        if (input.notApplicable && files.length) throw new DocumentError(409, "Este indicador ya tiene PDF. Elimínalos o desvincúlalos antes de marcar No aplica.");
        const previous = serializeDocumentRequirement(current);
        const row = { ...ref, indicatorId, notApplicable: input.notApplicable, reason: input.reason, updatedAt: nextRequirementTime(current), updatedByName };
        db.documentRequirements[key] = row;
        return { changed: true, previous, documentRequirement: serializeDocumentRequirement(row) };
      }, { allowNotApplicable: true });
    },
    async getEvidence(id) {
      const db = await readDb();
      const row = Object.hasOwn(db.evidences, id) ? db.evidences[id] : null;
      return row && !row.deletedAt ? { ...row, workspace: { schoolId: row.schoolId, cycleId: row.cycleId } } : null;
    },
    async findLegacyEvidence(legacyId, ref) {
      const db = await readDb();
      const row = scopedEvidence(db, ref, ref.indicatorId).find((evidence) =>
        getLegacyDocumentId(evidence.legacyStorageKey) === legacyId
      );
      return row ? { ...row, workspace: { schoolId: row.schoolId, cycleId: row.cycleId } } : null;
    },
    async hasLegacyFileReference(legacyId, ref, excludeId) {
      const db = await readDb();
      return Object.values(db.evidences).some((row) => row.id !== excludeId && row.schoolId === ref.schoolId && row.cycleId === ref.cycleId && row.indicatorId === ref.indicatorId && (!row.deletedAt || isRecoverable(row)) && getLegacyDocumentId(row.legacyStorageKey) === legacyId);
    },
    async saveEvidence(ref, indicatorId, schoolUser, { id, name, sizeBytes, uploadKey, replaceId, deletedByName }) {
      return editEvidence(ref, indicatorId, schoolUser, (db, rows) => {
        const previous = uploadKey && Object.values(db.evidences).find((row) => row.schoolId === ref.schoolId && row.cycleId === ref.cycleId && row.indicatorId === indicatorId && row.uploadKey === uploadKey);
        if (previous?.deletedAt) throw new DocumentError(409, "Ese archivo está en la papelera. Actualiza la lista o selecciona el PDF de nuevo.");
        if (previous) return { document: serializeEvidence(previous) };
        const removed = replaceId ? rows.find((row) => row.id === replaceId) : null;
        if (replaceId && (!removed || removed.permanentDocumentId)) {
          throw new DocumentError(409, "El PDF que quieres reemplazar ya no está disponible en este indicador.");
        }
        const row = { id, ...ref, indicatorId, name, sizeBytes, uploadKey, uploadedAt: new Date().toISOString() };
        db.evidences[id] = row;
        if (removed) Object.assign(removed, trashFields(deletedByName));
        return { changed: true, document: serializeEvidence(row), removed };
      });
    },
    async linkPermanentEvidence(ref, indicatorId, schoolUser, { id, documentId }) {
      return editEvidence(ref, indicatorId, schoolUser, (db, rows) => {
        const previous = rows.find((row) => row.permanentDocumentId === documentId);
        if (previous) return { document: serializeEvidence(previous) };
        const document = db.permanentDocuments[documentId];
        if (!document || document.deletedAt || document.schoolId !== ref.schoolId ||
            withSuccessor(db, document).successor) {
          throw new DocumentError(404, "Ese documento permanente no está disponible para vincular. Actualiza la lista y selecciona una versión actual de este colegio.");
        }
        const row = {
          id, ...ref, indicatorId, permanentDocumentId: documentId,
          name: document.name, sizeBytes: document.sizeBytes, uploadedAt: new Date().toISOString(),
        };
        db.evidences[id] = row;
        return { changed: true, document: serializeEvidence(row) };
      });
    },
    async removeEvidence(ref, indicatorId, schoolUser, id, deletedByName) {
      return editEvidence(ref, indicatorId, schoolUser, (db, rows) => {
        const removed = rows.find((row) => row.id === id);
        if (removed?.permanentDocumentId) delete db.evidences[id];
        else if (removed) Object.assign(removed, trashFields(deletedByName));
        return { changed: Boolean(removed), removed };
      }, { removing: true });
    },
    async removeEvidenceBatch(ref, schoolUser, ids, deletedByName) {
      return editWorkspaceEvidence(ref, schoolUser, (db) => {
        const removed = ids.map((id) => Object.hasOwn(db.evidences, id) ? db.evidences[id] : null);
        if (removed.some((row) => !row || row.deletedAt || row.schoolId !== ref.schoolId || row.cycleId !== ref.cycleId)) {
          throw new DocumentError(409, "La selección cambió o contiene documentos de otro ciclo o colegio. Actualiza la lista e inténtalo nuevamente.");
        }
        for (const row of removed) {
          if (row.permanentDocumentId) delete db.evidences[row.id];
          else Object.assign(row, trashFields(deletedByName));
        }
        const indicators = Object.fromEntries([...new Set(removed.map((row) => row.indicatorId))].map((id) =>
          [id, scopedEvidence(db, ref, id).map(serializeEvidence)]
        ));
        return { changed: true, removed, indicators };
      });
    },
    async listPermanentDocuments(schoolId) {
      const db = await readDb();
      return Object.values(db.permanentDocuments)
        .filter((row) => row.schoolId === schoolId && !row.deletedAt)
        .sort((left, right) => right.uploadedAt.localeCompare(left.uploadedAt))
        .map((row) => serializePermanentDocument(withSuccessor(db, row)));
    },
    async getPermanentDocument(id) {
      const db = await readDb();
      return Object.hasOwn(db.permanentDocuments, id) ? db.permanentDocuments[id] : null;
    },
    async hasPermanentEvidence(id) {
      const db = await readDb();
      return Object.values(db.evidences).some((row) => row.permanentDocumentId === id);
    },
    async previewPermanentDeletion(schoolId, ids) {
      return permanentDeletionPlan(await readDb(), schoolId, ids);
    },
    async deletePermanentDocuments(schoolId, ids, token, deletedByName) {
      return updateDb(async (db) => {
        const plan = await permanentDeletionPlan(db, schoolId, ids);
        assertPermanentDeletionPlan(plan, token);
        for (const item of plan.documents) {
          for (const use of item.uses) if (!use.preserved) delete db.evidences[use.evidenceId];
          Object.assign(db.permanentDocuments[item.id], trashFields(deletedByName));
        }
        return plan;
      });
    },
    async getTrashDocument(id, kind) {
      const db = await readDb();
      const rows = kind === "permanent" ? db.permanentDocuments : db.evidences;
      return Object.hasOwn(rows, id) ? rows[id] : null;
    },
    async listDocumentTrash(schoolId, includePermanents, schoolUser) {
      const db = await readDb();
      const schema = await loadAreasSchema();
      const indicators = schema.flatMap((area) => area.indicators);
      const evidence = Object.values(db.evidences).filter((row) => row.schoolId === schoolId && isRecoverable(row)).map((row) => {
        const indicator = indicators.find((item) => item.id === row.indicatorId);
        return serializeTrashItem(row, "evidence", {
          cycle: cycleExists(db, row.cycleId) ? getCycleSnapshot(db, row.cycleId) : null,
          indicatorName: indicator?.name ?? row.indicatorId, hasDocumentFields: Boolean(indicator?.hasDocumentFields),
          submissionStatus: normalizeWorkspaceSnapshot(db.workspaces[workspaceKey(row)]).submission.status, schoolUser,
          documentNotApplicable: db.documentRequirements[`${workspaceKey(row)}::${row.indicatorId}`]?.notApplicable,
        });
      });
      const permanent = includePermanents ? Object.values(db.permanentDocuments).filter((row) => row.schoolId === schoolId && isRecoverable(row)).map((row) => serializeTrashItem(row, "permanent", { isCurrent: !withSuccessor(db, row).successor })) : [];
      return [...evidence, ...permanent].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt) || a.id.localeCompare(b.id));
    },
    async restoreDocument(target, kind, schoolUser, deletedAt, checkFile) {
      if (kind === "permanent") return updateDb(async (db) => {
        const row = db.permanentDocuments[target.id];
        if (!row || row.schoolId !== target.schoolId) throw new DocumentError(404, "Documento no encontrado.");
        assertRestorable(row, deletedAt);
        await checkFile(row);
        Object.assign(row, clearedTrashFields);
      });
      return editEvidence({ schoolId: target.schoolId, cycleId: target.cycleId }, target.indicatorId, schoolUser, async (db) => {
        const row = db.evidences[target.id];
        if (!row || row.schoolId !== target.schoolId || row.cycleId !== target.cycleId || row.indicatorId !== target.indicatorId) throw new DocumentError(404, "Documento no encontrado.");
        assertRestorable(row, deletedAt);
        await checkFile(row);
        Object.assign(row, clearedTrashFields);
        return { changed: true };
      });
    },
    async purgeExpiredTrash(cleanup, now = new Date()) {
      return updateDb(async (db) => {
        const candidates = [["evidence", db.evidences], ["permanent", db.permanentDocuments]].flatMap(([kind, rows]) => Object.values(rows).filter((row) => row.deletedAt && row.restoreUntil && new Date(row.restoreUntil) <= now).map((row) => ({ row, kind }))).slice(0, 100);
        const purged = [];
        for (const { row, kind } of candidates) {
          const referenced = kind === "permanent" && Object.values(db.evidences).some((use) => use.permanentDocumentId === row.id);
          await cleanup(row, kind, referenced);
          row.restoreUntil = null;
          row.deletedByName = null;
          purged.push({ id: row.id, kind, schoolId: row.schoolId });
        }
        return purged;
      });
    },
    async savePermanentDocument({ id, schoolId, category, name, sizeBytes, uploadKey, supersedesId }) {
      return updateDb((db) => {
        if (!DEMO_SCHOOLS.some((school) => school.id === schoolId)) {
          throw new DocumentError(404, "No se encontró el colegio.");
        }
        const previous = uploadKey && Object.values(db.permanentDocuments).find((row) =>
          row.schoolId === schoolId && row.uploadKey === uploadKey
        );
        if (previous?.deletedAt) throw new DocumentError(409, "Ese documento se eliminó. Selecciona el archivo de nuevo para volver a cargarlo.");
        if (previous) return { document: serializePermanentDocument(withSuccessor(db, previous)) };
        if (supersedesId) {
          const superseded = db.permanentDocuments[supersedesId];
          if (!superseded || superseded.deletedAt || superseded.schoolId !== schoolId || superseded.category !== category ||
              withSuccessor(db, superseded).successor) {
            throw new DocumentError(409, "La versión anterior ya no está vigente en esta categoría.");
          }
        }
        const row = { id, schoolId, category, name, sizeBytes, uploadKey, supersedesId, uploadedAt: new Date().toISOString() };
        db.permanentDocuments[id] = row;
        return { changed: true, document: serializePermanentDocument(row) };
      });
    },
    async saveReviews(ref, reviews) {
      await updateDb((db) => {
        setWorkspaceSnapshot(db, ref, { reviews });
      });
    },
    async saveSubmission(ref, submission) {
      await updateDb((db) => {
        setWorkspaceSnapshot(db, ref, {
          submission: {
            ...defaultSubmissionRecord(),
            ...submission,
          },
        });
      });
    },
    async listFoundationSchools(cycleId) {
      const [areasSchema, db] = await Promise.all([loadAreasSchema(), readDb()]);

      return buildFoundationSchoolRows({
        cycleId,
        areasSchema,
        getWorkspaceSnapshot: (ref) => getWorkspaceSnapshot(db, ref),
      });
    },
    async getManagementDashboard(cycleId) {
      const [areasSchema, db] = await Promise.all([loadAreasSchema(), readDb()]);
      const schools = buildFoundationSchoolRows({
        cycleId,
        areasSchema,
        getWorkspaceSnapshot: (ref) => getWorkspaceSnapshot(db, ref),
      }).map((row) => {
        const workspace = getWorkspaceSnapshot(db, { schoolId: row.id, cycleId });

        return {
          ...row,
          lastActivityAt: row.lastActivityAt ?? null,
          pendingCount: row.pendingCount ?? 0,
          observedCount: row.observedCount ?? 0,
          blockingCount: row.blockingCount ?? 0,
          missingEvidenceCount: row.missingEvidenceCount ?? 0,
          submitted: workspace.submission.status !== "borrador",
        };
      });

      return {
        cycle: getCycleSnapshot(db, cycleId),
        schools,
        issues: buildDashboardIssues({
          areasSchema,
          cycleId,
          getWorkspaceSnapshot: (ref) => getWorkspaceSnapshot(db, ref),
        }),
      };
    },
    async createCycle(payload) {
      return updateDb((db) => {
        if (cycleExists(db, payload.id)) {
          throw new Error(`Ya existe un ciclo con id ${payload.id}.`);
        }

        return saveCycleSnapshot(db, payload.id, {
          name: payload.name,
          status: "OPEN",
          startsAt: payload.startsAt ?? null,
          endsAt: payload.endsAt ?? null,
          closedAt: null,
        });
      });
    },
    async updateCycle(cycleId, payload) {
      return updateDb((db) => {
        if (!cycleExists(db, cycleId)) {
          throw new Error(`No se encontro el ciclo ${cycleId}.`);
        }

        return saveCycleSnapshot(db, cycleId, {
          name: payload.name,
          startsAt: payload.startsAt ?? null,
          endsAt: payload.endsAt ?? null,
        });
      });
    },
    async closeCycle(cycleId) {
      return updateDb((db) => {
        return saveCycleSnapshot(db, cycleId, {
          status: "CLOSED",
          closedAt: new Date().toISOString(),
        });
      });
    },
    async reopenCycle(cycleId) {
      return updateDb((db) => {
        if (!cycleExists(db, cycleId)) {
          throw new Error(`No se encontro el ciclo ${cycleId}.`);
        }

        return saveCycleSnapshot(db, cycleId, {
          status: "OPEN",
          closedAt: null,
        });
      });
    },
    async listAreas() {
      const areasSchema = await loadAreasSchema();
      return buildCatalogAreaDtosFromSchema(areasSchema);
    },
    async listIndicators(filters = {}) {
      const areasSchema = await loadAreasSchema();
      const rows = buildCatalogIndicatorDtosFromSchema(areasSchema);
      const overrides = getCatalogIndicatorMetaStore(await readDb());
      const q = filters.q?.trim().toLowerCase() ?? "";

      return rows
        .map((indicator) => mergeCatalogIndicator(indicator, overrides[indicator.id]) ?? indicator)
        .filter((indicator) => {
        if (filters.areaId && indicator.areaId !== filters.areaId) return false;
        if (filters.status && filters.status !== "all" && indicator.status !== filters.status) return false;
        if (!q) return true;

        return (
          indicator.name.toLowerCase().includes(q) ||
          indicator.code.toLowerCase().includes(q) ||
          indicator.id.toLowerCase().includes(q)
        );
        })
        .sort((left, right) => {
          const areaCompare = left.areaId.localeCompare(right.areaId);
          if (areaCompare !== 0) return areaCompare;
          return left.order - right.order;
        });
    },
    async getIndicator(indicatorId) {
      const areasSchema = await loadAreasSchema();
      const indicators = buildCatalogIndicatorDtosFromSchema(areasSchema);
      const overrides = getCatalogIndicatorMetaStore(await readDb());
      const baseIndicator = indicators.find((row) => row.id === indicatorId) ?? null;
      return mergeCatalogIndicator(baseIndicator, overrides[indicatorId]);
    },
    async updateIndicator(indicatorId, payload) {
      const areasSchema = await loadAreasSchema();
      const baseIndicator = buildCatalogIndicatorMap(areasSchema).get(indicatorId);

      if (!baseIndicator) {
        throw new Error(`No se encontro el indicador ${indicatorId}.`);
      }

      return updateDb((db) => {
        const catalogIndicators = getCatalogIndicatorMetaStore(db);
        catalogIndicators[indicatorId] = {
          ...(isRecord(catalogIndicators[indicatorId]) ? catalogIndicators[indicatorId] : {}),
          name: payload.name,
          order: payload.order,
          status: payload.status,
        };

        return mergeCatalogIndicator(baseIndicator, catalogIndicators[indicatorId]);
      });
    },
    async seedCatalog() {
      const areasSchema = await loadAreasSchema();
      const indicators = buildCatalogIndicatorDtosFromSchema(areasSchema);
      const cycles = ["2025", "2026"];

      const createdWorkspaces = await updateDb((db) => {
        let created = 0;

        for (const school of DEMO_SCHOOLS) {
          for (const cycleId of cycles) {
            const key = workspaceKey({ schoolId: school.id, cycleId });
            if (!db.workspaces[key]) {
              db.workspaces[key] = normalizeWorkspaceSnapshot({});
              created += 1;
            }
          }
        }

        db.meta.seededAt = new Date().toISOString();
        return created;
      });

      return {
        ok: true,
        areas: areasSchema.length,
        indicators: indicators.length,
        workspaces: createdWorkspaces,
      };
    },
  };
}
