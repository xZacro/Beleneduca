import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveApiDataDir } from "./fni-data-dir.mjs";

const dataDir = resolveApiDataDir();
const documentsDir = path.join(dataDir, "documents");
const managedDocumentsDir = path.join(documentsDir, "evidence");
const metadataPath = path.join(dataDir, "documents.json");

const MAX_UPLOAD_BYTES = 10_000_000;

let writeQueue = Promise.resolve();

function defaultDocumentsDb() {
  return {
    documents: {},
  };
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function safeFileName(value) {
  return String(value ?? "document.pdf")
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/\s+/g, "_");
}

async function ensureDocumentStore() {
  await mkdir(documentsDir, { recursive: true });

  try {
    await access(metadataPath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    try {
      await writeFile(metadataPath, `${JSON.stringify(defaultDocumentsDb(), null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    } catch (writeError) {
      if (writeError.code !== "EEXIST") throw writeError;
    }
  }
}

async function readDocumentsDb() {
  await ensureDocumentStore();
  const parsed = JSON.parse(await readFile(metadataPath, "utf8"));
  return { documents: isRecord(parsed.documents) ? parsed.documents : {} };
}

function updateDocumentsDb(mutator) {
  const nextWrite = writeQueue.then(async () => {
    const db = await readDocumentsDb();
    const result = await mutator(db);
    const pendingPath = `${metadataPath}.tmp`;
    await writeFile(pendingPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");
    await rename(pendingPath, metadataPath);
    return result;
  });

  writeQueue = nextWrite.catch(() => undefined);
  return nextWrite;
}

export class DocumentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function readPdfUpload(request) {
  const contentType = request.headers["content-type"] ?? "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    throw new DocumentError(400, "Se esperaba un formulario con un archivo PDF.");
  }

  const maxBodyBytes = MAX_UPLOAD_BYTES + 1024 * 1024;
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size <= maxBodyBytes) chunks.push(buffer);
  }
  if (size > maxBodyBytes) throw new DocumentError(413, "El PDF supera el límite de 10 MB.");

  let form;
  try {
    form = await new Response(Buffer.concat(chunks), {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    throw new DocumentError(400, "No se pudo leer el formulario del archivo PDF.");
  }

  const [file, ...extraFiles] = form.getAll("file");
  if (!file || typeof file === "string" || extraFiles.length) {
    throw new DocumentError(400, "Selecciona un archivo PDF por carga.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new DocumentError(413, "El PDF supera el límite de 10 MB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!/^%PDF-\d\.\d$/.test(buffer.subarray(0, 8).toString("latin1"))) {
    throw new DocumentError(400, "Solo se permiten archivos PDF.");
  }

  const originalName = form.get("fileName");
  const filename = typeof originalName === "string" && originalName ? originalName : file.name;
  const name = path.posix.basename(filename.replaceAll("\\", "/")).replace(/\p{Cc}/gu, "") || "document.pdf";
  return { name, sizeBytes: file.size, buffer, form };
}

export async function writeManagedPdf(id, buffer) {
  await mkdir(managedDocumentsDir, { recursive: true });
  const filename = managedPdfPath(id);
  const pending = filename + ".part";
  try {
    await writeFile(pending, buffer, { flag: "wx" });
    await rename(pending, filename);
  } catch (error) {
    await unlink(pending).catch(() => {});
    throw error;
  }
}

export async function readManagedPdf(id) {
  try {
    return await readFile(managedPdfPath(id));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteManagedPdf(id) {
  try {
    await unlink(managedPdfPath(id));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function managedPdfPath(id) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Identificador inválido para el archivo PDF.");
  }
  return path.join(managedDocumentsDir, id + ".pdf");
}

export async function readEvidencePdf(evidence, ref) {
  const { permanentDocumentId, legacyStorageKey } = evidence;
  if (legacyStorageKey != null) {
    const inline = legacyStorageKey.match(/^data:application\/pdf(?:;charset=[^;,]+)?;base64,(.+)$/i);
    if (inline) return Buffer.from(inline[1], "base64");
    const legacyId = getLegacyDocumentId(legacyStorageKey);
    if (!legacyId) return null;
    const file = await readDocument(legacyId);
    if (!file || file.meta.schoolId !== ref.schoolId || file.meta.cycleId !== ref.cycleId ||
        file.meta.indicatorId !== evidence.indicatorId) return null;
    return file.buffer;
  }
  return readManagedPdf(permanentDocumentId ?? evidence.id);
}

export function getLegacyDocumentId(storageKey) {
  if (typeof storageKey !== "string") return null;
  if (storageKey.startsWith("doc:")) return storageKey.slice(4).trim() || null;
  const match = storageKey.match(/^\/api\/fni\/documents\/([^/]+)\/download(?:$|[?#])/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function buildDocumentDownloadUrl(documentId) {
  return `/api/fni/documents/${encodeURIComponent(documentId)}/download`;
}

export function serializeEvidence(row) {
  const legacyKey = row.legacyStorageKey ?? "";
  const legacyUrl = /^(https?:\/\/|\/(?![\/\\]))/i.test(legacyKey) ? legacyKey : null;
  const managed = row.legacyStorageKey == null || /^data:application\/pdf(?:;charset=[^;,]+)?;base64,/i.test(legacyKey)
    || getLegacyDocumentId(legacyKey);
  return {
    id: row.id,
    name: row.name,
    size: row.sizeBytes,
    type: "application/pdf",
    uploadedAt: new Date(row.uploadedAt).toISOString(),
    source: row.permanentDocumentId ? "permanent" : "cycle",
    permanentDocumentId: row.permanentDocumentId ?? null,
    downloadUrl: managed ? buildDocumentDownloadUrl(row.id) : legacyUrl,
  };
}

export function serializePermanentDocument(row) {
  return {
    id: row.id,
    name: row.name,
    size: row.sizeBytes,
    type: "application/pdf",
    uploadedAt: new Date(row.uploadedAt).toISOString(),
    category: row.category,
    supersedesId: row.supersedesId ?? null,
    isCurrent: !row.successor,
    downloadUrl: `/api/fni/permanent-documents/${encodeURIComponent(row.id)}/download`,
  };
}

export function assertEvidenceEditable({ cycle, submissionStatus, schoolUser }) {
  if (!cycle) throw new DocumentError(404, "No se encontró el ciclo.");
  if (cycle.closedAt || cycle.status === "CLOSED" || cycle.status === "ARCHIVED") {
    throw new DocumentError(409, "Este ciclo está cerrado y no admite cambios en sus evidencias.");
  }
  if (schoolUser && !["borrador", "devuelto", "BORRADOR", "DEVUELTO"].includes(submissionStatus)) {
    throw new DocumentError(409, "El formulario debe estar en borrador o devuelto para cambiar sus evidencias.");
  }
}

function serializeDocument(meta) {
  return {
    id: meta.id,
    name: meta.name,
    type: meta.type,
    size: meta.size,
    uploadedAt: meta.uploadedAt,
    dataUrl: null,
    downloadUrl: buildDocumentDownloadUrl(meta.id),
  };
}

export async function upsertDocumentFromBuffer(payload) {
  await ensureDocumentStore();

  const documentId =
    typeof payload.documentId === "string" && payload.documentId.trim()
      ? payload.documentId.trim()
      : randomUUID();
  const existingMeta = await getDocumentMeta(documentId);
  const fileName =
    typeof payload.name === "string" && payload.name.trim()
      ? payload.name.trim()
      : existingMeta?.name ?? "document.pdf";
  const contentType =
    typeof payload.type === "string" && payload.type.trim()
      ? payload.type.trim()
      : existingMeta?.type ?? "application/pdf";
  const buffer = Buffer.isBuffer(payload.buffer)
    ? payload.buffer
    : Buffer.from(payload.buffer ?? "");
  const storageFileName =
    existingMeta?.storageFileName ?? `${documentId}-${safeFileName(fileName)}`;
  const uploadedAt =
    typeof payload.uploadedAt === "string" && payload.uploadedAt.trim()
      ? payload.uploadedAt.trim()
      : existingMeta?.uploadedAt ?? new Date().toISOString();
  const storagePath = path.join(documentsDir, storageFileName);

  await writeFile(storagePath, buffer);

  const documentMeta = {
    id: documentId,
    schoolId: payload.schoolId,
    cycleId: payload.cycleId,
    indicatorId: payload.indicatorId,
    name: fileName,
    type: contentType,
    size: buffer.length,
    storageFileName,
    uploadedAt,
    uploadedByEmail: payload.uploadedByEmail ?? existingMeta?.uploadedByEmail ?? null,
  };

  await updateDocumentsDb((db) => {
    db.documents[documentId] = documentMeta;
  });

  return serializeDocument(documentMeta);
}

export async function initDocumentStore() {
  await ensureDocumentStore();
}

export async function checkDocumentStoreReadiness() {
  await ensureDocumentStore();
  const db = await readDocumentsDb();

  return {
    ok: true,
    documentsDir,
    metadataPath,
    documentCount: Object.keys(db.documents ?? {}).length,
  };
}

export async function getDocumentMeta(documentId) {
  const db = await readDocumentsDb();
  if (!Object.hasOwn(db.documents, documentId)) return null;
  const meta = db.documents[documentId];
  return isRecord(meta) ? meta : null;
}

export async function removeLegacyDocument(documentId) {
  const document = await updateDocumentsDb((db) => {
    if (!Object.hasOwn(db.documents, documentId)) return null;
    const entry = db.documents[documentId];
    delete db.documents[documentId];
    return entry;
  });
  if (!document) return;
  try {
    await unlink(path.join(documentsDir, path.basename(document.storageFileName)));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

export async function readDocument(documentId) {
  const documentMeta = await getDocumentMeta(documentId);
  if (!documentMeta) return null;

  try {
    const buffer = await readFile(path.join(documentsDir, path.basename(documentMeta.storageFileName)));
    return { meta: documentMeta, buffer };
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
