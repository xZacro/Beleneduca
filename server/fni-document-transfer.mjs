import { randomUUID } from "node:crypto";

export function createDocumentTransferAudit(recordIntent, recordResult) {
  return async function trace(request, response, actor, documents, download) {
    const operationId = randomUUID();
    for (const document of documents) await recordIntent(actor, { ...document, action: download ? "DOCUMENT_DOWNLOAD_REQUESTED" : "DOCUMENT_VIEW_REQUESTED", operationId, fileCount: documents.length, result: "AUTHORIZED" });
    let settled = false;
    function settle(result) {
      if (settled) return;
      settled = true;
      void recordResult(actor, { action: "DOCUMENT_TRANSFER_RESULT", operationId, fileCount: documents.length, result });
    }
    response.once("finish", () => settle("DELIVERED"));
    response.once("close", () => settle(response.writableFinished ? "DELIVERED" : "INTERRUPTED"));
    if (request.aborted || response.destroyed) { settle("INTERRUPTED"); return false; }
    return true;
  };
}
