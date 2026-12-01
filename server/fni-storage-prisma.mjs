import {
  buildFoundationSchoolRows,
  defaultIndicatorResponse,
  defaultSubmissionRecord,
  defaultWorkspace,
  DEMO_SCHOOLS,
  DEFAULT_CYCLES,
  isRecord,
  normalizeWorkspaceSnapshot,
  toDateOrNull,
  toIsoOrNull,
} from "./fni-domain.mjs";
import {
  assertEvidenceEditable,
  DocumentError,
  getLegacyDocumentId,
  serializeEvidence,
  serializePermanentDocument,
} from "./fni-documents.mjs";
import { assertPermanentDeletionPlan, buildPermanentDeletionPlan } from "./fni-permanent-deletion.mjs";
import { assertCatalogDeletionPlan, buildCatalogDeletionPlan, buildDocumentCatalog } from "./fni-document-catalog.mjs";
import { assertRestorable, clearedTrashFields, serializeTrashItem, trashFields } from "./fni-document-recovery.mjs";
import { assertPdfRequired, assertRequirementCurrent, nextRequirementTime, serializeDocumentRequirement } from "./fni-document-requirements.mjs";
import { seedReferenceData } from "./fni-reference-data.mjs";
import { createPrismaClient } from "./prisma-client.mjs";

// Persistencia Prisma: traduccion del mismo dominio sobre PostgreSQL.
function normalizeCatalogStatus(status) {
  return status === "INACTIVE" ? "inactive" : "active";
}

