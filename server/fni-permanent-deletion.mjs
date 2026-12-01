import { createHash } from "node:crypto";
import { DocumentError } from "./fni-documents.mjs";

export function buildPermanentDeletionPlan(schoolId, ids, documents, uses) {
  const selected = new Set(ids);
  const current = documents.filter((row) => selected.has(row.id) && row.schoolId === schoolId && !row.deletedAt);
  if (current.length !== ids.length) {
    throw new DocumentError(409, "La selección cambió o contiene documentos de otro colegio. Actualiza la biblioteca y vuelve a intentarlo.");
  }
  if (uses.some((use) => selected.has(use.permanentDocumentId) && use.schoolId !== schoolId)) {
    throw new DocumentError(409, "Los usos de estos documentos necesitan revisión antes de eliminarlos.");
  }
  const items = current.map((row) => ({
    id: row.id, name: row.name, isCurrent: !row.successor,
    uses: uses.filter((use) => use.permanentDocumentId === row.id).map((use) => ({
      evidenceId: use.id, indicatorId: use.indicatorId, indicatorLabel: use.indicatorLabel,
      cycleId: use.cycleId, cycleName: use.cycleName,
      preserved: Boolean(use.preserved),
    })).sort((a, b) => a.evidenceId.localeCompare(b.evidenceId)),
  })).sort((a, b) => a.id.localeCompare(b.id));
  const removedUses = items.flatMap((item) => item.uses).filter((use) => !use.preserved).length;
  const preservedUses = items.flatMap((item) => item.uses).filter((use) => use.preserved).length;
  const token = createHash("sha256").update(JSON.stringify({ schoolId, documents: items })).digest("hex");
  return { schoolId, documents: items, removedUses, preservedUses, token };
}

export function assertPermanentDeletionPlan(plan, token) {
  if (typeof token !== "string" || token !== plan.token) {
    throw new DocumentError(409, "Los usos de estos documentos cambiaron. Actualiza la confirmación para revisarlos antes de eliminar.");
  }
}
