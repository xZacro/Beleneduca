import "dotenv/config";

import { randomUUID } from "node:crypto";
import { access, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { PasswordPolicyError } from "./fni-password-policy.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildClearSessionCookie,
  buildSetSessionCookie,
  canAccessSchool,
  changePassword,
  closeAuthStore,
  getSessionFromRequest,
  initAuthStore,
  isFoundationUser,
  loginWithCredentials,
  logoutSession,
  recordHeartbeat,
  touchSession,
} from "./fni-auth.mjs";
import { closeAuditStore, initAuditStore, recordAuditEvent, getAuditHealth } from "./fni-audit.mjs";
import { closeActivityReader, queryActivity, recoveryRequests } from "./fni-activity.mjs";
import { parseActivityQuery } from "./fni-activity-rules.mjs";
import { createDocumentTransferAudit } from "./fni-document-transfer.mjs";
import { isRecord, parseWorkspaceRef } from "./fni-domain.mjs";
import {
  checkDocumentStoreReadiness,
  deleteManagedPdf,
  DocumentError,
  getDocumentMeta,
  getLegacyDocumentId,
  initDocumentStore,
  readEvidencePdf,
  readManagedPdf,
  readPdfUpload,
  removeLegacyDocument,
  writeManagedPdf,
} from "./fni-documents.mjs";
import {
  closeManagementProvider,
  createManagementUser,
  initManagementProvider,
  listManagementAudit,
  listManagementCycles,
  listManagementSchools,
  listManagementSessions,
  listManagementUsers,
  resetManagementUserPassword,
  updateManagementUser,
} from "./fni-management.mjs";
import { createLogger, isRequestLoggingEnabled } from "./fni-logger.mjs";
import { createStorage } from "./fni-storage.mjs";
import { AuthorizationError, isAdmin, isPlatformAdmin } from "./fni-roles.mjs";
import { assertArchiveSize, createDocumentArchive, parseDocumentSelection, parseEvidenceSelection } from "./fni-document-batches.mjs";
import { documentTrashDays, isRecoverable } from "./fni-document-recovery.mjs";
import { parseDocumentRequirement } from "./fni-document-requirements.mjs";
import { assertCatalogDeletionPlan, filterDocumentCatalog, parseCatalogQuery } from "./fni-document-catalog.mjs";
import { assertPermanentDeletionPlan } from "./fni-permanent-deletion.mjs";
import { createProfilePreview, isDemoProfileEditingAvailable, isProfilePreviewRequestAllowed, parseProfilePreviewRequest, ProfilePreviewError, profilePreviewRules } from "./fni-profile-preview.mjs";

// Entrada HTTP principal: primero resuelve infraestructura y luego enruta cada dominio.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.FNI_API_PORT ?? process.env.PORT ?? 4100);
const HOST = process.env.FNI_API_HOST?.trim() || undefined;
const SERVE_STATIC = String(process.env.FNI_SERVE_STATIC ?? "false").trim().toLowerCase() === "true";
const STATIC_DIR = process.env.FNI_STATIC_DIR
  ? path.resolve(process.env.FNI_STATIC_DIR)
  : path.join(__dirname, "..", "dist");
const storage = await createStorage();
const logger = createLogger("api");
const permanentCategories = JSON.parse(await readFile(
  new URL("../src/shared/fni/schema/permanentDocumentCategories.json", import.meta.url),
  "utf8"
));

const KNOWN_CLIENT_ERROR_MESSAGES = [
  "Debes enviar",
  "El email",
  "El nombre",
  "El id del ciclo",
  "El nombre del ciclo",
  "El nombre del indicador",
  "El orden del indicador",
  "El estado del indicador",
  "El estado",
  "La fecha de inicio",
  "La fecha de termino",
  "La contrasena actual",
  "La nueva contrasena",
  "No pudimos validar la sesion actual",
  "No puedes desactivar tu propio usuario",
  "Debe existir al menos un usuario Admin activo",
  "Debe existir al menos un administrador de plataforma activo",
  "La contraseña",
  "La nueva contraseña",
  "Ya existe un ciclo",
  "Los usuarios con rol Colegio",
  "Los usuarios con rol",
  "El colegio seleccionado",
  "No se encontro el ciclo",
  "No se encontro el usuario",
  "Se enviaron roles invalidos",
  "Debes enviar al menos un rol",
  "La administracion de usuarios requiere",
];

function buildCorsHeaders(request) {
  const origin = request.headers.origin;
  const headers = {};

  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Vary"] = "Origin";
  }

  return headers;
}

function sendJson(request, response, statusCode, payload, extraHeaders = {}) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...buildCorsHeaders(request),
    ...extraHeaders,
  });
  response.end(JSON.stringify(payload));
}

function sendNoContent(request, response, statusCode = 204, extraHeaders = {}) {
  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    ...buildCorsHeaders(request),
    ...extraHeaders,
  });
  response.end();
}

function sendError(request, response, statusCode, message, extraHeaders = {}) {
  sendJson(request, response, statusCode, { message }, extraHeaders);
}

function sendPdf(request, response, file, download = false) {
  response.writeHead(200, {
    "Content-Type": file.meta.type,
    "Content-Length": String(file.buffer.length),
    "Content-Disposition": contentDisposition(file.meta.name, download),
    "Cache-Control": "no-store",
    ...buildCorsHeaders(request),
  });
  response.end(file.buffer);
}

function getStaticContentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".html") return "text/html; charset=utf-8";
  if (extension === ".js" || extension === ".mjs") return "text/javascript; charset=utf-8";
  if (extension === ".css") return "text/css; charset=utf-8";
  if (extension === ".json") return "application/json; charset=utf-8";
  if (extension === ".svg") return "image/svg+xml";
  if (extension === ".png") return "image/png";
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".ico") return "image/x-icon";
  if (extension === ".webp") return "image/webp";
  return "application/octet-stream";
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveStaticFile(requestPathname) {
  const normalizedPathname = decodeURIComponent(requestPathname || "/");
  const requestedRelativePath =
    normalizedPathname === "/" ? "index.html" : normalizedPathname.replace(/^\/+/, "");
  const requestedFilePath = path.resolve(STATIC_DIR, requestedRelativePath);

  if (!requestedFilePath.startsWith(STATIC_DIR)) {
    return null;
  }

  if (await fileExists(requestedFilePath)) {
    return {
      filePath: requestedFilePath,
      isFallback: requestedRelativePath === "index.html",
    };
  }

  if (path.extname(requestedRelativePath)) {
    return null;
  }

  const fallbackPath = path.join(STATIC_DIR, "index.html");
  if (!(await fileExists(fallbackPath))) {
    return null;
  }

  return {
    filePath: fallbackPath,
    isFallback: true,
  };
}

async function tryServeStaticApp(request, response, pathname) {
  if (!SERVE_STATIC) {
    return false;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return false;
  }

  const resolvedFile = await resolveStaticFile(pathname);
  if (!resolvedFile) {
    return false;
  }

  const buffer = await readFile(resolvedFile.filePath);
  const cacheControl =
    resolvedFile.isFallback || !resolvedFile.filePath.includes(`${path.sep}assets${path.sep}`)
      ? "no-store"
      : "public, max-age=31536000, immutable";

  response.writeHead(200, {
    "Content-Type": getStaticContentType(resolvedFile.filePath),
    "Content-Length": String(buffer.length),
    "Cache-Control": cacheControl,
  });

  if (request.method === "HEAD") {
    response.end();
    return true;
  }

  response.end(buffer);
  return true;
}

async function readJsonBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("El cuerpo JSON es invalido.");
  }
}

function getPathname(request) {
  const url = new URL(request.url ?? "/", "http://localhost");
  return url.pathname.startsWith("/api") ? url.pathname.slice(4) || "/" : url.pathname;
}

