import "dotenv/config";
import { parseDocumentRequirement } from "../server/fni-document-requirements.mjs";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildFoundationSchoolRows,
  defaultSubmissionRecord,
  defaultIndicatorResponse,
  DEFAULT_CYCLES,
  DEMO_SCHOOLS,
  isRecord,
  loadAreasSchema,
  normalizeWorkspaceSnapshot,
  toDateOrNull,
} from "../server/fni-domain.mjs";
import {
  getDocumentMeta,
  getLegacyDocumentId,
  readManagedPdf,
  upsertDocumentFromBuffer,
} from "../server/fni-documents.mjs";
import { seedReferenceData } from "../server/fni-reference-data.mjs";
import { createPrismaClient } from "../server/prisma-client.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultSourcePath = path.resolve(__dirname, "..", "server", ".data", "db.json");

function resolveSourcePath() {
  if (!process.argv[2]) {
    return defaultSourcePath;
  }

  return path.resolve(process.cwd(), process.argv[2]);
}

function parseWorkspaceKey(key) {
  const [schoolId, cycleId] = String(key).split("::");

  if (!schoolId || !cycleId) {
    throw new Error(`Workspace invalido en import JSON: ${key}`);
  }

  return { schoolId, cycleId };
}

function normalizeCatalogSchool(ref) {
  const knownSchool = DEMO_SCHOOLS.find((school) => school.id === ref.schoolId);

  return (
    knownSchool ?? {
      id: ref.schoolId,
      code: ref.schoolId.toUpperCase().slice(0, 12),
      name: `Colegio ${ref.schoolId}`,
      managerName: null,
      managerEmail: null,
    }
  );
}

function normalizeCatalogCycle(ref) {
  const knownCycle = DEFAULT_CYCLES.find((cycle) => cycle.id === ref.cycleId);

  return (
    knownCycle ?? {
      id: ref.cycleId,
      name: `Ciclo ${ref.cycleId}`,
      status: "OPEN",
      startsAt: null,
      endsAt: null,
      closedAt: null,
    }
  );
}

function reviewStatusToDb(status) {
  switch (status) {
    case "aprobado":
      return "APROBADO";
    case "observado":
      return "OBSERVADO";
    case "bloqueado":
      return "BLOQUEADO";
    default:
      return "PENDIENTE";
  }
}

function submissionStatusToDb(status) {
  switch (status) {
    case "enviado":
      return "ENVIADO";
    case "devuelto":
      return "DEVUELTO";
    case "aprobado":
      return "APROBADO";
    default:
      return "BORRADOR";
  }
}

function workspaceReviewStatusToDb(status) {
  switch (status) {
    case "APPROVED":
      return "APPROVED";
    case "OBSERVED":
      return "OBSERVED";
    case "BLOCKED":
      return "BLOCKED";
    case "IN_REVIEW":
      return "IN_REVIEW";
    default:
      return "PENDING";
  }
}

function parseFileHref(value) {
  if (!value || typeof value !== "string") return null;

  return value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:") ||
    value.startsWith("/")
    ? value
    : null;
}

function extractInternalDocumentId(value) {
  if (!value || typeof value !== "string") return null;
  const pathname = value.replace(/^https?:\/\/[^/]+/i, "");
  return getLegacyDocumentId(pathname);
}

function parsePdfDataUrl(value) {
  if (!value || typeof value !== "string") return null;

  const match = value.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.+)$/i);
  if (!match) {
    return null;
  }

  const mimeType = (match[1] ?? "application/octet-stream").toLowerCase();
  if (mimeType !== "application/pdf") {
    return null;
  }

  return {
    mimeType,
    buffer: Buffer.from(match[2], "base64"),
  };
}

