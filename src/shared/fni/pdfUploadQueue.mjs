import rules from "./schema/documentUploadRules.json" with { type: "json" };

export const pdfUploadRules = rules;
export const isPendingPdfUpload = item => item.status === "pending" || item.status === "failed";
const fingerprint = file => JSON.stringify([file.name, file.size, file.lastModified, file.type]);

export function addPdfUploads(current, files, makeKey, validate) {
  const known = new Set(current.map(item => fingerprint(item.file)));
  const additions = [];
  let repeated = 0;
  for (const file of files) {
    const signature = fingerprint(file);
    if (known.has(signature)) { repeated++; continue; }
    known.add(signature);
    const error = validate(file);
    additions.push({ file, uploadKey: makeKey(), status: error ? "invalid" : "pending", error });
  }
  const next = [...current, ...additions];
  if (next.length > rules.maxFiles) return { items: current, repeated, error: `Puedes seleccionar hasta ${rules.maxFiles} archivos por carga. Elige un grupo más pequeño.` };
  if (next.filter(item => item.status !== "invalid").reduce((total, item) => total + item.file.size, 0) > rules.maxTotalBytes) return { items: current, repeated, error: "La selección supera 100 MB. Elige un grupo más pequeño." };
  return { items: next, repeated, error: "" };
}

// Cada PDF conserva la validación y la clave de reintento de la API existente.
// La secuencia evita respuestas fuera de orden para la lista de evidencias.
export async function runPdfUploadQueue(items, upload, options) {
  let next = items.map(item => ({ ...item }));
  const publish = () => options.onProgress(next);
  for (let index = 0; index < next.length; index++) {
    if (options.shouldStop()) break;
    if (!isPendingPdfUpload(next[index])) continue;
    const item = next[index];
    next = next.map((entry, position) => position === index ? { ...entry, status: "uploading", error: "" } : entry);
    publish();
    try {
      const result = await upload(item);
      next = next.map((entry, position) => position === index ? { ...entry, status: "uploaded", error: "" } : entry);
      options.onUploaded(item, result);
    } catch (cause) {
      next = next.map((entry, position) => position === index ? { ...entry, status: "failed", error: options.formatError(cause) } : entry);
      publish();
      if (options.stopOnError(cause)) break;
      continue;
    }
    publish();
  }
  return next;
}