function ensureSchoolAccess(request, response, user, schoolId) {
  if (canAccessSchool(user, schoolId)) return true;
  sendError(request, response, 403, "No tienes permisos para acceder a este colegio.");
  return false;
}

function ensureFoundationAccess(request, response, user) {
  if (isFoundationUser(user)) return true;
  sendError(request, response, 403, "Este recurso requiere perfil Fundacion o Admin.");
  return false;
}

function ensureAdminAccess(request, response, user) {
  if (isAdmin(user)) return true;
  sendError(request, response, 403, "Este recurso requiere perfil Admin.");
  return false;
}

function ensurePlatformAccess(request, response, user) {
  if (isPlatformAdmin(user)) return true;
  sendError(request, response, 403, "Esta acción requiere un administrador de plataforma.");
  return false;
}

function normalizeCycleId(value) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw new Error("El id del ciclo es obligatorio.");
  }

  return normalized;
}

function normalizeCycleName(value) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw new Error("El nombre del ciclo es obligatorio.");
  }

  return normalized;
}

function normalizeCycleDateInput(value, field) {
  if (value == null) return null;

  const raw = String(value).trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return field === "endsAt" ? `${raw}T23:59:59.999Z` : `${raw}T00:00:00.000Z`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new Error(
      field === "endsAt" ? "La fecha de termino es invalida." : "La fecha de inicio es invalida."
    );
  }

  return date.toISOString();
}

function normalizeCycleWindow(startsAt, endsAt) {
  if (startsAt && endsAt && new Date(startsAt).getTime() > new Date(endsAt).getTime()) {
    throw new Error("La fecha de termino no puede ser anterior a la fecha de inicio.");
  }

  return { startsAt, endsAt };
}

function normalizeCycleCreatePayload(body) {
  const id = normalizeCycleId(body.id);
  const name = normalizeCycleName(body.name);
  const startsAt = normalizeCycleDateInput(body.startsAt, "startsAt");
  const endsAt = normalizeCycleDateInput(body.endsAt, "endsAt");

  return {
    id,
    name,
    ...normalizeCycleWindow(startsAt, endsAt),
  };
}

function normalizeCycleUpdatePayload(body) {
  const name = normalizeCycleName(body.name);
  const startsAt = normalizeCycleDateInput(body.startsAt, "startsAt");
  const endsAt = normalizeCycleDateInput(body.endsAt, "endsAt");

  return {
    name,
    ...normalizeCycleWindow(startsAt, endsAt),
  };
}

function normalizeCatalogIndicatorStatus(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (normalized === "active" || normalized === "inactive") {
    return normalized;
  }

  throw new Error("El estado del indicador es invalido.");
}

function normalizeCatalogIndicatorOrder(value) {
  const normalized = Number(value);
  if (!Number.isInteger(normalized) || normalized < 1) {
    throw new Error("El orden del indicador debe ser un numero entero mayor o igual a 1.");
  }

  return normalized;
}

function normalizeCatalogIndicatorName(value) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw new Error("El nombre del indicador es obligatorio.");
  }

  return normalized;
}

function normalizeCatalogIndicatorUpdatePayload(body) {
  return {
    name: normalizeCatalogIndicatorName(body.name),
    order: normalizeCatalogIndicatorOrder(body.order),
    status: normalizeCatalogIndicatorStatus(body.status),
  };
}

function isCycleClosed(cycle) {
  return Boolean(cycle?.isClosed || cycle?.closedAt || cycle?.status === "CLOSED");
}

async function ensureCycleEditable(request, response, cycleId) {
  const cycles = await listManagementCycles();
  const cycle = cycles.find((candidate) => candidate.id === cycleId);

  if (isCycleClosed(cycle)) {
    sendError(
      request,
      response,
      409,
      `El ciclo ${cycle?.name ?? cycleId} esta cerrado y no admite edicion.`
    );
    return false;
  }

  return true;
}

async function recordAuditEventSafe(type, actor, meta) {
  try {
    const preview = actor?.profilePreview;
    await recordAuditEvent(type, preview?.actor ?? actor, preview ? {
      ...meta, profilePreview: { role: preview.role, schoolId: preview.schoolId, allowChanges: preview.allowChanges === true },
    } : meta);
  } catch (error) {
    logger.warn("no se pudo registrar auditoria", { error, type, actorEmail: actor?.email ?? null });
  }
}

async function recordDocumentAudit(actor, meta) {
  const preview = actor?.profilePreview;
  try {
    await recordAuditEvent("CHANGE", preview?.actor ?? actor, preview ? { ...meta, profilePreview: { role: preview.role, schoolId: preview.schoolId, allowChanges: preview.allowChanges === true } } : meta);
  } catch (error) {
    logger.error("registro de documentos no disponible", { error });
    throw new DocumentError(503, "El registro de seguridad no está disponible. Inténtalo nuevamente más tarde.");
  }
}

function auditDocument(row, kind = "evidence") {
  return { documentId: row.id, fileName: row.name, schoolId: kind === "permanent" ? row.schoolId : row.workspace?.schoolId ?? row.schoolId, cycleId: row.workspace?.cycleId ?? row.cycleId ?? null, indicatorId: row.indicatorId ?? null, sizeBytes: Number(row.sizeBytes) || 0 };
}

async function auditDeletionRequest(actor, documents) {
  const operationId = randomUUID();
  for (const document of documents) await recordDocumentAudit(actor, {
    action: "DOCUMENT_MUTATION_REQUESTED", ...document, operationId, fileCount: documents.length, result: "REQUESTED",
  });
  return operationId;
}

async function documentAccessAllowed(request, response, user, schoolId, documentId) {
  if (canAccessSchool(user, schoolId)) return true;
  await recordDocumentAudit(user, { action: "DOCUMENT_ACCESS_DENIED", schoolId, documentId, result: "DENIED" });
  sendError(request, response, 403, "No tienes permiso para acceder a los documentos de este colegio.");
  return false;
}

const traceDocumentTransfer = createDocumentTransferAudit(recordDocumentAudit, (actor, meta) => recordAuditEventSafe("CHANGE", actor, meta));

async function buildReadinessPayload() {
  const [storageStatus, documentsStatus, managedDocumentCount] = await Promise.all([
    typeof storage.checkReadiness === "function"
      ? storage.checkReadiness()
      : Promise.resolve({
          ok: true,
          mode: storage.mode,
          description: storage.description,
        }),
    checkDocumentStoreReadiness(),
    storage.countDocuments(),
  ]);

  return {
    ok: true,
    service: "fni-api-local",
    port: PORT,
    uptimeSeconds: Math.round(process.uptime()),
    storage: {
      mode: storage.mode,
      description: storage.description,
      readiness: storageStatus,
    },
    documents: { ...documentsStatus, documentCount: documentsStatus.documentCount + managedDocumentCount },
  };
}

const actualSessionCache = Symbol("actualSession");

async function getActualSession(request) {
  if (!(actualSessionCache in request)) request[actualSessionCache] = await getSessionFromRequest(request);
  return request[actualSessionCache];
}

async function requireSession(request, response) {
  const session = await getActualSession(request);

  if (!session) {
    sendError(request, response, 401, "Sesion no valida o expirada.", {
      "Set-Cookie": buildClearSessionCookie(),
    });
    return null;
  }

  await touchSession(session.sessionToken);
  return session;
}

async function requireSessionWithoutTouch(request, response) {
  const session = await getActualSession(request);

  if (!session) {
    sendError(request, response, 401, "Sesion no valida o expirada.", {
      "Set-Cookie": buildClearSessionCookie(),
    });
    return null;
  }

  return session;
}

