import { apiDelete, apiGet, apiPost, apiPut, apiRequest } from "../api";
import { withProfilePreviewUrl } from "../profilePreviewState";
import type { CatalogDeletionPlan, CatalogDeletionResult, DocumentCatalog, DocumentResource, SelectedDocumentRef, RemovedDocumentSelection, PermanentDeletionPlan, PermanentDeletionResult } from "./documentContracts";
import type { DocumentTrash, TrashedDocument } from "./documentContracts";
import batchRules from "./schema/documentBatchRules.json";
import { getDocumentRequirement, type DocumentRequirement, type PermanentDocument, type SchoolCycleRef, type UploadedPdf } from "./types";
import type { FniWorkspaceDto } from "./apiContracts";
import categories from "./schema/permanentDocumentCategories.json";

export const MAX_API_UPLOAD_BYTES = 10_000_000;
export const permanentDocumentCategories = categories;
export const documentBatchRules = batchRules;

export function pdfUploadValidation(file: File | null) {
  if (!file) return "";
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return "Elige un archivo PDF.";
  if (file.size === 0) return "El archivo está vacío. Elige otro PDF.";
  if (file.size > MAX_API_UPLOAD_BYTES) return "El PDF supera el límite de 10 MB. Elige un archivo más pequeño.";
  return "";
}

type EvidenceList = { files: UploadedPdf[] };

function documentQuery(ref: SchoolCycleRef, indicatorId: string) {
  const params = new URLSearchParams({
    schoolId: ref.schoolId,
    cycleId: ref.cycleId,
    indicatorId,
  });

  return `?${params.toString()}`;
}

export function getUploadedPdfHref(file?: UploadedPdf | null) {
  const href = file?.downloadUrl ?? file?.dataUrl ?? null;
  return href ? withProfilePreviewUrl(href) : null;
}

export function getUploadedPdfDownloadHref(file?: UploadedPdf | null) {
  const href = getUploadedPdfHref(file);
  if (!href || !/^\/api\/fni\/(?:permanent-documents|documents)\/[^/?#]+\/download(?:[?#]|$)/.test(href)) return href;
  const url = new URL(href, window.location.origin);
  url.searchParams.set("download", "true");
  return `${url.pathname}${url.search}${url.hash}`;
}

export function createUploadKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

export function saveDocumentRequirement(ref: SchoolCycleRef, indicatorId: string, current: DocumentRequirement, notApplicable: boolean, reason: string) {
  return apiPut<{ documentRequirement: DocumentRequirement }>(`/fni/documents/requirement${documentQuery(ref, indicatorId)}`, { notApplicable, reason, expectedUpdatedAt: current.updatedAt });
}

export async function loadDocumentRequirement(ref: SchoolCycleRef, indicatorId: string) {
  const workspace = await apiGet<FniWorkspaceDto>(`/fni/workspace?${new URLSearchParams(ref)}`);
  return getDocumentRequirement(workspace.responses[indicatorId]);
}

export function listDocumentTrash(schoolId: string) {
  return apiGet<DocumentTrash>(`/fni/documents/trash?schoolId=${encodeURIComponent(schoolId)}`);
}

export function restoreDocument(document: TrashedDocument) {
  return apiPost<{ restoredId: string; kind: DocumentResource }>("/fni/documents/restore", {
    id: document.id, kind: document.kind, deletedAt: document.deletedAt,
  });
}

function createUploadForm(file: File, uploadKey: string) {
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
    throw new Error("Solo se permiten archivos PDF.");
  }

  if (file.size > MAX_API_UPLOAD_BYTES) {
    throw new Error("El PDF supera el límite local de 10 MB.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("fileName", file.name);
  formData.append("uploadKey", uploadKey);
  return formData;
}

export async function uploadIndicatorDocument(
  ref: SchoolCycleRef,
  indicatorId: string,
  file: File,
  uploadKey: string,
  replaceDocumentId?: string
) {
  const formData = createUploadForm(file, uploadKey);
  if (replaceDocumentId) {
    formData.append("replaceDocumentId", replaceDocumentId);
  }

  return apiPost<UploadedPdf & EvidenceList, FormData>(`/fni/documents/upload${documentQuery(ref, indicatorId)}`, formData);
}

export async function deleteIndicatorDocument(documentId: string) {
  return apiDelete<EvidenceList>(`/fni/documents/${encodeURIComponent(documentId)}?includeFiles=true`);
}

export async function deleteIndicatorDocuments(ref: SchoolCycleRef, files: UploadedPdf[]) {
  const params = new URLSearchParams(ref);
  return apiPost<RemovedDocumentSelection>(`/fni/documents/batch-delete?${params}`, { documentIds: files.map((file) => file.id) });
}

export async function downloadSelectedDocuments(files: UploadedPdf[], kind: DocumentResource = "evidence") {
  return downloadDocumentReferences(files.map((file) => ({ file, reference: { id: file.id!, kind } })));
}

export async function downloadDocumentReferences(documents: { file: UploadedPdf; reference: SelectedDocumentRef }[]) {
  const files = documents.map((entry) => entry.file);
  if (!files.length || files.length > batchRules.maxFiles) throw new Error(`Selecciona entre 1 y ${batchRules.maxFiles} documentos.`);
  if (files.reduce((size, file) => size + file.size, 0) > batchRules.maxArchiveBytes) {
    throw new Error("La selección supera 100 MB. Descarga los documentos en grupos más pequeños.");
  }
  const blob = await apiRequest<Blob>("/fni/documents/batch-download", {
    method: "POST", responseType: "blob", body: { documents: documents.map((entry) => entry.reference) },
  });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = files.length === 1 ? files[0].name : "Documentos.zip";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

export function listDocumentCatalog(params: URLSearchParams) {
  return apiGet<DocumentCatalog>(`/fni/document-catalog?${params}`);
}

export function previewCatalogDeletion(documents: SelectedDocumentRef[]) {
  return apiPost<CatalogDeletionPlan>("/fni/document-catalog/delete-preview", { documents });
}

export function deleteCatalogDocuments(documents: SelectedDocumentRef[], token: string) {
  return apiPost<CatalogDeletionResult>("/fni/document-catalog/delete-selected", { documents, token });
}

export async function listPermanentDocuments(schoolId: string) {
  return apiGet<PermanentDocument[]>(`/fni/permanent-documents?schoolId=${encodeURIComponent(schoolId)}`);
}

export function previewPermanentDeletion(schoolId: string, ids: string[]) {
  return apiPost<PermanentDeletionPlan>(`/fni/permanent-documents/delete-preview?schoolId=${encodeURIComponent(schoolId)}`, { documentIds: ids });
}

export function deletePermanentDocuments(schoolId: string, plan: PermanentDeletionPlan) {
  return apiPost<PermanentDeletionResult>(`/fni/permanent-documents/delete-selected?schoolId=${encodeURIComponent(schoolId)}`, { documentIds: plan.documents.map((item) => item.id), token: plan.token });
}

export async function uploadPermanentDocument(
  schoolId: string,
  category: string,
  file: File,
  uploadKey: string,
  supersedesId?: string
) {
  const form = createUploadForm(file, uploadKey);
  form.append("category", category);
  if (supersedesId) form.append("supersedesId", supersedesId);
  return apiPost<PermanentDocument, FormData>(
    `/fni/permanent-documents?schoolId=${encodeURIComponent(schoolId)}`,
    form
  );
}

export async function linkPermanentDocument(ref: SchoolCycleRef, indicatorId: string, documentId: string) {
  return apiPost<EvidenceList>(`/fni/documents/link-permanent${documentQuery(ref, indicatorId)}`, { documentId });
}
