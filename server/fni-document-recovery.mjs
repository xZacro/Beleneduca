import { assertEvidenceEditable, DocumentError } from "./fni-documents.mjs";

const days = Number(process.env.FNI_DOCUMENT_TRASH_DAYS ?? 30);
if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error("FNI_DOCUMENT_TRASH_DAYS debe ser un entero entre 1 y 365.");
export const documentTrashDays = days;
export const clearedTrashFields = { deletedAt: null, restoreUntil: null, deletedByName: null };

export function trashFields(deletedByName = "Usuario") {
  const now = new Date();
  return { deletedAt: now.toISOString(), restoreUntil: new Date(now.getTime() + days * 86_400_000).toISOString(), deletedByName };
}

export function isRecoverable(row, now = new Date()) {
  return Boolean(row?.deletedAt && row.restoreUntil && new Date(row.restoreUntil).getTime() > now.getTime());
}

export function assertRestorable(row, deletedAt) {
  if (!row?.deletedAt || new Date(row.deletedAt).toISOString() !== deletedAt) {
    throw new DocumentError(409, "El documento cambió desde que abriste la papelera. Actualiza la lista.");
  }
  if (!isRecoverable(row)) throw new DocumentError(410, "El plazo para recuperar este documento terminó.");
}

export function serializeTrashItem(row, kind, { cycle, indicatorName, hasDocumentFields = true, submissionStatus, schoolUser, isCurrent, documentNotApplicable = false } = {}) {
  let blockedReason = null;
  if (kind === "evidence") {
    try { assertEvidenceEditable({ cycle, submissionStatus, schoolUser }); }
    catch (error) { if (!(error instanceof DocumentError)) throw error; blockedReason = error.message; }
    if (!hasDocumentFields) blockedReason = "El indicador ya no admite documentos. Contacta a la administración.";
    if (documentNotApplicable && !blockedReason) blockedReason = "El indicador está marcado No aplica. Vuelve a solicitar PDF antes de restaurarlo.";
  }
  return {
    id: row.id, kind, name: row.name, deletedAt: new Date(row.deletedAt).toISOString(),
    restoreUntil: new Date(row.restoreUntil).toISOString(), deletedByName: row.deletedByName ?? "Usuario",
    cycleId: row.cycleId ?? null, cycleName: cycle?.name ?? null,
    indicatorId: row.indicatorId ?? null, indicatorName: indicatorName ?? null,
    isCurrent: kind === "permanent" ? Boolean(isCurrent) : null,
    canRestore: !blockedReason, blockedReason,
  };
}
