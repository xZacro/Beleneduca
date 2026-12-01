import { readFileSync } from "node:fs";
import { DocumentError } from "./fni-documents.mjs";

const rules = JSON.parse(readFileSync(new URL("../src/shared/fni/schema/documentRequirementRules.json", import.meta.url), "utf8"));

export function parseDocumentRequirement(body) {
  if (typeof body?.notApplicable !== "boolean" || typeof body?.reason !== "string" || !Object.hasOwn(body, "expectedUpdatedAt")) throw new DocumentError(400, "Indica si el documento aplica y el motivo correspondiente.");
  const reason = body.reason.trim();
  if (body.notApplicable && !reason) throw new DocumentError(400, "Escribe el motivo por el que este documento no aplica.");
  if (reason.length > rules.maxReasonLength) throw new DocumentError(400, `El motivo debe tener hasta ${rules.maxReasonLength} caracteres.`);
  if (body.expectedUpdatedAt !== null && (typeof body.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(body.expectedUpdatedAt)))) throw new DocumentError(400, "Actualiza el estado documental antes de guardar.");
  return { notApplicable: body.notApplicable, reason: body.notApplicable ? reason : "", expectedUpdatedAt: body.expectedUpdatedAt };
}

export function serializeDocumentRequirement(row) {
  return { notApplicable: Boolean(row?.notApplicable), reason: row?.reason ?? "", updatedAt: row?.updatedAt ? new Date(row.updatedAt).toISOString() : null, updatedByName: row?.updatedByName ?? null };
}

export function assertRequirementCurrent(row, expectedUpdatedAt) {
  if (serializeDocumentRequirement(row).updatedAt !== expectedUpdatedAt) throw new DocumentError(409, "El estado documental cambió. Actualiza el indicador para revisar el motivo antes de guardar.");
}

export function nextRequirementTime(row) {
  return new Date(Math.max(Date.now(), row?.updatedAt ? new Date(row.updatedAt).getTime() + 1 : 0)).toISOString();
}

export function assertPdfRequired(row) {
  if (row?.notApplicable) throw new DocumentError(409, "Este documento está marcado No aplica. Vuelve a solicitar PDF antes de agregar o restaurar archivos.");
}