function contentDisposition(name, download = false) {
  const filename = String(name ?? "").replace(/\p{Cc}/gu, "").toWellFormed() || "Documento.pdf";
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (character) => "%" + character.charCodeAt(0).toString(16).toUpperCase()
  );
  return (download ? "attachment" : "inline") + "; filename=\"documento.pdf\"; filename*=UTF-8''" + encoded;
}

function documentField(form, name, maxLength = 240) {
  const field = form.get(name);
  if (field == null || field === "") return null;
  if (typeof field !== "string" || field.length > maxLength) {
    throw new DocumentError(400, "El formulario contiene un campo de documento inválido.");
  }
  return field.trim() || null;
}

function getEvidenceScope(params) {
  const ref = parseWorkspaceRef(params);
  const indicatorId = params.get("indicatorId")?.trim();
  if (!ref || !indicatorId) {
    throw new DocumentError(400, "Indica el colegio, el ciclo y el indicador.");
  }
  return { ref, indicatorId };
}

async function findEvidence(id) {
  const evidence = await storage.getEvidence(id);
  if (evidence) return evidence;

  const legacy = await getDocumentMeta(id);
  return legacy ? storage.findLegacyEvidence(id, legacy) : null;
}

async function cleanRetiredPermanentFile(id) {
  try {
    const row = await storage.getPermanentDocument(id);
    if (row?.deletedAt && !isRecoverable(row) && !await storage.hasPermanentEvidence(id)) await deleteManagedPdf(id);
  } catch (error) {
    logger.warn("no se pudo retirar un archivo permanente del disco", { error, documentId: id });
  }
}

async function cleanEvidenceFile(row, ref, strict = false) {
  if (!row || isRecoverable(row)) return;
  if (row.permanentDocumentId) return cleanRetiredPermanentFile(row.permanentDocumentId);
  try {
    if (row.legacyStorageKey == null) {
      await deleteManagedPdf(row.id);
      return;
    }
    const legacyId = getLegacyDocumentId(row.legacyStorageKey);
    if (!legacyId || !ref) return;
    const meta = await getDocumentMeta(legacyId);
    if (!meta || meta.schoolId !== ref.schoolId || meta.cycleId !== ref.cycleId || meta.indicatorId !== row.indicatorId) return;
    if (!await storage.hasLegacyFileReference(legacyId, meta, row.id)) await removeLegacyDocument(legacyId);
  } catch (error) {
    if (strict) throw error;
    logger.warn("no se pudo retirar un archivo de evidencia del disco", { error, documentId: row.id });
  }
}

async function persistPdf(upload, save) {
  const id = randomUUID();
  await writeManagedPdf(id, upload.buffer);
  try {
    const result = await save({ id, name: upload.name, sizeBytes: upload.sizeBytes });
    if (!result.changed) await cleanEvidenceFile({ id });
    return result;
  } catch (error) {
    // A known validation failure means the metadata write did not commit.
    // Keep the file when an infrastructure failure leaves the commit outcome uncertain.
    if (error instanceof DocumentError) await cleanEvidenceFile({ id });
    throw error;
  }
}