async function filePayloadToColumns(file, payload, warnings) {
  if (!file || typeof file !== "object") {
    return {
      fileName: null,
      fileMimeType: null,
      fileSizeBytes: null,
      fileStorageKey: null,
      uploadedAt: null,
    };
  }

  const internalDocumentId =
    (typeof file.id === "string" && file.id.trim() ? file.id.trim() : null) ??
    extractInternalDocumentId(file.downloadUrl) ??
    null;
  const existingDocument = internalDocumentId
    ? await getDocumentMeta(internalDocumentId)
    : null;

  if (existingDocument?.schoolId === payload.schoolId && existingDocument.cycleId === payload.cycleId &&
      existingDocument.indicatorId === payload.indicatorId) {
    return {
      fileName:
        typeof file.name === "string" && file.name.trim() ? file.name : existingDocument.name,
      fileMimeType:
        typeof file.type === "string" && file.type.trim() ? file.type : existingDocument.type,
      fileSizeBytes:
        typeof file.size === "number"
          ? Math.max(0, Math.round(file.size))
          : existingDocument.size,
      fileStorageKey: `doc:${internalDocumentId}`,
      uploadedAt: toDateOrNull(file.uploadedAt) ?? toDateOrNull(existingDocument.uploadedAt),
    };
  }

  const parsedDataUrl = parsePdfDataUrl(file.dataUrl);

  if (parsedDataUrl) {
    const importedDocument = await upsertDocumentFromBuffer({
      documentId: existingDocument ? null : internalDocumentId,
      schoolId: payload.schoolId,
      cycleId: payload.cycleId,
      indicatorId: payload.indicatorId,
      name:
        typeof file.name === "string" && file.name.trim() ? file.name : `${payload.indicatorId}.pdf`,
      type: typeof file.type === "string" && file.type.trim() ? file.type : parsedDataUrl.mimeType,
      uploadedAt:
        typeof file.uploadedAt === "string" && file.uploadedAt.trim()
          ? file.uploadedAt
          : new Date().toISOString(),
      uploadedByEmail: null,
      buffer: parsedDataUrl.buffer,
    });

    return {
      fileName: importedDocument.name,
      fileMimeType: importedDocument.type,
      fileSizeBytes: importedDocument.size,
      fileStorageKey: `doc:${importedDocument.id}`,
      uploadedAt: toDateOrNull(importedDocument.uploadedAt),
    };
  }

  const href = parseFileHref(file.downloadUrl);

  if (internalDocumentId && !href) {
    warnings.push(
      `No se encontro metadata ni PDF inline para el documento ${internalDocumentId} (${payload.schoolId}/${payload.cycleId}/${payload.indicatorId}).`
    );
  }

  return {
    fileName: typeof file.name === "string" ? file.name : null,
    fileMimeType: typeof file.type === "string" ? file.type : null,
    fileSizeBytes: typeof file.size === "number" ? Math.max(0, Math.round(file.size)) : null,
    fileStorageKey: href ?? (internalDocumentId ? `doc:${internalDocumentId}` : null),
    uploadedAt: toDateOrNull(file.uploadedAt),
  };
}

function submissionPayloadToDb(submission, lastActivityAt) {
  const normalized = {
    ...defaultSubmissionRecord(),
    ...(isRecord(submission) ? submission : {}),
  };

  return {
    submissionStatus: submissionStatusToDb(normalized.status),
    submittedAt: toDateOrNull(normalized.submittedAt),
    returnedAt: toDateOrNull(normalized.returnedAt),
    approvedAt: toDateOrNull(normalized.approvedAt),
    message: typeof normalized.message === "string" ? normalized.message : "",
    lastActivityAt:
      toDateOrNull(normalized.approvedAt) ??
      toDateOrNull(normalized.returnedAt) ??
      toDateOrNull(normalized.submittedAt) ??
      lastActivityAt,
  };
}

function collectLastActivityAt(snapshot) {
  const timestamps = [];

  for (const response of Object.values(snapshot.responses ?? {})) {
    if (response?.updatedAt) {
      timestamps.push(response.updatedAt);
    }

    if (response?.file?.uploadedAt) {
      timestamps.push(response.file.uploadedAt);
    }
    for (const file of response?.files ?? []) {
      if (file.uploadedAt) timestamps.push(file.uploadedAt);
    }
  }

  for (const review of Object.values(snapshot.reviews ?? {})) {
    if (review?.reviewedAt) {
      timestamps.push(review.reviewedAt);
    }
  }

  if (snapshot.submission?.submittedAt) timestamps.push(snapshot.submission.submittedAt);
  if (snapshot.submission?.returnedAt) timestamps.push(snapshot.submission.returnedAt);
  if (snapshot.submission?.approvedAt) timestamps.push(snapshot.submission.approvedAt);

  if (!timestamps.length) {
    return null;
  }

  return toDateOrNull(timestamps.sort().at(-1));
}

async function ensureSchool(tx, ref) {
  const school = normalizeCatalogSchool(ref);

  await tx.school.upsert({
    where: { id: school.id },
    update: {
      code: school.code,
      name: school.name,
      managerName: school.managerName ?? null,
      managerEmail: school.managerEmail ?? null,
      status: "ACTIVE",
    },
    create: {
      id: school.id,
      code: school.code,
      name: school.name,
      managerName: school.managerName ?? null,
      managerEmail: school.managerEmail ?? null,
      status: "ACTIVE",
    },
  });

  return school;
}

