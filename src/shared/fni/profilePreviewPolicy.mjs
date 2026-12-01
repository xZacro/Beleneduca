import rules from "./schema/profilePreviewRules.json" with { type: "json" };

export function isProfilePreviewReadRequest(method, path) {
  const pathname = path.split("?")[0];
  return pathname === rules.controlPath || ["GET", "HEAD", "OPTIONS"].includes(method) || method === "POST" && rules.readPostPaths.includes(pathname);
}

export function isDemoProfileWriteRequest(method, path) {
  const pathname = path.split("?")[0];
  if (method === "PUT" && ["/fni/workspace/responses", "/fni/workspace/reviews", "/fni/workspace/submission", "/fni/documents/requirement"].includes(pathname)) return true;
  if (method === "POST" && ["/fni/documents/upload", "/fni/documents/link-permanent", "/fni/documents/batch-delete", "/fni/documents/restore", "/fni/document-catalog/delete-selected", "/fni/permanent-documents", "/fni/permanent-documents/delete-selected"].includes(pathname)) return true;
  return method === "DELETE" && /^\/fni\/documents\/[^/]+$/.test(pathname) || method === "PUT" && /^\/indicators\/[^/]+$/.test(pathname);
}