async function handleDocuments(request, response, pathname, params, user) {
  const schoolUser = !isFoundationUser(user);

  if (request.method === "GET" && pathname === "/fni/document-catalog") {
    if (!ensureFoundationAccess(request, response, user)) return true;
    const filters = parseCatalogQuery(params);
    sendJson(request, response, 200, filterDocumentCatalog(await storage.listDocumentCatalog(filters.schoolId), filters));
    return true;
  }
  if (request.method === "POST" && ["/fni/document-catalog/delete-preview", "/fni/document-catalog/delete-selected"].includes(pathname)) {
    if (!ensureFoundationAccess(request, response, user)) return true;
    const body = await readJsonBody(request);
    const selected = parseDocumentSelection(body?.documents);
    if (pathname.endsWith("delete-preview")) {
      sendJson(request, response, 200, await storage.previewCatalogDeletion(selected));
    } else {
      const preview = await storage.previewCatalogDeletion(selected);
      assertCatalogDeletionPlan(preview, body.token);
      const batchId = await auditDeletionRequest(user, preview.documents.map(document => ({ documentId: document.id, fileName: document.name,
        schoolId: document.schoolId, cycleId: document.kind === "evidence" ? document.uses[0]?.cycleId : null,
        indicatorId: document.kind === "evidence" ? document.uses[0]?.indicatorId : null })));
      const plan = await storage.deleteCatalogDocuments(selected, body.token, user.name);
      for (const document of plan.documents) await recordAuditEventSafe("CHANGE", user, {
        action: document.kind === "permanent" ? "PERMANENT_DOCUMENT_DELETED" : "DOCUMENT_DELETED",
        schoolId: document.schoolId, documentId: document.id, fileName: document.name ?? document.fileName, batchId, operationId: batchId,
        cycleId: document.kind === "evidence" ? document.uses[0]?.cycleId : null,
        indicatorId: document.kind === "evidence" ? document.uses[0]?.indicatorId : null,
        removedUses: document.kind === "permanent" ? document.uses.filter((use) => !use.closed) : [],
        preservedUses: document.kind === "permanent" ? document.uses.filter((use) => use.closed) : [],
      });
      sendJson(request, response, 200, { deleted: plan.documents.map(({ id, kind }) => ({ id, kind })),
        removedUses: plan.removedUses, preservedUses: plan.preservedUses });
    }
    return true;
  }

  if (request.method === "PUT" && pathname === "/fni/documents/requirement") {
    const { ref, indicatorId } = getEvidenceScope(params);
    if (!ensureSchoolAccess(request, response, user, ref.schoolId)) return true;
    const input = parseDocumentRequirement(await readJsonBody(request));
    const result = await storage.setDocumentRequirement(ref, indicatorId, schoolUser, input, user.name);
    await recordAuditEventSafe("CHANGE", user, { action: "DOCUMENT_REQUIREMENT_CHANGED", ...ref, indicatorId, previous: result.previous, documentRequirement: result.documentRequirement });
    sendJson(request, response, 200, { documentRequirement: result.documentRequirement });
    return true;
  }

  if (request.method === "GET" && pathname === "/fni/documents/trash") {
    const schoolId = params.get("schoolId")?.trim();
    if (!schoolId) throw new DocumentError(400, "Indica el colegio.");
    if (!ensureSchoolAccess(request, response, user, schoolId)) return true;
    sendJson(request, response, 200, { retentionDays: documentTrashDays, items: await storage.listDocumentTrash(schoolId, isFoundationUser(user), schoolUser) });
    return true;
  }
  if (request.method === "POST" && pathname === "/fni/documents/restore") {
    const body = await readJsonBody(request);
    if (!["evidence", "permanent"].includes(body?.kind) || typeof body?.id !== "string" || body.id.length > 300 || typeof body?.deletedAt !== "string") throw new DocumentError(400, "Selecciona un documento de la papelera.");
    const row = await storage.getTrashDocument(body.id, body.kind);
    if (!row) throw new DocumentError(404, "Documento no encontrado.");
    if (!ensureSchoolAccess(request, response, user, row.schoolId)) return true;
    if (body.kind === "permanent" && !ensureFoundationAccess(request, response, user)) return true;
    await storage.restoreDocument(row, body.kind, schoolUser, body.deletedAt, async (document) => {
      const buffer = body.kind === "permanent" ? await readManagedPdf(document.id) : await readEvidencePdf(document, row);
      if (!buffer) throw new DocumentError(409, "No se encontró el archivo original. Contacta a la administración para revisar el respaldo.");
    });
    await recordAuditEventSafe("CHANGE", user, { action: "DOCUMENT_RESTORED", kind: body.kind, documentId: row.id, fileName: row.name, schoolId: row.schoolId, cycleId: row.cycleId ?? null, indicatorId: row.indicatorId ?? null });
    sendJson(request, response, 200, { restoredId: row.id, kind: body.kind });
    return true;
  }
  if (request.method === "POST" && pathname === "/fni/documents/batch-download") {
    const selected = parseDocumentSelection((await readJsonBody(request))?.documents);
    const documents = [];
    for (const item of selected) {
      const row = item.kind === "permanent" ? await storage.getPermanentDocument(item.id) : await findEvidence(item.id);
      if (!row || (item.kind === "permanent" && row.deletedAt)) {
        await recordDocumentAudit(user, { action: "DOCUMENT_NOT_AVAILABLE", documentId: item.id, result: "NOT_FOUND" });
        throw new DocumentError(404, "Uno de los documentos seleccionados ya no está disponible. Actualiza la lista.");
      }
      if (!await documentAccessAllowed(request, response, user, item.kind === "permanent" ? row.schoolId : row.workspace.schoolId, item.id)) return true;
      documents.push({ kind: item.kind, row });
    }
    assertArchiveSize(documents.reduce((total, { row }) => total + (Number(row.sizeBytes) || 0), 0));
    const files = [];
    let bytes = 0;
    for (const { kind, row } of documents) {
      const buffer = kind === "permanent" ? await readManagedPdf(row.id) : await readEvidencePdf(row, row.workspace);
      if (!buffer) {
        await recordDocumentAudit(user, { action: "DOCUMENT_NOT_AVAILABLE", ...auditDocument(row, kind), result: "NOT_FOUND" });
        throw new DocumentError(404, "Uno de los archivos seleccionados no está disponible. Actualiza la lista.");
      }
      bytes += buffer.length;
      assertArchiveSize(bytes);
      files.push({ name: row.name, buffer });
    }
    if (!await traceDocumentTransfer(request, response, user, documents.map(({ row, kind }) => auditDocument(row, kind)), true)) return true;
    if (files.length === 1) {
      sendPdf(request, response, { buffer: files[0].buffer, meta: { name: files[0].name, type: "application/pdf" } }, true);
    } else {
      const archive = createDocumentArchive(files);
      response.writeHead(200, {
        "Content-Type": "application/zip", "Content-Length": String(archive.length),
        "Content-Disposition": contentDisposition("Documentos.zip", true), "Cache-Control": "no-store",
        ...buildCorsHeaders(request),
      });
      response.end(archive);
    }
    return true;
  }

  if (request.method === "POST" && pathname === "/fni/documents/batch-delete") {
    const ref = parseWorkspaceRef(params);
    if (!ref) throw new DocumentError(400, "Indica el colegio y el ciclo.");
    if (!ensureSchoolAccess(request, response, user, ref.schoolId)) return true;
    const ids = parseEvidenceSelection((await readJsonBody(request))?.documentIds);
    const documents = await Promise.all(ids.map(findEvidence));
    if (documents.some(row => !row || row.workspace.schoolId !== ref.schoolId || row.workspace.cycleId !== ref.cycleId)) throw new DocumentError(409, "La selección cambió. Actualiza la lista y vuelve a intentarlo.");
    const batchId = await auditDeletionRequest(user, documents.map(row => auditDocument(row)));
    const result = await storage.removeEvidenceBatch(ref, schoolUser, ids, user.name);
    for (const row of result.removed) {
      await cleanEvidenceFile(row, ref);
      await recordAuditEventSafe("CHANGE", user, {
        action: row.permanentDocumentId ? "PERMANENT_DOCUMENT_UNLINKED" : "DOCUMENT_DELETED",
        ...ref, indicatorId: row.indicatorId, documentId: row.id, fileName: row.name, batchId, operationId: batchId,
      });
    }
    sendJson(request, response, 200, {
      removedCount: result.removed.filter((row) => !row.permanentDocumentId).length,
      unlinkedCount: result.removed.filter((row) => row.permanentDocumentId).length,
      indicators: result.indicators,
    });
    return true;
  }

  if (request.method === "POST" && ["/fni/permanent-documents/delete-preview", "/fni/permanent-documents/delete-selected"].includes(pathname)) {
    const schoolId = params.get("schoolId")?.trim();
    if (!schoolId) throw new DocumentError(400, "Indica el colegio.");
    if (!ensureSchoolAccess(request, response, user, schoolId) || !ensureFoundationAccess(request, response, user)) return true;
    const body = await readJsonBody(request);
    const ids = parseDocumentSelection(Array.isArray(body?.documentIds) ? body.documentIds.map((id) => ({ id, kind: "permanent" })) : null).map((item) => item.id);
    if (pathname.endsWith("delete-preview")) {
      sendJson(request, response, 200, await storage.previewPermanentDeletion(schoolId, ids));
    } else {
      const preview = await storage.previewPermanentDeletion(schoolId, ids);
      assertPermanentDeletionPlan(preview, body.token);
      const batchId = await auditDeletionRequest(user, preview.documents.map(item => ({ documentId: item.id, fileName: item.name, schoolId })));
      const plan = await storage.deletePermanentDocuments(schoolId, ids, body.token, user.name);
      for (const item of plan.documents) {
        await cleanRetiredPermanentFile(item.id);
        await recordAuditEventSafe("CHANGE", user, {
          action: "PERMANENT_DOCUMENT_DELETED", schoolId, documentId: item.id, fileName: item.name ?? item.fileName, batchId, operationId: batchId,
          removedUses: item.uses.filter((use) => !use.preserved), preservedUses: item.uses.filter((use) => use.preserved),
        });
      }
      sendJson(request, response, 200, { deletedIds: plan.documents.map((item) => item.id), removedUses: plan.removedUses, preservedUses: plan.preservedUses });
    }
    return true;
  }

  if (pathname === "/fni/permanent-documents" && ["GET", "POST"].includes(request.method)) {
    const schoolId = params.get("schoolId")?.trim();
    if (!schoolId) throw new DocumentError(400, "Indica el colegio.");
    if (!ensureSchoolAccess(request, response, user, schoolId)) return true;

    if (request.method === "GET") {
      sendJson(request, response, 200, await storage.listPermanentDocuments(schoolId));
      return true;
    }
    if (!ensureFoundationAccess(request, response, user)) return true;

    const upload = await readPdfUpload(request);
    const category = documentField(upload.form, "category");
    if (!permanentCategories.some((candidate) => candidate.id === category)) {
      throw new DocumentError(400, "Selecciona una categoría de documentos permanentes.");
    }
    const uploadKey = documentField(upload.form, "uploadKey", 80);
    const supersedesId = documentField(upload.form, "supersedesId");
    const result = await persistPdf(upload, (file) => storage.savePermanentDocument({
      ...file, schoolId, category, uploadKey, supersedesId,
    }));
    if (result.changed) {
      await recordAuditEventSafe("CHANGE", user, {
        action: supersedesId ? "PERMANENT_DOCUMENT_SUPERSEDED" : "PERMANENT_DOCUMENT_UPLOADED",
        schoolId, documentId: result.document.id, fileName: result.document.name, sizeBytes: result.document.size, supersedesId,
      });
    }
    sendJson(request, response, 200, result.document);
    return true;
  }

  const permanentMatch = pathname.match(/^\/fni\/permanent-documents\/([^/]+)\/download$/);
  if (request.method === "GET" && permanentMatch) {
    const document = await storage.getPermanentDocument(decodeURIComponent(permanentMatch[1]));
    if (!document || document.deletedAt) {
      await recordDocumentAudit(user, { action: "DOCUMENT_NOT_AVAILABLE", documentId: decodeURIComponent(permanentMatch[1]), result: "NOT_FOUND" });
      throw new DocumentError(404, "Documento no encontrado.");
    }
    if (!await documentAccessAllowed(request, response, user, document.schoolId, document.id)) return true;
    const buffer = await readManagedPdf(document.id);
    if (!buffer) {
      await recordDocumentAudit(user, { action: "DOCUMENT_NOT_AVAILABLE", ...auditDocument(document, "permanent"), result: "NOT_FOUND" });
      throw new DocumentError(404, "Archivo no encontrado.");
    }
    if (!await traceDocumentTransfer(request, response, user, [auditDocument(document, "permanent")], params.get("download") === "true")) return true;
    sendPdf(request, response, { buffer, meta: { name: document.name, type: "application/pdf" } }, params.get("download") === "true");
    return true;
  }

  if (request.method === "POST" && pathname === "/fni/documents/upload") {
    const { ref, indicatorId } = getEvidenceScope(params);
    if (!ensureSchoolAccess(request, response, user, ref.schoolId)) return true;
    if (!(await ensureCycleEditable(request, response, ref.cycleId))) return true;

    const upload = await readPdfUpload(request);
    const uploadKey = documentField(upload.form, "uploadKey", 80);
    let replaceId = documentField(upload.form, "replaceDocumentId");
    if (replaceId) {
      const target = await findEvidence(replaceId);
      if (target?.workspace.schoolId === ref.schoolId && target.workspace.cycleId === ref.cycleId &&
          target.indicatorId === indicatorId) replaceId = target.id;
    }
    const result = await persistPdf(upload, (file) => storage.saveEvidence(
      ref, indicatorId, schoolUser, { ...file, uploadKey, replaceId, deletedByName: user.name }
    ));
    if (result.changed) {
      await cleanEvidenceFile(result.removed, ref);
      await recordAuditEventSafe("CHANGE", user, {
        action: result.removed ? "DOCUMENT_REPLACED" : "DOCUMENT_UPLOADED",
        ...ref, indicatorId, documentId: result.document.id, fileName: result.document.name, sizeBytes: result.document.size,
      });
    }
    sendJson(request, response, 200, { ...result.document, files: result.files });
    return true;
  }

  if (request.method === "POST" && pathname === "/fni/documents/link-permanent") {
    const { ref, indicatorId } = getEvidenceScope(params);
    if (!ensureSchoolAccess(request, response, user, ref.schoolId)) return true;
    const body = await readJsonBody(request);
    const documentId = typeof body?.documentId === "string" ? body.documentId.trim() : "";
    if (!documentId) throw new DocumentError(400, "Selecciona un documento permanente.");
    const result = await storage.linkPermanentEvidence(ref, indicatorId, schoolUser, {
      id: randomUUID(), documentId,
    });
    if (result.changed) {
      await recordAuditEventSafe("CHANGE", user, {
        action: "PERMANENT_DOCUMENT_LINKED",
        ...ref, indicatorId, documentId: result.document.id, fileName: result.document.name, permanentDocumentId: documentId,
      });
    }
    sendJson(request, response, 200, { files: result.files });
    return true;
  }

  const evidenceMatch = pathname.match(/^\/fni\/documents\/([^/]+)(\/download)?$/);
  const downloading = request.method === "GET" && evidenceMatch?.[2];
  const deleting = request.method === "DELETE" && evidenceMatch && !evidenceMatch[2];
  if (!downloading && !deleting) return false;

  const evidence = await findEvidence(decodeURIComponent(evidenceMatch[1]));
  if (!evidence) {
    if (downloading) await recordDocumentAudit(user, { action: "DOCUMENT_NOT_AVAILABLE", documentId: decodeURIComponent(evidenceMatch[1]), result: "NOT_FOUND" });
    throw new DocumentError(404, "Documento no encontrado.");
  }
  const { workspace: ref, indicatorId } = evidence;
  if (!await documentAccessAllowed(request, response, user, ref.schoolId, evidence.id)) return true;
  if (downloading) {
    const buffer = await readEvidencePdf(evidence, ref);
    if (!buffer) {
      await recordDocumentAudit(user, { action: "DOCUMENT_NOT_AVAILABLE", ...auditDocument(evidence), result: "NOT_FOUND" });
      throw new DocumentError(404, "Archivo no encontrado.");
    }
    if (!await traceDocumentTransfer(request, response, user, [auditDocument(evidence)], params.get("download") === "true")) return true;
    sendPdf(request, response, { buffer, meta: { name: evidence.name, type: "application/pdf" } }, params.get("download") === "true");
    return true;
  }

  const operationId = await auditDeletionRequest(user, [auditDocument(evidence)]);
  const result = await storage.removeEvidence(ref, indicatorId, schoolUser, evidence.id, user.name);
  if (result.changed) {
    await cleanEvidenceFile(result.removed, ref);
    await recordAuditEventSafe("CHANGE", user, {
      action: evidence.permanentDocumentId ? "PERMANENT_DOCUMENT_UNLINKED" : "DOCUMENT_DELETED",
      ...ref, indicatorId, documentId: evidence.id, fileName: evidence.name, operationId,
    });
  }
  if (params.get("includeFiles") === "true") {
    sendJson(request, response, 200, { files: result.files });
  } else {
    sendNoContent(request, response);
  }
  return true;
}