async function ensureCycle(tx, ref) {
  const cycle = normalizeCatalogCycle(ref);

  await tx.cycle.upsert({
    where: { id: cycle.id },
    update: {
      name: cycle.name,
      status: cycle.status,
      startsAt: cycle.startsAt,
      endsAt: cycle.endsAt,
      closedAt: cycle.closedAt,
    },
    create: cycle,
  });
}

async function ensureWorkspace(tx, ref) {
  await ensureSchool(tx, ref);
  await ensureCycle(tx, ref);

  return tx.fniWorkspace.upsert({
    where: {
      schoolId_cycleId: {
        schoolId: ref.schoolId,
        cycleId: ref.cycleId,
      },
    },
    update: {},
    create: {
      schoolId: ref.schoolId,
      cycleId: ref.cycleId,
      submissionStatus: "BORRADOR",
      reviewStatus: "PENDING",
      message: "",
    },
  });
}

async function replaceResponses(tx, ref, workspaceId, responses, warnings) {
  const entries = Object.entries(isRecord(responses) ? responses : {});
  const indicatorIds = entries.map(([indicatorId]) => indicatorId);

  if (indicatorIds.length) {
    await tx.indicatorResponse.deleteMany({
      where: {
        workspaceId,
        indicatorId: {
          notIn: indicatorIds,
        },
      },
    });
  } else {
    await tx.indicatorResponse.deleteMany({
      where: { workspaceId },
    });
  }

  for (const [indicatorId, response] of entries) {
    const payload = isRecord(response) ? response : {};
    const files = Array.isArray(payload.files) ? payload.files : payload.file ? [payload.file] : [];

    const savedResponse = await tx.indicatorResponse.upsert({
      where: {
        workspaceId_indicatorId: {
          workspaceId,
          indicatorId,
        },
      },
      update: {
        answers: isRecord(payload.answers) ? payload.answers : {},
        documentRef: typeof payload.documentRef === "string" ? payload.documentRef : "",
        comments: typeof payload.comments === "string" ? payload.comments : "",
        updatedAt: toDateOrNull(payload.updatedAt),
      },
      create: {
        workspaceId,
        indicatorId,
        answers: isRecord(payload.answers) ? payload.answers : {},
        documentRef: typeof payload.documentRef === "string" ? payload.documentRef : "",
        comments: typeof payload.comments === "string" ? payload.comments : "",
        updatedAt: toDateOrNull(payload.updatedAt),
      },
    });

    for (const [index, file] of files.entries()) {
      const columns = await filePayloadToColumns(file, { ...ref, indicatorId }, warnings);
      if (!columns.fileName?.trim()) continue;
      const id = `import:${savedResponse.id}:${index}`;
      const legacyStorageKey = columns.fileStorageKey ?? "";
      const existing = await tx.indicatorEvidence.findFirst({
        where: { workspaceId, indicatorId, legacyStorageKey },
        select: { id: true },
      });
      if (existing && legacyStorageKey) continue;
      const data = {
        workspaceId, indicatorId,
        name: columns.fileName,
        sizeBytes: columns.fileSizeBytes ?? 0,
        uploadedAt: columns.uploadedAt ?? toDateOrNull(payload.updatedAt) ?? new Date(),
        legacyStorageKey,
      };
      await tx.indicatorEvidence.upsert({ where: { id }, update: data, create: { id, ...data } });
    }
  }

  return entries.length;
}

async function replaceReviews(tx, workspaceId, reviews) {
  const entries = Object.entries(isRecord(reviews) ? reviews : {});
  const indicatorIds = entries.map(([indicatorId]) => indicatorId);

  if (indicatorIds.length) {
    await tx.indicatorReview.deleteMany({
      where: {
        workspaceId,
        indicatorId: {
          notIn: indicatorIds,
        },
      },
    });
  } else {
    await tx.indicatorReview.deleteMany({
      where: { workspaceId },
    });
  }

  for (const [indicatorId, review] of entries) {
    const payload = isRecord(review) ? review : {};

    await tx.indicatorReview.upsert({
      where: {
        workspaceId_indicatorId: {
          workspaceId,
          indicatorId,
        },
      },
      update: {
        status: reviewStatusToDb(payload.status),
        reviewComment:
          typeof payload.reviewComment === "string" ? payload.reviewComment : "",
        reviewedAt: toDateOrNull(payload.reviewedAt),
      },
      create: {
        workspaceId,
        indicatorId,
        status: reviewStatusToDb(payload.status),
        reviewComment:
          typeof payload.reviewComment === "string" ? payload.reviewComment : "",
        reviewedAt: toDateOrNull(payload.reviewedAt),
      },
    });
  }

  return entries.length;
}