function reviewStatusToApi(status) {
  switch (status) {
    case "APROBADO":
      return "aprobado";
    case "OBSERVADO":
      return "observado";
    case "BLOQUEADO":
      return "bloqueado";
    default:
      return "pendiente";
  }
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

function submissionStatusToApi(status) {
  switch (status) {
    case "ENVIADO":
      return "enviado";
    case "DEVUELTO":
      return "devuelto";
    case "APROBADO":
      return "aprobado";
    default:
      return "borrador";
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

function mapResponseRowToApi(row) {
  return {
    answers: isRecord(row.answers) ? row.answers : {},
    documentRef: row.documentRef ?? "",
    comments: row.comments ?? "",
    files: [],
    file: null,
    updatedAt: toIsoOrNull(row.updatedAt),
  };
}

const evidenceOrder = [{ uploadedAt: "asc" }, { id: "asc" }];
const workspaceEvidence = { where: { deletedAt: null }, orderBy: evidenceOrder };

function mapReviewRowToApi(row) {
  return {
    status: reviewStatusToApi(row.status),
    reviewComment: row.reviewComment ?? "",
    reviewedAt: toIsoOrNull(row.reviewedAt),
    reviewedBy: row.reviewedBy?.email ?? null,
  };
}

function mapWorkspaceToSnapshot(workspace) {
  if (!workspace) return defaultWorkspace();

  const responses = Object.fromEntries(
    (workspace.responses ?? []).map((row) => [row.indicatorId, mapResponseRowToApi(row)])
  );
  for (const evidence of workspace.evidences ?? []) {
    const response = responses[evidence.indicatorId] ??= defaultIndicatorResponse();
    response.files.push(serializeEvidence(evidence));
    response.file = response.files[0];
  }
  for (const row of workspace.documentRequirements ?? []) {
    const response = responses[row.indicatorId] ??= defaultIndicatorResponse();
    response.documentRequirement = serializeDocumentRequirement(row);
  }

  const reviews = Object.fromEntries(
    (workspace.reviews ?? []).map((row) => [row.indicatorId, mapReviewRowToApi(row)])
  );

  return normalizeWorkspaceSnapshot({
    responses,
    reviews,
    submission: {
      status: submissionStatusToApi(workspace.submissionStatus),
      submittedAt: toIsoOrNull(workspace.submittedAt),
      returnedAt: toIsoOrNull(workspace.returnedAt),
      approvedAt: toIsoOrNull(workspace.approvedAt),
      message: workspace.message ?? "",
    },
  });
}

function mapAreaToCatalogDto(area) {
  return {
    id: area.id,
    code: area.code,
    name: area.name,
    order: area.sortOrder,
    status: normalizeCatalogStatus(area.status),
  };
}

function mapIndicatorToCatalogDto(indicator) {
  return {
    id: indicator.id,
    areaId: indicator.areaId,
    code: indicator.code,
    name: indicator.name,
    order: indicator.sortOrder,
    status: normalizeCatalogStatus(indicator.status),
  };
}

function normalizeAreaSchemasFromDb(areas) {
  return areas.map((area) => ({
    id: area.id,
    name: area.name,
    indicators: (area.indicators ?? []).map((indicator) => ({
      id: indicator.id,
      name: indicator.name,
      expectedPct: indicator.expectedPct,
      hasDocumentFields: Boolean(indicator.hasDocumentFields),
      questions: Array.isArray(indicator.questions) ? indicator.questions : [],
      visibleWhen: isRecord(indicator.visibleWhen) ? indicator.visibleWhen : undefined,
    })),
  }));
}

function mapManagementCycleDto(cycle, fallbackCycleId = null) {
  const cycleId = cycle?.id ?? fallbackCycleId ?? "";
  const closedAt = toIsoOrNull(cycle?.closedAt);
  const status = cycle?.status ?? (closedAt ? "CLOSED" : "OPEN");

  return {
    id: cycleId,
    name: cycle?.name ?? `Ciclo ${cycleId}`,
    status,
    startsAt: toIsoOrNull(cycle?.startsAt),
    endsAt: toIsoOrNull(cycle?.endsAt),
    closedAt,
    isClosed: Boolean(closedAt || status === "CLOSED"),
  };
}

function buildManagementDashboardSchools({ schools, cycleId, areas, workspaces }) {
  const workspaceByKey = new Map(
    workspaces.map((workspace) => [
      `${workspace.schoolId}::${workspace.cycleId}`,
      mapWorkspaceToSnapshot(workspace),
    ])
  );
  const workspaceBySchoolId = new Map(workspaces.map((workspace) => [workspace.schoolId, workspace]));

  return buildFoundationSchoolRows({
    schools,
    cycleId,
    areasSchema: normalizeAreaSchemasFromDb(areas),
    getWorkspaceSnapshot: (ref) =>
      workspaceByKey.get(`${ref.schoolId}::${ref.cycleId}`) ?? defaultWorkspace(),
  }).map((row) => {
    const workspace = workspaceBySchoolId.get(row.id);

    return {
      ...row,
      lastActivityAt: row.lastActivityAt ?? null,
      pendingCount: row.pendingCount ?? 0,
      observedCount: row.observedCount ?? 0,
      blockingCount: row.blockingCount ?? 0,
      missingEvidenceCount: row.missingEvidenceCount ?? 0,
      submitted: workspace?.submissionStatus != null ? workspace.submissionStatus !== "BORRADOR" : false,
    };
  });
}

function buildManagementDashboardIssues(workspaces) {
  return workspaces
    .flatMap((workspace) =>
      (workspace.reviews ?? [])
        .filter((review) => review.status === "OBSERVADO" || review.status === "BLOQUEADO")
        .map((review) => ({
          schoolId: workspace.schoolId,
          schoolCode: workspace.school?.code ?? workspace.schoolId,
          schoolName: workspace.school?.name ?? workspace.schoolId,
          indicatorId: review.indicatorId,
          indicatorCode: review.indicator?.code ?? review.indicatorId,
          indicatorName: review.indicator?.name ?? review.indicatorId,
          areaId: review.indicator?.areaId ?? null,
          areaName: review.indicator?.area?.name ?? null,
          reviewStatus: reviewStatusToApi(review.status),
          detail: review.reviewComment?.trim() || "Sin detalle registrado.",
          reviewedAt: toIsoOrNull(review.reviewedAt),
        }))
    )
    .sort((left, right) => {
      const leftTime = left.reviewedAt ? new Date(left.reviewedAt).getTime() : 0;
      const rightTime = right.reviewedAt ? new Date(right.reviewedAt).getTime() : 0;
      return rightTime - leftTime;
    });
}

async function ensureSchool(tx, schoolId) {
  const existing = await tx.school.findUnique({
    where: { id: schoolId },
    select: { id: true },
  });

  if (existing) return existing;

  const demoSchool = DEMO_SCHOOLS.find((school) => school.id === schoolId);
  if (!demoSchool) {
    throw new Error(`No existe un colegio conocido para schoolId=${schoolId}.`);
  }

  return tx.school.create({
    data: {
      id: demoSchool.id,
      code: demoSchool.code,
      name: demoSchool.name,
      managerName: demoSchool.managerName ?? null,
      managerEmail: demoSchool.managerEmail ?? null,
      status: "ACTIVE",
    },
    select: { id: true },
  });
}

async function ensureCycle(tx, cycleId) {
  const existing = await tx.cycle.findUnique({
    where: { id: cycleId },
    select: { id: true },
  });

  if (existing) return existing;

  const knownCycle = DEFAULT_CYCLES.find((cycle) => cycle.id === cycleId);
  return tx.cycle.create({
    data: knownCycle ?? {
      id: cycleId,
      name: `Ciclo ${cycleId}`,
      status: "OPEN",
      startsAt: null,
      endsAt: null,
      closedAt: null,
    },
    select: { id: true },
  });
}

async function getCycleOrThrow(tx, cycleId) {
  const cycle = await tx.cycle.findUnique({
    where: { id: cycleId },
  });

  if (!cycle) {
    throw new Error(`No se encontro el ciclo ${cycleId}.`);
  }

  return cycle;
}

async function ensureWorkspace(tx, ref) {
  await ensureSchool(tx, ref.schoolId);
  await ensureCycle(tx, ref.cycleId);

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

async function refreshWorkspaceState(tx, workspaceId) {
  const workspace = await tx.fniWorkspace.findUnique({
    where: { id: workspaceId },
    include: {
      school: {
        select: {
          id: true,
          code: true,
          name: true,
          managerName: true,
          managerEmail: true,
        },
      },
      responses: true,
      evidences: workspaceEvidence,
      documentRequirements: true,
      reviews: {
        include: {
          reviewedBy: {
            select: {
              email: true,
            },
          },
        },
      },
    },
  });

  if (!workspace || !workspace.school) return;

  const areas = await tx.area.findMany({
    where: { status: "ACTIVE" },
    orderBy: { sortOrder: "asc" },
    include: {
      indicators: {
        where: { status: "ACTIVE" },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  const [row] = buildFoundationSchoolRows({
    schools: [workspace.school],
    cycleId: workspace.cycleId,
    areasSchema: normalizeAreaSchemasFromDb(areas),
    getWorkspaceSnapshot: () => mapWorkspaceToSnapshot(workspace),
  });

  await tx.fniWorkspace.update({
    where: { id: workspaceId },
    data: {
      reviewStatus: workspaceReviewStatusToDb(row?.status),
      lastActivityAt: toDateOrNull(row?.lastActivityAt) ?? new Date(),
    },
  });
}

async function replaceResponses(tx, workspaceId, responses) {
  const incomingEntries = Object.entries(isRecord(responses) ? responses : {});
  const incomingIds = incomingEntries.map(([indicatorId]) => indicatorId);

  if (incomingIds.length) {
    await tx.indicatorResponse.deleteMany({
      where: {
        workspaceId,
        indicatorId: {
          notIn: incomingIds,
        },
      },
    });
  } else {
    await tx.indicatorResponse.deleteMany({
      where: { workspaceId },
    });
  }

  for (const [indicatorId, response] of incomingEntries) {
    const payload = isRecord(response) ? response : {};

    await tx.indicatorResponse.upsert({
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
        updatedAt: toDateOrNull(payload.updatedAt) ?? new Date(),
      },
      create: {
        workspaceId,
        indicatorId,
        answers: isRecord(payload.answers) ? payload.answers : {},
        documentRef: typeof payload.documentRef === "string" ? payload.documentRef : "",
        comments: typeof payload.comments === "string" ? payload.comments : "",
        updatedAt: toDateOrNull(payload.updatedAt) ?? new Date(),
      },
    });
  }
}

async function editWorkspaceEvidence(prisma, ref, schoolUser, edit, { permanentLibrary = false } = {}) {
  return prisma.$transaction(async (tx) => {
    if (permanentLibrary) await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${"fni-permanent:" + ref.schoolId}, 0))`;
    const [cycle] = await tx.$queryRaw`
      SELECT status, closed_at AS "closedAt" FROM cycles WHERE id = ${ref.cycleId} FOR SHARE
    `;
    assertEvidenceEditable({ cycle });
    const school = await tx.school.findUnique({ where: { id: ref.schoolId }, select: { id: true } });
    if (!school) throw new DocumentError(404, "No se encontró el colegio.");
    await tx.fniWorkspace.createMany({ data: ref, skipDuplicates: true });
    const [workspace] = await tx.$queryRaw`
      SELECT id, submission_status AS "submissionStatus" FROM fni_workspaces
      WHERE school_id = ${ref.schoolId} AND cycle_id = ${ref.cycleId} FOR UPDATE
    `;
    assertEvidenceEditable({ cycle, submissionStatus: workspace.submissionStatus, schoolUser });
    const result = await edit(tx, workspace.id);
    if (result.changed) await refreshWorkspaceState(tx, workspace.id);
    return result;
  });
}

async function editEvidence(prisma, ref, indicatorId, schoolUser, edit, { removing = false, permanentLibrary = false, allowNotApplicable = false } = {}) {
  return editWorkspaceEvidence(prisma, ref, schoolUser, async (tx, workspaceId) => {
    const indicator = await tx.indicator.findUnique({ where: { id: indicatorId }, select: { hasDocumentFields: true } });
    if (!indicator?.hasDocumentFields && !removing) {
      throw new DocumentError(404, "El indicador no admite evidencias.");
    }
    const scope = { workspaceId, indicatorId, deletedAt: null };
    if (!removing && !allowNotApplicable) assertPdfRequired(await tx.indicatorDocumentRequirement.findUnique({ where: { workspaceId_indicatorId: { workspaceId, indicatorId } } }));
    const result = await edit(tx, scope);
    const rows = await tx.indicatorEvidence.findMany({ where: scope, orderBy: evidenceOrder });
    return { ...result, files: rows.map(serializeEvidence) };
  }, { permanentLibrary });
}

const evidenceScope = { workspace: { select: { schoolId: true, cycleId: true } } };
const permanentVersion = { successor: { select: { id: true } } };

async function documentCatalog(tx, schoolIds = []) {
  const schoolScope = schoolIds.length ? { schoolId: { in: schoolIds } } : {};
  const schoolFields = { id: true, code: true, name: true };
  const [evidences, permanents] = await Promise.all([
    tx.indicatorEvidence.findMany({ where: { deletedAt: null, workspace: schoolScope }, include: {
      workspace: { include: { school: { select: schoolFields }, cycle: true } },
      indicator: { include: { area: { select: { id: true, name: true } } } },
    } }),
    tx.permanentDocument.findMany({ where: { ...schoolScope, OR: [{ deletedAt: null }, { evidences: { some: { deletedAt: null } } }] },
      include: { ...permanentVersion, school: { select: schoolFields } } }),
  ]);
  return buildDocumentCatalog({
    schools: [...evidences.map((row) => row.workspace.school), ...permanents.map((row) => row.school)],
    cycles: evidences.map((row) => row.workspace.cycle),
    indicators: evidences.map((row) => ({ ...row.indicator, areaName: row.indicator.area.name })),
    evidences: evidences.map((row) => ({ ...row, schoolId: row.workspace.schoolId, cycleId: row.workspace.cycleId })), permanents,
  });
}

async function permanentDeletionPlan(tx, schoolId, ids) {
  const documents = await tx.permanentDocument.findMany({ where: { id: { in: ids }, schoolId }, include: permanentVersion });
  const rows = await tx.indicatorEvidence.findMany({ where: { permanentDocumentId: { in: ids } }, include: {
    indicator: { select: { name: true } }, workspace: { include: { cycle: true } },
  } });
  const uses = rows.map((row) => ({ ...row, schoolId: row.workspace.schoolId, indicatorLabel: row.indicator.name,
    cycleId: row.workspace.cycleId, cycleName: row.workspace.cycle.name,
    preserved: Boolean(row.workspace.cycle.closedAt) || ["CLOSED", "ARCHIVED"].includes(row.workspace.cycle.status),
  }));
  return buildPermanentDeletionPlan(schoolId, ids, documents, uses);
}

async function replaceReviews(tx, workspaceId, reviews) {
  const incomingEntries = Object.entries(isRecord(reviews) ? reviews : {});
  const incomingIds = incomingEntries.map(([indicatorId]) => indicatorId);

  if (incomingIds.length) {
    await tx.indicatorReview.deleteMany({
      where: {
        workspaceId,
        indicatorId: {
          notIn: incomingIds,
        },
      },
    });
  } else {
    await tx.indicatorReview.deleteMany({
      where: { workspaceId },
    });
  }

  for (const [indicatorId, review] of incomingEntries) {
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
        reviewedAt: toDateOrNull(payload.reviewedAt) ?? null,
      },
      create: {
        workspaceId,
        indicatorId,
        status: reviewStatusToDb(payload.status),
        reviewComment:
          typeof payload.reviewComment === "string" ? payload.reviewComment : "",
        reviewedAt: toDateOrNull(payload.reviewedAt) ?? null,
      },
    });
  }
}

function submissionPayloadToDb(submission) {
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
      new Date(),
  };
}

function buildIndicatorWhere(filters) {
  const where = {};
  const q = filters.q?.trim();
  const status =
    filters.status === "active"
      ? "ACTIVE"
      : filters.status === "inactive"
      ? "INACTIVE"
      : null;

  if (filters.areaId) {
    where.areaId = filters.areaId;
  }

  if (status) {
    where.status = status;
  }

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { code: { contains: q, mode: "insensitive" } },
      { id: { contains: q, mode: "insensitive" } },
    ];
  }

  return where;
}

async function seedPrismaCatalog() {
  const prisma = createPrismaClient();

  try {
    const referenceInfo = await seedReferenceData(prisma);

    let createdWorkspaces = 0;

    await prisma.$transaction(async (tx) => {
      for (const school of DEMO_SCHOOLS) {
        for (const cycle of DEFAULT_CYCLES) {
          const existing = await tx.fniWorkspace.findUnique({
            where: {
              schoolId_cycleId: {
                schoolId: school.id,
                cycleId: cycle.id,
              },
            },
            select: { id: true },
          });

          if (!existing) {
            createdWorkspaces += 1;
          }

          await tx.fniWorkspace.upsert({
            where: {
              schoolId_cycleId: {
                schoolId: school.id,
                cycleId: cycle.id,
              },
            },
            update: {},
            create: {
              schoolId: school.id,
              cycleId: cycle.id,
              submissionStatus: "BORRADOR",
              reviewStatus: "PENDING",
              message: "",
            },
          });
        }
      }
    });

    return {
      ok: true,
      areas: referenceInfo.areas,
      indicators: referenceInfo.indicators,
      workspaces: createdWorkspaces,
    };
  } finally {
    await prisma.$disconnect();
  }
}

export function createPrismaStorage() {
  let prisma;

  function getClient() {
    if (!prisma) {
      prisma = createPrismaClient();
    }

    return prisma;
  }

  return {
    // Prisma implementa el mismo contrato de storage que el modo JSON.
    mode: "prisma",
    description: "PostgreSQL via Prisma",
    async listDocumentCatalog(schoolId) {
      return getClient().$transaction((tx) => documentCatalog(tx, schoolId ? [schoolId] : []), { isolationLevel: "RepeatableRead" });
    },
    async previewCatalogDeletion(selected) {
      return getClient().$transaction(async (tx) => buildCatalogDeletionPlan(await documentCatalog(tx), selected), { isolationLevel: "RepeatableRead" });
    },
    async deleteCatalogDocuments(selected, token, deletedByName) {
      return getClient().$transaction(async (tx) => {
        const permanentIds = selected.filter((row) => row.kind === "permanent").map((row) => row.id);
        const evidenceIds = selected.filter((row) => row.kind === "evidence").map((row) => row.id);
        const [roots, evidence] = await Promise.all([
          tx.permanentDocument.findMany({ where: { id: { in: permanentIds } }, select: { schoolId: true } }),
          tx.indicatorEvidence.findMany({ where: { id: { in: evidenceIds } }, include: evidenceScope }),
        ]);
        const schoolIds = [...new Set([...roots.map((row) => row.schoolId), ...evidence.map((row) => row.workspace.schoolId)])].sort();
        for (const schoolId of schoolIds) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"fni-permanent:" + schoolId}, 0))`;
        const uses = await tx.indicatorEvidence.findMany({ where: { OR: [{ id: { in: evidenceIds } }, { permanentDocumentId: { in: permanentIds } }] }, include: evidenceScope });
        for (const cycleId of [...new Set(uses.map((row) => row.workspace.cycleId))].sort()) {
          await tx.$queryRaw`SELECT id FROM cycles WHERE id = ${cycleId} FOR SHARE`;
        }
        for (const workspaceId of [...new Set(uses.map((row) => row.workspaceId))].sort()) {
          await tx.$queryRaw`SELECT id FROM fni_workspaces WHERE id = ${workspaceId} FOR UPDATE`;
        }
        for (const schoolId of schoolIds) await tx.$queryRaw`SELECT id FROM schools WHERE id = ${schoolId} FOR UPDATE`;
        const plan = buildCatalogDeletionPlan(await documentCatalog(tx, schoolIds), selected);
        assertCatalogDeletionPlan(plan, token);
        const removedUses = plan.documents.filter((row) => row.kind === "permanent").flatMap((row) => row.uses.filter((use) => !use.closed));
        await tx.indicatorEvidence.deleteMany({ where: { id: { in: removedUses.map((use) => use.evidenceId) } } });
        const fields = trashFields(deletedByName);
        await tx.indicatorEvidence.updateMany({ where: { id: { in: evidenceIds } }, data: fields });
        await tx.permanentDocument.updateMany({ where: { id: { in: permanentIds } }, data: fields });
        const changed = new Set([...evidenceIds, ...removedUses.map((use) => use.evidenceId)]);
        for (const workspaceId of [...new Set(uses.filter((row) => changed.has(row.id)).map((row) => row.workspaceId))]) await refreshWorkspaceState(tx, workspaceId);
        return plan;
      }, { timeout: 20_000 });
    },
    async init() {
      await getClient().$connect();
    },
    async checkReadiness() {
      const prisma = getClient();
      await prisma.$queryRaw`SELECT 1`;

      const [schoolCount, cycleCount, workspaceCount] = await Promise.all([
        prisma.school.count(),
        prisma.cycle.count(),
        prisma.fniWorkspace.count(),
      ]);

      return {
        ok: true,
        mode: "prisma",
        database: "reachable",
        schoolCount,
        cycleCount,
        workspaceCount,
      };
    },
    async countDocuments() {
      const prisma = getClient();
      const [annual, permanent] = await Promise.all([
        prisma.indicatorEvidence.count({ where: { legacyStorageKey: null, permanentDocumentId: null, OR: [{ deletedAt: null }, { restoreUntil: { not: null } }] } }),
        prisma.permanentDocument.count({ where: { OR: [{ deletedAt: null }, { restoreUntil: { not: null } }, { evidences: { some: {} } }] } }),
      ]);
      return annual + permanent;
    },
    async close() {
      if (prisma) {
        await prisma.$disconnect();
      }
    },
    async getWorkspace(ref) {
      const prisma = getClient();
      const workspace = await prisma.fniWorkspace.findUnique({
        where: {
          schoolId_cycleId: {
            schoolId: ref.schoolId,
            cycleId: ref.cycleId,
          },
        },
        include: {
          responses: true,
          evidences: workspaceEvidence,
          documentRequirements: true,
          reviews: {
            include: {
              reviewedBy: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      });

      return mapWorkspaceToSnapshot(workspace);
    },
    async saveResponses(ref, responses) {
      const prisma = getClient();
      await prisma.$transaction(async (tx) => {
        const workspace = await ensureWorkspace(tx, ref);
        await replaceResponses(tx, workspace.id, responses);
        await refreshWorkspaceState(tx, workspace.id);
      });
    },
    async setDocumentRequirement(ref, indicatorId, schoolUser, input, updatedByName) {
      return editEvidence(getClient(), ref, indicatorId, schoolUser, async (tx, scope) => {
        const where = { workspaceId_indicatorId: { workspaceId: scope.workspaceId, indicatorId } };
        const current = await tx.indicatorDocumentRequirement.findUnique({ where });
        assertRequirementCurrent(current, input.expectedUpdatedAt);
        if (input.notApplicable && await tx.indicatorEvidence.count({ where: scope })) throw new DocumentError(409, "Este indicador ya tiene PDF. Elimínalos o desvincúlalos antes de marcar No aplica.");
        const data = { notApplicable: input.notApplicable, reason: input.reason, updatedByName, updatedAt: nextRequirementTime(current) };
        const row = await tx.indicatorDocumentRequirement.upsert({ where, update: data, create: { ...data, workspaceId: scope.workspaceId, indicatorId } });
        return { changed: true, previous: serializeDocumentRequirement(current), documentRequirement: serializeDocumentRequirement(row) };
      }, { allowNotApplicable: true });
    },
    async getEvidence(id) {
      return getClient().indicatorEvidence.findFirst({ where: { id, deletedAt: null }, include: evidenceScope });
    },
    async findLegacyEvidence(legacyId, ref) {
      const rows = await getClient().indicatorEvidence.findMany({
        where: {
          workspace: { schoolId: ref.schoolId, cycleId: ref.cycleId },
          indicatorId: ref.indicatorId,
          legacyStorageKey: { not: null },
          deletedAt: null,
        },
        include: evidenceScope,
      });
      return rows.find((row) => getLegacyDocumentId(row.legacyStorageKey) === legacyId) ?? null;
    },
    async hasLegacyFileReference(legacyId, ref, excludeId) {
      const rows = await getClient().indicatorEvidence.findMany({ where: {
        id: { not: excludeId }, workspace: { schoolId: ref.schoolId, cycleId: ref.cycleId }, indicatorId: ref.indicatorId,
        legacyStorageKey: { not: null }, OR: [{ deletedAt: null }, { restoreUntil: { gt: new Date() } }],
      }, select: { legacyStorageKey: true } });
      return rows.some((row) => getLegacyDocumentId(row.legacyStorageKey) === legacyId);
    },
    async saveEvidence(ref, indicatorId, schoolUser, { id, name, sizeBytes, uploadKey, replaceId, deletedByName }) {
      return editEvidence(getClient(), ref, indicatorId, schoolUser, async (tx, scope) => {
        if (uploadKey) {
          const previous = await tx.indicatorEvidence.findFirst({ where: { workspaceId: scope.workspaceId, indicatorId, uploadKey } });
          if (previous?.deletedAt) throw new DocumentError(409, "Ese archivo está en la papelera. Actualiza la lista o selecciona el PDF de nuevo.");
          if (previous) return { document: serializeEvidence(previous) };
        }

        let removed = replaceId
          ? await tx.indicatorEvidence.findFirst({ where: { ...scope, id: replaceId } })
          : null;
        if (replaceId && (!removed || removed.permanentDocumentId)) {
          throw new DocumentError(409, "El PDF que quieres reemplazar ya no está disponible en este indicador.");
        }

        const row = await tx.indicatorEvidence.create({ data: { ...scope, id, name, sizeBytes, uploadKey } });
        if (removed) removed = await tx.indicatorEvidence.update({ where: { id: removed.id }, data: trashFields(deletedByName) });
        return { changed: true, document: serializeEvidence(row), removed };
      });
    },
    async linkPermanentEvidence(ref, indicatorId, schoolUser, { id, documentId }) {
      return editEvidence(getClient(), ref, indicatorId, schoolUser, async (tx, scope) => {
        const where = { ...scope, permanentDocumentId: documentId };
        const previous = await tx.indicatorEvidence.findFirst({ where });
        if (previous) return { document: serializeEvidence(previous) };

        const document = await tx.permanentDocument.findFirst({
          where: { id: documentId, schoolId: ref.schoolId, successor: null, deletedAt: null },
        });
        if (!document) {
          throw new DocumentError(404, "Ese documento permanente no está disponible para vincular. Actualiza la lista y selecciona una versión actual de este colegio.");
        }
        const row = await tx.indicatorEvidence.create({
          data: { ...where, id, name: document.name, sizeBytes: document.sizeBytes },
        });
        return { changed: true, document: serializeEvidence(row) };
      }, { permanentLibrary: true });
    },
    async removeEvidence(ref, indicatorId, schoolUser, id, deletedByName) {
      return editEvidence(getClient(), ref, indicatorId, schoolUser, async (tx, scope) => {
        let removed = await tx.indicatorEvidence.findFirst({ where: { ...scope, id } });
        if (removed?.permanentDocumentId) await tx.indicatorEvidence.delete({ where: { id } });
        else if (removed) removed = await tx.indicatorEvidence.update({ where: { id }, data: trashFields(deletedByName) });
        return { changed: Boolean(removed), removed };
      }, { removing: true });
    },
    async removeEvidenceBatch(ref, schoolUser, ids, deletedByName) {
      return editWorkspaceEvidence(getClient(), ref, schoolUser, async (tx, workspaceId) => {
        const removed = await tx.indicatorEvidence.findMany({ where: { workspaceId, deletedAt: null, id: { in: ids } } });
        if (removed.length !== ids.length) {
          throw new DocumentError(409, "La selección cambió o contiene documentos de otro ciclo o colegio. Actualiza la lista e inténtalo nuevamente.");
        }
        const fields = trashFields(deletedByName);
        await tx.indicatorEvidence.deleteMany({ where: { workspaceId, permanentDocumentId: { not: null }, id: { in: ids } } });
        await tx.indicatorEvidence.updateMany({ where: { workspaceId, permanentDocumentId: null, id: { in: ids } }, data: fields });
        for (const row of removed) if (!row.permanentDocumentId) Object.assign(row, fields);
        const indicatorIds = [...new Set(removed.map((row) => row.indicatorId))];
        const rows = await tx.indicatorEvidence.findMany({ where: { workspaceId, deletedAt: null, indicatorId: { in: indicatorIds } }, orderBy: evidenceOrder });
        const indicators = Object.fromEntries(indicatorIds.map((id) =>
          [id, rows.filter((row) => row.indicatorId === id).map(serializeEvidence)]
        ));
        return { changed: true, removed, indicators };
      });
    },
    async listPermanentDocuments(schoolId) {
      const rows = await getClient().permanentDocument.findMany({
        where: { schoolId, deletedAt: null },
        include: permanentVersion,
        orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
      });
      return rows.map(serializePermanentDocument);
    },
    async getPermanentDocument(id) {
      return getClient().permanentDocument.findUnique({ where: { id } });
    },
    async hasPermanentEvidence(id) {
      return (await getClient().indicatorEvidence.count({ where: { permanentDocumentId: id } })) > 0;
    },
    async previewPermanentDeletion(schoolId, ids) {
      return getClient().$transaction((tx) => permanentDeletionPlan(tx, schoolId, ids), { isolationLevel: "RepeatableRead" });
    },
    async deletePermanentDocuments(schoolId, ids, token, deletedByName) {
      return getClient().$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"fni-permanent:" + schoolId}, 0))`;
        const uses = await tx.indicatorEvidence.findMany({ where: { permanentDocumentId: { in: ids }, workspace: { schoolId } }, select: { workspaceId: true, workspace: { select: { cycleId: true } } } });
        for (const cycleId of [...new Set(uses.map((row) => row.workspace.cycleId))].sort()) {
          await tx.$queryRaw`SELECT id FROM cycles WHERE id = ${cycleId} FOR SHARE`;
        }
        for (const workspaceId of [...new Set(uses.map((row) => row.workspaceId))].sort()) {
          await tx.$queryRaw`SELECT id FROM fni_workspaces WHERE id = ${workspaceId} FOR UPDATE`;
        }
        await tx.$queryRaw`SELECT id FROM schools WHERE id = ${schoolId} FOR UPDATE`;
        const plan = await permanentDeletionPlan(tx, schoolId, ids);
        assertPermanentDeletionPlan(plan, token);
        const removed = plan.documents.flatMap((item) => item.uses.filter((use) => !use.preserved));
        await tx.indicatorEvidence.deleteMany({ where: { id: { in: removed.map((use) => use.evidenceId) } } });
        await tx.permanentDocument.updateMany({ where: { schoolId, id: { in: ids } }, data: trashFields(deletedByName) });
        for (const workspaceId of [...new Set(uses.filter((row) => removed.some((use) => use.cycleId === row.workspace.cycleId)).map((row) => row.workspaceId))]) {
          await refreshWorkspaceState(tx, workspaceId);
        }
        return plan;
      }, { timeout: 15_000 });
    },
    async getTrashDocument(id, kind) {
      if (kind === "permanent") return getClient().permanentDocument.findUnique({ where: { id } });
      const row = await getClient().indicatorEvidence.findUnique({ where: { id }, include: evidenceScope });
      return row ? { ...row, ...row.workspace } : null;
    },
    async listDocumentTrash(schoolId, includePermanents, schoolUser) {
      const where = { deletedAt: { not: null }, restoreUntil: { gt: new Date() } };
      const [rows, documents] = await Promise.all([
        getClient().indicatorEvidence.findMany({ where: { ...where, workspace: { schoolId } }, include: { indicator: true, workspace: { include: { cycle: true, documentRequirements: true } } } }),
        includePermanents ? getClient().permanentDocument.findMany({ where: { ...where, schoolId }, include: permanentVersion }) : [],
      ]);
      const evidence = rows.map((row) => serializeTrashItem({ ...row, cycleId: row.workspace.cycleId }, "evidence", {
        cycle: row.workspace.cycle, indicatorName: row.indicator.name, hasDocumentFields: row.indicator.hasDocumentFields,
        submissionStatus: row.workspace.submissionStatus, schoolUser,
        documentNotApplicable: row.workspace.documentRequirements.find((item) => item.indicatorId === row.indicatorId)?.notApplicable,
      }));
      return [...evidence, ...documents.map((row) => serializeTrashItem(row, "permanent", { isCurrent: !row.successor }))].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt) || a.id.localeCompare(b.id));
    },
    async restoreDocument(target, kind, schoolUser, deletedAt, checkFile) {
      if (kind === "permanent") return getClient().$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"fni-permanent:" + target.schoolId}, 0))`;
        await tx.$queryRaw`SELECT id FROM permanent_documents WHERE id = ${target.id} FOR UPDATE`;
        const row = await tx.permanentDocument.findFirst({ where: { id: target.id, schoolId: target.schoolId } });
        if (!row) throw new DocumentError(404, "Documento no encontrado.");
        assertRestorable(row, deletedAt);
        await checkFile(row);
        await tx.permanentDocument.update({ where: { id: row.id }, data: clearedTrashFields });
      });
      return editEvidence(getClient(), { schoolId: target.schoolId, cycleId: target.cycleId }, target.indicatorId, schoolUser, async (tx, scope) => {
        await tx.$queryRaw`SELECT id FROM indicator_evidence WHERE id = ${target.id} FOR UPDATE`;
        const row = await tx.indicatorEvidence.findFirst({ where: { id: target.id, workspaceId: scope.workspaceId, indicatorId: target.indicatorId } });
        if (!row) throw new DocumentError(404, "Documento no encontrado.");
        assertRestorable(row, deletedAt);
        await checkFile(row);
        await tx.indicatorEvidence.update({ where: { id: row.id }, data: clearedTrashFields });
        return { changed: true };
      });
    },
    async purgeExpiredTrash(cleanup, now = new Date()) {
      const expired = { deletedAt: { not: null }, restoreUntil: { lte: now } };
      const [evidence, documents] = await Promise.all([
        getClient().indicatorEvidence.findMany({ where: expired, include: evidenceScope, take: 50 }),
        getClient().permanentDocument.findMany({ where: expired, take: 50 }),
      ]);
      const purged = [];
      for (const [kind, rows] of [["evidence", evidence], ["permanent", documents]]) for (const candidate of rows) {
        const result = await getClient().$transaction(async (tx) => {
          if (kind === "permanent") {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"fni-permanent:" + candidate.schoolId}, 0))`;
            await tx.$queryRaw`SELECT id FROM permanent_documents WHERE id = ${candidate.id} FOR UPDATE`;
          } else await tx.$queryRaw`SELECT id FROM indicator_evidence WHERE id = ${candidate.id} FOR UPDATE`;
          const model = kind === "permanent" ? tx.permanentDocument : tx.indicatorEvidence;
          const row = await model.findFirst({ where: { ...expired, id: candidate.id } });
          if (!row) return null;
          const referenced = kind === "permanent" && await tx.indicatorEvidence.count({ where: { permanentDocumentId: row.id } }) > 0;
          const scopedRow = kind === "permanent" ? row : { ...row, ...candidate.workspace };
          await cleanup(scopedRow, kind, referenced);
          await model.update({ where: { id: row.id }, data: { restoreUntil: null, deletedByName: null } });
          return { id: row.id, kind, schoolId: scopedRow.schoolId };
        });
        if (result) purged.push(result);
      }
      return purged;
    },
    async savePermanentDocument({ id, schoolId, category, name, sizeBytes, uploadKey, supersedesId }) {
      return getClient().$transaction(async (tx) => {
        const [school] = await tx.$queryRaw`SELECT id FROM schools WHERE id = ${schoolId} FOR UPDATE`;
        if (!school) throw new DocumentError(404, "No se encontró el colegio.");
        if (uploadKey) {
          const previous = await tx.permanentDocument.findFirst({
            where: { schoolId, uploadKey },
            include: permanentVersion,
          });
          if (previous?.deletedAt) throw new DocumentError(409, "Ese documento se eliminó. Selecciona el archivo de nuevo para volver a cargarlo.");
          if (previous) return { document: serializePermanentDocument(previous) };
        }

        if (supersedesId) {
          const previous = await tx.permanentDocument.findFirst({
            where: { id: supersedesId, schoolId, category, successor: null, deletedAt: null },
          });
          if (!previous) throw new DocumentError(409, "La versión anterior ya no está vigente en esta categoría.");
        }

        const row = await tx.permanentDocument.create({
          data: { id, schoolId, category, name, sizeBytes, uploadKey, supersedesId },
        });
        return { changed: true, document: serializePermanentDocument(row) };
      });
    },
    async saveReviews(ref, reviews) {
      const prisma = getClient();
      await prisma.$transaction(async (tx) => {
        const workspace = await ensureWorkspace(tx, ref);
        await replaceReviews(tx, workspace.id, reviews);
        await refreshWorkspaceState(tx, workspace.id);
      });
    },
    async saveSubmission(ref, submission) {
      const prisma = getClient();
      await prisma.$transaction(async (tx) => {
        const workspace = await ensureWorkspace(tx, ref);
        await tx.fniWorkspace.update({
          where: { id: workspace.id },
          data: submissionPayloadToDb(submission),
        });
        await refreshWorkspaceState(tx, workspace.id);
      });
    },
    async listFoundationSchools(cycleId) {
      const prisma = getClient();
      const [schools, areas, workspaces] = await Promise.all([
        prisma.school.findMany({
          orderBy: { code: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            managerName: true,
            managerEmail: true,
          },
        }),
        prisma.area.findMany({
          where: { status: "ACTIVE" },
          orderBy: { sortOrder: "asc" },
          include: {
            indicators: {
              where: { status: "ACTIVE" },
              orderBy: { sortOrder: "asc" },
            },
          },
        }),
        prisma.fniWorkspace.findMany({
          where: { cycleId },
          include: {
            responses: true,
            evidences: workspaceEvidence,
            documentRequirements: true,
            reviews: {
              include: {
                reviewedBy: {
                  select: {
                    email: true,
                  },
                },
              },
            },
          },
        }),
      ]);

      const workspaceByKey = new Map(
        workspaces.map((workspace) => [
          `${workspace.schoolId}::${workspace.cycleId}`,
          mapWorkspaceToSnapshot(workspace),
        ])
      );

      return buildFoundationSchoolRows({
        schools,
        cycleId,
        areasSchema: normalizeAreaSchemasFromDb(areas),
        getWorkspaceSnapshot: (ref) =>
          workspaceByKey.get(`${ref.schoolId}::${ref.cycleId}`) ?? defaultWorkspace(),
      });
    },
    async getManagementDashboard(cycleId) {
      const prisma = getClient();
      const [cycle, schools, areas, workspaces] = await Promise.all([
        prisma.cycle.findUnique({
          where: { id: cycleId },
        }),
        prisma.school.findMany({
          orderBy: { code: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            managerName: true,
            managerEmail: true,
          },
        }),
        prisma.area.findMany({
          where: { status: "ACTIVE" },
          orderBy: { sortOrder: "asc" },
          include: {
            indicators: {
              where: { status: "ACTIVE" },
              orderBy: { sortOrder: "asc" },
            },
          },
        }),
        prisma.fniWorkspace.findMany({
          where: { cycleId },
          include: {
            school: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
            responses: true,
            evidences: workspaceEvidence,
            documentRequirements: true,
            reviews: {
              include: {
                reviewedBy: {
                  select: {
                    email: true,
                  },
                },
                indicator: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    areaId: true,
                    area: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        }),
      ]);

      return {
        cycle: mapManagementCycleDto(cycle, cycleId),
        schools: buildManagementDashboardSchools({
          schools,
          cycleId,
          areas,
          workspaces,
        }),
        issues: buildManagementDashboardIssues(workspaces),
      };
    },
    async createCycle(payload) {
      const prisma = getClient();
      const existing = await prisma.cycle.findUnique({
        where: { id: payload.id },
        select: { id: true },
      });

      if (existing) {
        throw new Error(`Ya existe un ciclo con id ${payload.id}.`);
      }

      const cycle = await prisma.cycle.create({
        data: {
          id: payload.id,
          name: payload.name,
          status: "OPEN",
          startsAt: toDateOrNull(payload.startsAt),
          endsAt: toDateOrNull(payload.endsAt),
          closedAt: null,
        },
      });

      return mapManagementCycleDto(cycle, payload.id);
    },
    async updateCycle(cycleId, payload) {
      const prisma = getClient();
      await getCycleOrThrow(prisma, cycleId);

      const cycle = await prisma.cycle.update({
        where: { id: cycleId },
        data: {
          name: payload.name,
          startsAt: toDateOrNull(payload.startsAt),
          endsAt: toDateOrNull(payload.endsAt),
        },
      });

      return mapManagementCycleDto(cycle, cycleId);
    },
    async closeCycle(cycleId) {
      const prisma = getClient();
      const existing = await prisma.cycle.findUnique({
        where: { id: cycleId },
      });
      const closedAt = existing?.closedAt ?? new Date();

      const cycle = await prisma.cycle.upsert({
        where: { id: cycleId },
        update: {
          status: "CLOSED",
          closedAt,
        },
        create: {
          id: cycleId,
          name: `Ciclo ${cycleId}`,
          status: "CLOSED",
          startsAt: null,
          endsAt: null,
          closedAt,
        },
      });

      return mapManagementCycleDto(cycle, cycleId);
    },
    async reopenCycle(cycleId) {
      const prisma = getClient();
      await getCycleOrThrow(prisma, cycleId);

      const cycle = await prisma.cycle.update({
        where: { id: cycleId },
        data: {
          status: "OPEN",
          closedAt: null,
        },
      });

      return mapManagementCycleDto(cycle, cycleId);
    },
    async listAreas() {
      const prisma = getClient();
      const areas = await prisma.area.findMany({
        orderBy: { sortOrder: "asc" },
      });

      return areas.map(mapAreaToCatalogDto);
    },
    async listIndicators(filters = {}) {
      const prisma = getClient();
      const indicators = await prisma.indicator.findMany({
        where: buildIndicatorWhere(filters),
        orderBy: [{ areaId: "asc" }, { sortOrder: "asc" }],
      });

      return indicators.map(mapIndicatorToCatalogDto);
    },
    async getIndicator(indicatorId) {
      const prisma = getClient();
      const indicator = await prisma.indicator.findUnique({
        where: { id: indicatorId },
      });

      return indicator ? mapIndicatorToCatalogDto(indicator) : null;
    },
    async updateIndicator(indicatorId, payload) {
      const prisma = getClient();
      const existing = await prisma.indicator.findUnique({
        where: { id: indicatorId },
        select: { id: true },
      });

      if (!existing) {
        throw new Error(`No se encontro el indicador ${indicatorId}.`);
      }

      const indicator = await prisma.indicator.update({
        where: { id: indicatorId },
        data: {
          name: payload.name,
          sortOrder: payload.order,
          status: payload.status === "inactive" ? "INACTIVE" : "ACTIVE",
        },
      });

      return mapIndicatorToCatalogDto(indicator);
    },
    async seedCatalog() {
      return seedPrismaCatalog();
    },
  };
}