async function handleRequest(request, response) {
  const url = new URL(request.url ?? "/", "http://localhost");
  const pathname = getPathname(request);
  const isApiRequest = url.pathname.startsWith("/api");

  // CORS y health checks van antes que cualquier validacion de sesion.
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      ...buildCorsHeaders(request),
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": `Content-Type, ${profilePreviewRules.roleHeader}, ${profilePreviewRules.schoolHeader}, ${profilePreviewRules.editHeader}`,
      "Access-Control-Allow-Credentials": "true",
    });
    response.end();
    return;
  }

  // Endpoints operativos: permiten verificar que el proceso y el storage estan vivos.
  if (request.method === "GET" && pathname === "/health") {
    sendJson(request, response, 200, {
      ok: true,
      service: "fni-api-local",
      port: PORT,
      storage: {
        mode: storage.mode,
        description: storage.description,
      },
    });
    return;
  }

  // Readiness publica: confirma que el proceso y dependencias basicas estan disponibles.
  if (request.method === "GET" && pathname === "/ready") {
    try {
      const payload = await buildReadinessPayload();
      sendJson(request, response, 200, payload);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "No se pudo verificar el estado operativo.";
      logger.error("readiness check failed", { error });
      sendJson(request, response, 503, {
        ok: false,
        service: "fni-api-local",
        port: PORT,
        storage: {
          mode: storage.mode,
          description: storage.description,
        },
        error: message,
      });
    }
    return;
  }

  // El control de vistas siempre usa la identidad real, incluso dentro de otra vista.
  if (isApiRequest && pathname === profilePreviewRules.controlPath) {
    const actual = await requireSession(request, response);
    if (!actual || !ensurePlatformAccess(request, response, actual.user)) return;
    if (request.method === "GET") {
      const schools = await listManagementSchools(actual.user);
      sendJson(request, response, 200, {
        roles: profilePreviewRules.roles,
        demoEditingAvailable: isDemoProfileEditingAvailable(actual.user),
        schools: schools.map(({ id, code, name }) => ({ id, code, name })),
      });
      return;
    }
    if (request.method === "POST") {
      const body = await readJsonBody(request);
      const schools = body.role === "COLEGIO" ? await listManagementSchools(actual.user) : [];
      const { role, schoolId, schoolLabel, allowChanges } = createProfilePreview(actual.user, body, schools);
      await recordAuditEventSafe("ROLE_SWITCH", actual.user, { action: "PROFILE_PREVIEW_STARTED", role, schoolId, allowChanges });
      sendJson(request, response, 200, { role, schoolId, schoolLabel, allowChanges });
      return;
    }
    if (request.method === "DELETE") {
      await recordAuditEventSafe("ROLE_SWITCH", actual.user, { action: "PROFILE_PREVIEW_ENDED" });
      sendNoContent(request, response);
      return;
    }
    sendError(request, response, 405, "Método no permitido.");
    return;
  }

  let profilePreview = null;
  if (isApiRequest || pathname.startsWith("/auth/") || pathname === "/me") {
    const selection = parseProfilePreviewRequest(request.headers, url.searchParams);
    if (selection) {
      const actual = await requireSessionWithoutTouch(request, response);
      if (!actual) return;
      const schools = isPlatformAdmin(actual.user) && selection.role === "COLEGIO" ? await listManagementSchools(actual.user) : [];
      profilePreview = createProfilePreview(actual.user, selection, schools);
      if (!isProfilePreviewRequestAllowed(request.method, pathname, profilePreview)) {
        sendError(request, response, 403, profilePreviewRules.readOnlyMessage);
        return;
      }
    }
  }

  // Auth siempre conserva la identidad real y nunca persiste el perfil de consulta.
  if (request.method === "POST" && pathname === "/auth/login") {
    const body = await readJsonBody(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      sendError(request, response, 400, "Debes enviar email y password.");
      return;
    }

    const login = await loginWithCredentials(email, password, request);
    if (!login) {
      sendError(request, response, 401, "Credenciales invalidas.");
      return;
    }

    sendJson(request, response, 200, login.user, {
      "Set-Cookie": buildSetSessionCookie(login.sessionToken),
    });
    return;
  }

  if (request.method === "GET" && (pathname === "/auth/me" || pathname === "/me")) {
    const session = await requireSession(request, response);
    if (!session) return;

    sendJson(request, response, 200, session.user);
    return;
  }

  if (request.method === "POST" && pathname === "/auth/logout") {
    const session = await getActualSession(request);
    if (session) {
      await logoutSession(session.sessionToken);
    }

    sendNoContent(request, response, 204, {
      "Set-Cookie": buildClearSessionCookie(),
    });
    return;
  }

  if (request.method === "POST" && pathname === "/auth/heartbeat") {
    const session = await requireSessionWithoutTouch(request, response);
    if (!session) return;

    await recordHeartbeat(session.sessionToken);
    sendNoContent(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/auth/change-password") {
    const session = await requireSession(request, response);
    if (!session) return;

    const body = await readJsonBody(request);
    if (typeof body.currentPassword !== "string" || typeof body.newPassword !== "string") {
      sendError(request, response, 400, "Debes enviar las contraseñas como texto.");
      return;
    }
    const currentPassword = body.currentPassword;
    const newPassword = body.newPassword;

    if (!currentPassword || !newPassword) {
      sendError(request, response, 400, "Debes enviar currentPassword y newPassword.");
      return;
    }

    await changePassword(session.sessionToken, currentPassword, newPassword);
    sendNoContent(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/auth/password-recovery") {
    const body = await readJsonBody(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    const message = String(body.message ?? "").trim().slice(0, 500);

    if (!email) {
      sendError(request, response, 400, "Debes enviar un correo institucional.");
      return;
    }

    try {
      await recordAuditEvent(
        "CHANGE",
        {
          name: email,
          email,
          roles: [],
        },
        {
          action: "PASSWORD_RECOVERY_REQUESTED",
          requesterEmail: email,
          message: message || null,
          status: "PENDING",
          source: "login",
          userAgent: request.headers["user-agent"] ?? null,
          ipAddress: request.socket.remoteAddress ?? null,
        }
      );
    } catch (error) {
      logger.error("password recovery request failed", { error, email });
      sendError(
        request,
        response,
        500,
        "No se pudo registrar la solicitud de recuperaci\u00f3n. Intenta nuevamente o contacta a administraci\u00f3n.",
      );
      return;
    }

    sendJson(request, response, 200, {
      ok: true,
      status: "PENDING",
      requesterEmail: email,
    });
    return;
  }

  // Fuera de /api, la API tambien puede servir el frontend compilado cuando esta activado.
  if (!isApiRequest) {
    const served = await tryServeStaticApp(request, response, url.pathname);
    if (served) {
      return;
    }

    sendError(request, response, 404, `Ruta no encontrada: ${pathname}`);
    return;
  }

  // Desde aqui en adelante, todo requiere sesion valida.
  const actualSession = await requireSession(request, response);
  if (!actualSession) return;
  const session = profilePreview ? { ...actualSession, user: profilePreview.user } : actualSession;

  // Workspace FNI: lectura/escritura del formulario, revisiones y envio por colegio/ciclo.
  if (request.method === "GET" && pathname === "/fni/workspace") {
    const ref = parseWorkspaceRef(url.searchParams);
    if (!ref) {
      sendError(request, response, 400, "Debes enviar schoolId y cycleId.");
      return;
    }

    if (!ensureSchoolAccess(request, response, session.user, ref.schoolId)) {
      return;
    }

    const workspace = await storage.getWorkspace(ref);
    sendJson(request, response, 200, workspace);
    return;
  }

  if (request.method === "PUT" && pathname === "/fni/workspace/responses") {
    const ref = parseWorkspaceRef(url.searchParams);
    if (!ref) {
      sendError(request, response, 400, "Debes enviar schoolId y cycleId.");
      return;
    }

    if (!ensureSchoolAccess(request, response, session.user, ref.schoolId)) {
      return;
    }

    if (!(await ensureCycleEditable(request, response, ref.cycleId))) {
      return;
    }

    const body = await readJsonBody(request);
    if (!isRecord(body.responses)) {
      sendError(request, response, 400, "Debes enviar un objeto responses.");
      return;
    }

    await storage.saveResponses(ref, body.responses);
    await recordAuditEventSafe("CHANGE", session.user, {
      action: "RESPONSES_SAVED",
      schoolId: ref.schoolId,
      cycleId: ref.cycleId,
      indicatorCount: Object.keys(body.responses).length,
    });
    sendNoContent(request, response);
    return;
  }

  if (request.method === "PUT" && pathname === "/fni/workspace/reviews") {
    const ref = parseWorkspaceRef(url.searchParams);
    if (!ref) {
      sendError(request, response, 400, "Debes enviar schoolId y cycleId.");
      return;
    }

    if (!ensureSchoolAccess(request, response, session.user, ref.schoolId)) {
      return;
    }

    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    if (!(await ensureCycleEditable(request, response, ref.cycleId))) {
      return;
    }

    const body = await readJsonBody(request);
    if (!isRecord(body.reviews)) {
      sendError(request, response, 400, "Debes enviar un objeto reviews.");
      return;
    }

    await storage.saveReviews(ref, body.reviews);
    await recordAuditEventSafe("CHANGE", session.user, {
      action: "REVIEWS_SAVED",
      schoolId: ref.schoolId,
      cycleId: ref.cycleId,
      indicatorCount: Object.keys(body.reviews).length,
    });
    sendNoContent(request, response);
    return;
  }

  if (request.method === "PUT" && pathname === "/fni/workspace/submission") {
    const ref = parseWorkspaceRef(url.searchParams);
    if (!ref) {
      sendError(request, response, 400, "Debes enviar schoolId y cycleId.");
      return;
    }

    if (!ensureSchoolAccess(request, response, session.user, ref.schoolId)) {
      return;
    }

    if (!(await ensureCycleEditable(request, response, ref.cycleId))) {
      return;
    }

    const body = await readJsonBody(request);
    if (!isRecord(body.submission)) {
      sendError(request, response, 400, "Debes enviar un objeto submission.");
      return;
    }

    await storage.saveSubmission(ref, body.submission);
    await recordAuditEventSafe("CHANGE", session.user, {
      action: "SUBMISSION_SAVED",
      schoolId: ref.schoolId,
      cycleId: ref.cycleId,
      submissionStatus:
        typeof body.submission.status === "string" ? body.submission.status : null,
    });
    sendNoContent(request, response);
    return;
  }

  try {
    if (await handleDocuments(request, response, pathname, url.searchParams, session.user)) return;
  } catch (error) {
    if (!(error instanceof DocumentError)) throw error;
    sendError(request, response, error.status, error.message);
    return;
  }

  if (request.method === "GET" && pathname === "/foundation/schools") {
    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    const cycleId = url.searchParams.get("cycleId");
    if (!cycleId) {
      sendError(request, response, 400, "Debes enviar cycleId.");
      return;
    }

    const rows = await storage.listFoundationSchools(cycleId);
    sendJson(request, response, 200, rows);
    return;
  }

  if (request.method === "GET" && pathname === "/management/dashboard") {
    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    const cycleId = url.searchParams.get("cycleId");
    if (!cycleId) {
      sendError(request, response, 400, "Debes enviar cycleId.");
      return;
    }

    const payload = await storage.getManagementDashboard(cycleId);
    sendJson(request, response, 200, payload);
    return;
  }

  if (request.method === "GET" && pathname === "/schools") {
    const rows = await listManagementSchools(session.user);
    sendJson(request, response, 200, rows);
    return;
  }

  if (request.method === "GET" && pathname === "/cycles") {
    const rows = await listManagementCycles();
    sendJson(request, response, 200, rows);
    return;
  }

  // Gestion de ciclos: crear, editar, cerrar y reabrir con reglas de acceso distintas.
  if (request.method === "POST" && pathname === "/management/cycles") {
    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    const body = await readJsonBody(request);
    const payload = normalizeCycleCreatePayload(body);
    const cycle = await storage.createCycle(payload);

    await recordAuditEventSafe("CHANGE", session.user, {
      action: "CYCLE_CREATED",
      cycleId: cycle.id,
      cycleName: cycle.name,
      startsAt: cycle.startsAt ?? null,
      endsAt: cycle.endsAt ?? null,
    });

    sendJson(request, response, 201, cycle);
    return;
  }

  if (request.method === "PUT" && pathname.startsWith("/management/cycles/")) {
    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    const match = pathname.match(/^\/management\/cycles\/([^/]+)$/);
    const cycleId = match?.[1] ? decodeURIComponent(match[1]) : null;

    if (!cycleId) {
      sendError(request, response, 404, "Ciclo no encontrado.");
      return;
    }

    if (!(await ensureCycleEditable(request, response, cycleId))) {
      return;
    }

    const body = await readJsonBody(request);
    const payload = normalizeCycleUpdatePayload(body);
    const cycle = await storage.updateCycle(cycleId, payload);

    await recordAuditEventSafe("CHANGE", session.user, {
      action: "CYCLE_UPDATED",
      cycleId: cycle.id,
      cycleName: cycle.name,
      startsAt: cycle.startsAt ?? null,
      endsAt: cycle.endsAt ?? null,
    });

    sendJson(request, response, 200, cycle);
    return;
  }

  if (request.method === "POST" && pathname.startsWith("/management/cycles/")) {
    const reopenMatch = pathname.match(/^\/management\/cycles\/([^/]+)\/reopen$/);
    const reopenCycleId = reopenMatch?.[1] ? decodeURIComponent(reopenMatch[1]) : null;

    if (reopenCycleId) {
      if (!ensurePlatformAccess(request, response, session.user)) {
        return;
      }

      const body = await readJsonBody(request);
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (!reason) {
        sendError(request, response, 400, "Indica el motivo para reabrir este ciclo.");
        return;
      }
      const cycle = await storage.reopenCycle(reopenCycleId);
      await recordAuditEventSafe("CHANGE", session.user, {
        action: "CYCLE_REOPENED",
        reason,
        cycleId: cycle.id,
        cycleName: cycle.name,
      });
      sendJson(request, response, 200, cycle);
      return;
    }

    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    const closeMatch = pathname.match(/^\/management\/cycles\/([^/]+)\/close$/);
    const closeCycleId = closeMatch?.[1] ? decodeURIComponent(closeMatch[1]) : null;

    if (!closeCycleId) {
      sendError(request, response, 404, "Ciclo no encontrado.");
      return;
    }

    const cycle = await storage.closeCycle(closeCycleId);
    await recordAuditEventSafe("CHANGE", session.user, {
      action: "CYCLE_CLOSED",
      cycleId: closeCycleId,
      cycleName: cycle.name,
      closedAt: cycle.closedAt ?? null,
    });
    sendJson(request, response, 200, cycle);
    return;
  }

  // Centro de control administrativo: usuarios, sesiones y auditoria.
  if (request.method === "GET" && pathname === "/admin/users") {
    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    const rows = await listManagementUsers(session.user);
    sendJson(request, response, 200, rows);
    return;
  }

  if (request.method === "POST" && pathname === "/admin/users") {
    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    const body = await readJsonBody(request);
    const user = await createManagementUser(body, session.user);
    sendJson(request, response, 201, user);
    return;
  }

  if (request.method === "PUT" && pathname.startsWith("/admin/users/")) {
    const match = pathname.match(/^\/admin\/users\/([^/]+)$/);
    const userId = match?.[1] ? decodeURIComponent(match[1]) : null;

    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    if (!userId) {
      sendError(request, response, 404, "Usuario no encontrado.");
      return;
    }

    const body = await readJsonBody(request);
    const user = await updateManagementUser(userId, body, session.user);
    sendJson(request, response, 200, user);
    return;
  }

  if (request.method === "POST" && pathname.startsWith("/admin/users/")) {
    const match = pathname.match(/^\/admin\/users\/([^/]+)\/reset-password$/);
    const userId = match?.[1] ? decodeURIComponent(match[1]) : null;

    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    if (!userId) {
      sendError(request, response, 404, "Usuario no encontrado.");
      return;
    }

    const body = await readJsonBody(request);
    await resetManagementUserPassword(userId, body.password, session.user);
    sendNoContent(request, response);
    return;
  }

  if (request.method === "GET" && pathname === "/admin/sessions") {
    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    const rows = await listManagementSessions(session.user);
    sendJson(request, response, 200, rows);
    return;
  }

  if (request.method === "GET" && pathname === "/admin/activity") {
    if (!isAdmin(session.user)) { sendError(request, response, 403, "Este recurso requiere perfil Admin."); return; }
    let filters;
    try { filters = parseActivityQuery(url.searchParams); }
    catch (error) { sendError(request, response, 400, error.message); return; }
    if (filters.view === "all" && !isPlatformAdmin(session.user)) { sendError(request, response, 403, "La auditoría completa requiere un administrador de plataforma."); return; }
    const payload = await queryActivity(filters, session.user);
    await recordAuditEventSafe("CHANGE", session.user, { action: "AUDIT_HISTORY_VIEWED", view: filters.view, from: filters.fromDay, to: filters.toDay, schoolId: filters.schoolId || null, cycleId: filters.cycleId || null, filterAction: filters.action || null, searchApplied: Boolean(filters.q), page: payload.page });
    const health = getAuditHealth();
    if (!isPlatformAdmin(session.user)) delete health.protectedEntries;
    sendJson(request, response, 200, { ...payload, health, demonstration: process.env.FNI_DEMO_MODE === "true" });
    return;
  }

  if (request.method === "GET" && pathname === "/admin/access-requests") {
    if (!isAdmin(session.user)) { sendError(request, response, 403, "Este recurso requiere perfil Admin."); return; }
    const users = await listManagementUsers(session.user);
    sendJson(request, response, 200, await recoveryRequests(session.user, users.map(user => user.email)));
    return;
  }

  if (request.method === "GET" && pathname === "/admin/audit") {
    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    const rows = await listManagementAudit(session.user);
    sendJson(request, response, 200, rows);
    return;
  }

  if (request.method === "POST" && pathname === "/admin/audit/password-recovery/resolve") {
    if (!isAdmin(session.user)) {
      sendError(request, response, 403, "Este recurso requiere perfil Admin.");
      return;
    }

    const body = await readJsonBody(request);
    const requesterEmail = String(body.requesterEmail ?? "").trim().toLowerCase();

    if (!requesterEmail) {
      sendError(request, response, 400, "Debes enviar requesterEmail.");
      return;
    }

    if (!isPlatformAdmin(session.user) && !(await listManagementUsers(session.user)).some(user => user.email === requesterEmail)) {
      sendError(request, response, 403, "Solo puedes atender solicitudes de las cuentas de colegio que administras.");
      return;
    }

    try {
      await recordDocumentAudit(session.user, {
        action: "PASSWORD_RECOVERY_RESOLVED",
        requesterEmail,
        status: "RESOLVED",
        source: "admin",
        userAgent: request.headers["user-agent"] ?? null,
        ipAddress: request.socket.remoteAddress ?? null,
      });
    } catch (error) {
      logger.error("password recovery resolution failed", { error, requesterEmail });
      sendError(
        request,
        response,
        500,
        "No se pudo registrar el cierre de la solicitud. Intenta nuevamente.",
      );
      return;
    }

    sendNoContent(request, response);
    return;
  }

  // Catalogo compartido: areas, indicadores y seed base para el entorno local.
  if (request.method === "GET" && pathname === "/areas") {
    const areas = await storage.listAreas();
    sendJson(request, response, 200, areas);
    return;
  }

  if (request.method === "GET" && pathname === "/indicators") {
    const rows = await storage.listIndicators({
      areaId: url.searchParams.get("areaId") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });

    sendJson(request, response, 200, rows);
    return;
  }

  if (request.method === "GET" && pathname.startsWith("/indicators/")) {
    const indicatorId = decodeURIComponent(pathname.slice("/indicators/".length));
    const indicator = await storage.getIndicator(indicatorId);

    if (!indicator) {
      sendError(request, response, 404, "No se encontro el indicador.");
      return;
    }

    sendJson(request, response, 200, indicator);
    return;
  }

  if (request.method === "PUT" && pathname.startsWith("/indicators/")) {
    if (!ensureAdminAccess(request, response, session.user)) {
      return;
    }

    const indicatorId = decodeURIComponent(pathname.slice("/indicators/".length));
    if (!indicatorId) {
      sendError(request, response, 404, "No se encontro el indicador.");
      return;
    }

    const body = await readJsonBody(request);
    const payload = normalizeCatalogIndicatorUpdatePayload(body);
    const indicator = await storage.updateIndicator(indicatorId, payload);

    await recordAuditEventSafe("CHANGE", session.user, {
      action: "INDICATOR_UPDATED",
      indicatorId: indicator.id,
      indicatorName: indicator.name,
      areaId: indicator.areaId,
      order: indicator.order,
      status: indicator.status,
    });

    sendJson(request, response, 200, indicator);
    return;
  }

  if (request.method === "POST" && pathname === "/catalog/seed") {
    if (!ensureFoundationAccess(request, response, session.user)) {
      return;
    }

    // Seed util para reposicionar el catalogo y workspaces en ambientes locales o de prueba.
    const payload = await storage.seedCatalog();
    sendJson(request, response, 200, payload);
    return;
  }

  sendError(request, response, 404, `Ruta no encontrada: ${pathname}`);
}

const logAllRequests = isRequestLoggingEnabled();

const server = createServer((request, response) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "same-origin");
  response.setHeader("X-Frame-Options", "SAMEORIGIN");
  response.setHeader("Content-Security-Policy", "frame-ancestors 'self'");

  const requestId = randomUUID();
  const startedAt = Date.now();
  const pathname = getPathname(request);

  response.setHeader("X-Request-Id", requestId);
  response.on("finish", () => {
    const statusCode = response.statusCode || 200;
    const logMeta = {
      requestId,
      method: request.method ?? "GET",
      path: pathname,
      statusCode,
      durationMs: Date.now() - startedAt,
    };

    if (statusCode >= 500) {
      logger.error("request failed", logMeta);
      return;
    }

    if (statusCode >= 400) {
      logger.warn("request completed with client error", logMeta);
      return;
    }

    if (logAllRequests) {
      logger.info("request completed", logMeta);
    }
  });

  handleRequest(request, response).catch((error) => {
    let statusCode = 500;
    let message = error instanceof Error ? error.message : "Error interno del servidor.";

    if (error instanceof PasswordPolicyError) {
      statusCode = 400;
    } else if (error instanceof ProfilePreviewError) {
      statusCode = error.status;
    } else if (error instanceof AuthorizationError) {
      statusCode = 403;
    } else if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      statusCode = 409;
      message = "Ya existe un registro con esos datos.";
    } else if (
      error instanceof Error &&
      KNOWN_CLIENT_ERROR_MESSAGES.some((candidate) => error.message.startsWith(candidate))
    ) {
      statusCode = 400;
    }

    logger.error("unhandled request error", {
      requestId,
      method: request.method ?? "GET",
      path: pathname,
      statusCode,
      error,
    });
    sendError(request, response, statusCode, message);
  });
});

