import { readFile } from "node:fs/promises";
import { zipSync } from "fflate";
import { DocumentError } from "./fni-documents.mjs";

export const documentBatchRules = JSON.parse(await readFile(
  new URL("../src/shared/fni/schema/documentBatchRules.json", import.meta.url), "utf8"
));

export function parseDocumentSelection(value) {
  if (!Array.isArray(value) || !value.length || value.length > documentBatchRules.maxFiles) {
    throw new DocumentError(400, `Selecciona entre 1 y ${documentBatchRules.maxFiles} documentos.`);
  }
  const selected = new Map();
  for (const item of value) {
    if (!item || typeof item.id !== "string" || !item.id.trim() || item.id.length > 512 ||
        !["evidence", "permanent"].includes(item.kind)) {
      throw new DocumentError(400, "La selección contiene un documento inválido.");
    }
    const document = { id: item.id.trim(), kind: item.kind };
    selected.set(`${document.kind}:${document.id}`, document);
  }
  return [...selected.values()];
}

export function parseEvidenceSelection(value) {
  if (!Array.isArray(value)) throw new DocumentError(400, "Selecciona los documentos del ciclo.");
  return parseDocumentSelection(value.map((id) => ({ id, kind: "evidence" }))).map((item) => item.id);
}

export function assertArchiveSize(size) {
  if (size > documentBatchRules.maxArchiveBytes) {
    throw new DocumentError(413, "La selección supera 100 MB. Descarga los documentos en grupos más pequeños.");
  }
}

export function createDocumentArchive(files) {
  assertArchiveSize(files.reduce((total, file) => total + file.buffer.length, 0));
  const used = new Set();
  const entries = files.map(({ name, buffer }) => {
    const clean = String(name ?? "Documento.pdf").slice(0, 2048).normalize("NFC")
      .replace(/[\p{Cc}\\/:*?"<>|]/gu, "_").replace(/^\.+/, "").trim();
    let stem = (clean.replace(/\.pdf$/i, "").slice(0, 180).trim() || "Documento");
    if (/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(stem)) stem = "Documento " + stem;
    let filename = stem + ".pdf";
    let suffix = 2;
    while (used.has(filename.toLowerCase())) filename = `${stem} (${suffix++}).pdf`;
    used.add(filename.toLowerCase());
    return [filename, buffer];
  });
  return Buffer.from(zipSync(Object.fromEntries(entries), { level: 0 }));
}