async function importPermanentDocuments(tx, rows) {
  for (const schoolId of new Set(rows.map((row) => row.schoolId))) {
    await ensureSchool(tx, { schoolId });
  }
  for (const row of rows) {
    if ((!row.deletedAt || row.restoreUntil) && !await readManagedPdf(row.id)) throw new Error(`Falta el PDF permanente ${row.id} en el directorio de documentos.`);
    const { id, schoolId, category, name, sizeBytes, uploadedAt, uploadKey } = row;
    await tx.permanentDocument.upsert({
      where: { id },
      update: row.deletedAt ? { deletedAt: new Date(row.deletedAt), restoreUntil: row.restoreUntil ? new Date(row.restoreUntil) : null, deletedByName: row.deletedByName ?? null } : {},
      create: { id, schoolId, category, name, sizeBytes, uploadedAt, uploadKey, deletedAt: row.deletedAt ? new Date(row.deletedAt) : null, restoreUntil: row.restoreUntil ? new Date(row.restoreUntil) : null, deletedByName: row.deletedByName ?? null },
    });
  }
  for (const row of rows) {
    if (!row.supersedesId) continue;
    const predecessor = await tx.permanentDocument.findUnique({ where: { id: row.supersedesId } });
    if (predecessor?.schoolId !== row.schoolId || predecessor.category !== row.category) {
      throw new Error(`La versión anterior de ${row.id} no corresponde al mismo colegio y categoría.`);
    }
    await tx.permanentDocument.update({
      where: { id: row.id },
      data: { supersedesId: row.supersedesId },
    });
  }
}

async function importEvidenceRows(tx, workspaceId, ref, rows) {
  for (const row of rows) {
    const { id, indicatorId, name, sizeBytes, uploadedAt, uploadKey, legacyStorageKey, permanentDocumentId } = row;
    if (permanentDocumentId) {
      const document = await tx.permanentDocument.findUnique({ where: { id: permanentDocumentId } });
      if (document?.schoolId !== ref.schoolId) {
        throw new Error(`El documento permanente de ${id} no corresponde al colegio.`);
      }
      if (!await readManagedPdf(permanentDocumentId)) throw new Error(`Falta el PDF permanente usado por ${id}.`);
    } else if (legacyStorageKey == null && (!row.deletedAt || row.restoreUntil) && !await readManagedPdf(id)) {
      throw new Error(`Falta el PDF ${id} en el directorio de documentos.`);
    }
    await tx.indicatorEvidence.upsert({
      where: { id },
      update: row.deletedAt ? { deletedAt: new Date(row.deletedAt), restoreUntil: row.restoreUntil ? new Date(row.restoreUntil) : null, deletedByName: row.deletedByName ?? null } : {},
      create: { id, workspaceId, indicatorId, name, sizeBytes, uploadedAt, uploadKey, legacyStorageKey, permanentDocumentId, deletedAt: row.deletedAt ? new Date(row.deletedAt) : null, restoreUntil: row.restoreUntil ? new Date(row.restoreUntil) : null, deletedByName: row.deletedByName ?? null },
    });
  }
}