let closing = false;
let trashCleanupRunning = null;
let trashCleanupTimer;

function runDocumentTrashCleanup() {
  if (trashCleanupRunning || closing) return trashCleanupRunning;
  trashCleanupRunning = storage.purgeExpiredTrash(async (row, kind, referenced) => {
    if (kind === "permanent") {
      if (!referenced) await deleteManagedPdf(row.id);
    } else await cleanEvidenceFile(row, row, true);
  }).then(async (purged) => {
    if (purged.length) logger.info("papelera vencida procesada", { documents: purged });
    for (const item of purged) await recordAuditEventSafe("CHANGE", null, { action: "DOCUMENT_RECOVERY_EXPIRED", ...item });
  }).catch((error) => logger.warn("no se pudo completar la limpieza de papelera; se reintentara", { error }))
    .finally(() => { trashCleanupRunning = null; });
  return trashCleanupRunning;
}

async function shutdown(signal) {
  if (closing) return;
  closing = true;
  clearInterval(trashCleanupTimer);

  logger.info("cerrando API", { signal });

  server.close(async () => {
    try {
      await trashCleanupRunning;
      await Promise.all([
        storage.close(),
        closeAuthStore(),
        closeManagementProvider(),
        closeAuditStore(),
        closeActivityReader(),
      ]);
      logger.info("API detenida");
    } catch (error) {
      logger.error("error cerrando recursos", { error });
    } finally {
      process.exit(0);
    }
  });
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

try {
  await Promise.all([
    storage.init(),
    initAuthStore(),
    initDocumentStore(),
    initManagementProvider(),
    initAuditStore(),
  ]);
} catch (error) {
  logger.error("no se pudo inicializar la API", { error });
  process.exit(1);
}

await runDocumentTrashCleanup();
trashCleanupTimer = setInterval(() => { void runDocumentTrashCleanup(); }, 5 * 60_000);
trashCleanupTimer.unref();

server.listen(PORT, HOST, () => {
  logger.info("API lista", {
    url: `http://localhost:${PORT}`,
    storageMode: storage.mode,
    storageDescription: storage.description,
  });
});
