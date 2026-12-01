import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { DocumentError, serializeEvidence, serializePermanentDocument } from "./fni-documents.mjs";

const categories = JSON.parse(await readFile(new URL("../src/shared/fni/schema/permanentDocumentCategories.json", import.meta.url), "utf8"));
const normalize = (value) => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-CL");
export const catalogKey = ({ id, kind }) => `${kind}:${id}`;

// Ambos proveedores entregan solo metadatos. Un permanente conserva una fila y todos sus usos.
export function buildDocumentCatalog({ schools, cycles, indicators, evidences, permanents }) {
  const schoolMap = new Map(schools.map((row) => [row.id, row]));
  const cycleMap = new Map(cycles.map((row) => [row.id, row]));
  const indicatorMap = new Map(indicators.map((row) => [row.id, row]));
  const active = evidences.filter((row) => !row.deletedAt);
  function use(row) {
    const cycle = cycleMap.get(row.cycleId);
    const indicator = indicatorMap.get(row.indicatorId);
    return {
      evidenceId: row.id, schoolId: row.schoolId, cycleId: row.cycleId,
      cycleName: cycle?.name ?? `Ciclo ${row.cycleId}`,
      closed: !cycle || Boolean(cycle.closedAt || cycle.isClosed) || ["CLOSED", "ARCHIVED"].includes(cycle.status),
      indicatorId: row.indicatorId, indicatorLabel: indicator?.name ?? row.indicatorId,
      areaId: indicator?.areaId ?? "", areaLabel: indicator?.areaName ?? "",
    };
  }
  function context(row) {
    const school = schoolMap.get(row.schoolId);
    return { schoolId: row.schoolId, schoolCode: school?.code ?? row.schoolId, schoolName: school?.name ?? row.schoolId };
  }
  const annual = active.filter((row) => !row.permanentDocumentId).map((row) => {
    const usage = use(row);
    return { key: `evidence:${row.id}`, kind: "evidence", file: serializeEvidence(row), ...context(row),
      categoryId: null, categoryLabel: null, categoryGroup: null, isCurrent: null, inLibrary: false,
      uses: [usage], canDelete: !usage.closed,
      blockedReason: usage.closed ? "Evidencia de un ciclo cerrado: solo consulta." : null,
      download: { id: row.id, kind: "evidence" },
    };
  });
  const usesByDocument = new Map();
  for (const row of active) if (row.permanentDocumentId) {
    const matches = usesByDocument.get(row.permanentDocumentId) ?? [];
    matches.push(row); usesByDocument.set(row.permanentDocumentId, matches);
  }
  const library = permanents.flatMap((row) => {
    const references = (usesByDocument.get(row.id) ?? []).sort((a, b) => a.id.localeCompare(b.id));
    if (row.deletedAt && !references.length) return [];
    const category = categories.find((entry) => entry.id === row.category);
    const file = serializePermanentDocument(row);
    if (row.deletedAt) file.downloadUrl = serializeEvidence(references[0]).downloadUrl;
    return [{ key: `permanent:${row.id}`, kind: "permanent", file: { ...file, source: "permanent" }, ...context(row),
      categoryId: row.category, categoryLabel: category?.name ?? row.category, categoryGroup: category?.group ?? "",
      isCurrent: file.isCurrent, inLibrary: !row.deletedAt, uses: references.map(use), canDelete: !row.deletedAt,
      blockedReason: row.deletedAt ? "Retirado de la biblioteca. Se conserva como evidencia histórica." : null,
      download: row.deletedAt ? { id: references[0].id, kind: "evidence" } : { id: row.id, kind: "permanent" },
    }];
  });
  return [...annual, ...library].sort((a, b) => b.file.uploadedAt.localeCompare(a.file.uploadedAt) || a.key.localeCompare(b.key));
}

export function parseCatalogQuery(params) {
  const result = {};
  for (const [key, max] of [["schoolId", 240], ["cycleId", 240], ["categoryId", 100], ["q", 200]]) {
    const value = params.get(key)?.trim() ?? "";
    if (value.length > max) throw new DocumentError(400, "Uno de los filtros es demasiado largo.");
    result[key] = value;
  }
  for (const [key, values] of [["kind", ["all", "evidence", "permanent"]], ["versions", ["all", "current", "previous"]]]) {
    result[key] = params.get(key) ?? "all";
    if (!values.includes(result[key])) throw new DocumentError(400, "Selecciona un filtro válido.");
  }
  for (const [key, fallback, max] of [["page", 1, 1_000_000], ["pageSize", 25, 100]]) {
    const raw = params.get(key) ?? String(fallback);
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > max) throw new DocumentError(400, "La página solicitada no es válida.");
    result[key] = Number(raw);
  }
  return result;
}

export function filterDocumentCatalog(rows, filters) {
  const query = normalize(filters.q);
  const matching = rows.filter((row) => (!filters.schoolId || row.schoolId === filters.schoolId)
    && (!filters.cycleId || row.uses.some((use) => use.cycleId === filters.cycleId))
    && (!filters.categoryId || row.categoryId === filters.categoryId)
    && (filters.kind === "all" || row.kind === filters.kind)
    && (filters.versions === "all" || row.kind !== "permanent" || row.isCurrent === (filters.versions === "current"))
    && (!query || normalize([row.file.name, row.schoolCode, row.schoolName, row.categoryLabel, row.categoryGroup,
      ...row.uses.flatMap((use) => [use.cycleName, use.indicatorLabel, use.areaLabel])].join(" ")).includes(query)));
  const pageCount = Math.max(1, Math.ceil(matching.length / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  return { items: matching.slice((page - 1) * filters.pageSize, page * filters.pageSize), total: matching.length, page,
    pageSize: filters.pageSize, pageCount, schoolCount: new Set(matching.map((row) => row.schoolId)).size,
    permanentCount: matching.filter((row) => row.kind === "permanent").length };
}

export function buildCatalogDeletionPlan(rows, selected) {
  const indexed = new Map(rows.map((row) => [row.key, row]));
  const documents = selected.map((ref) => {
    const row = indexed.get(catalogKey(ref));
    if (!row?.canDelete || row.uses.some((use) => use.schoolId !== row.schoolId)) {
      throw new DocumentError(409, "La selección cambió o incluye documentos de solo consulta. Actualiza la lista y vuelve a seleccionar.");
    }
    return { id: row.file.id, kind: row.kind, name: row.file.name, uploadedAt: row.file.uploadedAt,
      schoolId: row.schoolId, schoolLabel: `${row.schoolCode} - ${row.schoolName}`, isCurrent: row.isCurrent,
      uses: [...row.uses].sort((a, b) => a.evidenceId.localeCompare(b.evidenceId)) };
  }).sort((a, b) => catalogKey(a).localeCompare(catalogKey(b)));
  const permanentUses = documents.filter((row) => row.kind === "permanent").flatMap((row) => row.uses);
  return { documents, token: createHash("sha256").update(JSON.stringify(documents)).digest("hex"),
    removedUses: permanentUses.filter((use) => !use.closed).length, preservedUses: permanentUses.filter((use) => use.closed).length };
}

export function assertCatalogDeletionPlan(plan, token) {
  if (typeof token !== "string" || plan.token !== token) throw new DocumentError(409, "Los documentos o sus usos cambiaron. Actualiza la confirmación antes de eliminar.");
}