async function importWorkspace(tx, areasSchema, key, snapshot, evidences, requirements) {
  const ref = parseWorkspaceKey(key);
  const workspace = await ensureWorkspace(tx, ref);
  const school = normalizeCatalogSchool(ref);
  for (const response of Object.values(snapshot.responses)) if (isRecord(response)) delete response.documentRequirement;
  const hasIncomingPdf = (indicatorId) => Boolean(snapshot.responses[indicatorId]?.file || snapshot.responses[indicatorId]?.files?.length || evidences.some((item) => item.indicatorId === indicatorId && !item.deletedAt));
  for (const row of requirements) {
    const indicator = areasSchema.flatMap((area) => area.indicators).find((item) => item.id === row.indicatorId);
    if (!indicator?.hasDocumentFields) throw new Error(`El indicador ${row.indicatorId} no admite estado documental.`);
    const input = parseDocumentRequirement({ ...row, expectedUpdatedAt: null });
    if (input.notApplicable && hasIncomingPdf(row.indicatorId)) throw new Error(`No aplica y PDF activos son incompatibles en ${row.indicatorId}.`);
    const requirement = { notApplicable: input.notApplicable, reason: input.reason, updatedAt: toDateOrNull(row.updatedAt) ?? new Date(), updatedByName: row.updatedByName ?? "Importación" };
    const where = { workspaceId_indicatorId: { workspaceId: workspace.id, indicatorId: row.indicatorId } };
    const existing = await tx.indicatorDocumentRequirement.findUnique({ where });
    if (existing && existing.updatedAt > requirement.updatedAt) throw new Error(`El estado documental de ${row.indicatorId} tiene cambios más recientes. Revisa la importación.`);
    if (input.notApplicable && await tx.indicatorEvidence.count({ where: { workspaceId: workspace.id, indicatorId: row.indicatorId, deletedAt: null } })) throw new Error(`La base ya tiene PDF activos en ${row.indicatorId}. Revisa No aplica antes de importar.`);
    await tx.indicatorDocumentRequirement.upsert({ where, update: requirement, create: { ...requirement, workspaceId: workspace.id, indicatorId: row.indicatorId } });
    snapshot.responses[row.indicatorId] = { ...(snapshot.responses[row.indicatorId] ?? defaultIndicatorResponse()), documentRequirement: { ...requirement, updatedAt: requirement.updatedAt.toISOString() } };
  }
  for (const row of await tx.indicatorDocumentRequirement.findMany({ where: { workspaceId: workspace.id, notApplicable: true } })) {
    if (hasIncomingPdf(row.indicatorId)) throw new Error(`El indicador ${row.indicatorId} ya está marcado No aplica en la base. Revisa la importación de PDF.`);
  }
  const lastActivityAt = [collectLastActivityAt(snapshot), ...requirements.map((row) => toDateOrNull(row.updatedAt)), ...evidences.map((row) => toDateOrNull(row.uploadedAt))]
    .reduce((latest, candidate) => candidate && (!latest || candidate > latest) ? candidate : latest, null);
  const warnings = [];
  const [foundationRow] = buildFoundationSchoolRows({
    schools: [school],
    cycleId: ref.cycleId,
    areasSchema,
    getWorkspaceSnapshot: () => snapshot,
  });

  const responseCount = await replaceResponses(
    tx,
    ref,
    workspace.id,
    snapshot.responses,
    warnings
  );
  const reviewCount = await replaceReviews(tx, workspace.id, snapshot.reviews);
  await importEvidenceRows(tx, workspace.id, ref, evidences);

  await tx.fniWorkspace.update({
    where: { id: workspace.id },
    data: {
      ...submissionPayloadToDb(snapshot.submission, lastActivityAt),
      reviewStatus: workspaceReviewStatusToDb(foundationRow?.status),
      lastActivityAt,
    },
  });

  return {
    responseCount,
    reviewCount,
    warnings,
  };
}

async function main() {
  const sourcePath = resolveSourcePath();
  const prisma = createPrismaClient();

  try {
    const referenceInfo = await seedReferenceData(prisma);
    const areasSchema = await loadAreasSchema();
    const source = JSON.parse(await readFile(sourcePath, "utf8"));
    const workspaces = isRecord(source.workspaces) ? source.workspaces : {};
    let importedWorkspaces = 0;
    let importedResponses = 0;
    let importedReviews = 0;
    const warnings = [];

    const documents = Object.values(source.permanentDocuments ?? {});
    if (documents.length) await prisma.$transaction((tx) => importPermanentDocuments(tx, documents));

    const evidenceByWorkspace = new Map();
    const requirementsByWorkspace = new Map();
    for (const row of Object.values(source.documentRequirements ?? {})) {
      const key = `${row.schoolId}::${row.cycleId}`;
      if (!requirementsByWorkspace.has(key)) requirementsByWorkspace.set(key, []);
      requirementsByWorkspace.get(key).push(row);
      workspaces[key] ??= {};
    }
    for (const row of Object.values(source.evidences ?? {})) {
      const key = `${row.schoolId}::${row.cycleId}`;
      if (!evidenceByWorkspace.has(key)) evidenceByWorkspace.set(key, []);
      evidenceByWorkspace.get(key).push(row);
      workspaces[key] ??= {};
    }

    for (const [key, rawSnapshot] of Object.entries(workspaces)) {
      const snapshot = normalizeWorkspaceSnapshot(rawSnapshot);
      const result = await prisma.$transaction((tx) =>
        importWorkspace(tx, areasSchema, key, snapshot, evidenceByWorkspace.get(key) ?? [], requirementsByWorkspace.get(key) ?? [])
      );

      importedWorkspaces += 1;
      importedResponses += result.responseCount;
      importedReviews += result.reviewCount;
      warnings.push(...result.warnings);
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          sourcePath,
          areasSeeded: referenceInfo.areas,
          indicatorsSeeded: referenceInfo.indicators,
          importedWorkspaces,
          importedResponses,
          importedReviews,
          warnings,
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Error importando JSON local a PostgreSQL:", error);
  process.exit(1);
});
