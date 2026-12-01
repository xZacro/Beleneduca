import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const demoRoot = path.join(root, "demo-local");
export const dataDir = path.join(demoRoot, "datos");
export const baseUrl = "http://127.0.0.1:4318";
export const historyCycle = "2025-demo";
export const post = body => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export async function checkDemoServer() {
  const response = await fetch(baseUrl + "/api/ready", { signal: AbortSignal.timeout(2000) });
  const ready = await response.json();
  if (!response.ok || ready.service !== "fni-api-local" || ready.storage?.mode !== "json" || path.resolve(ready.storage?.readiness?.dataFile ?? "") !== path.join(dataDir, "db.json")) {
    throw new Error("El puerto 4318 no corresponde a esta demostración. No se modificó ese servicio.");
  }
  return ready;
}

export async function loginDemo(email = "ebravo@outlook.cl") {
  await checkDemoServer();
  const response = await fetch(baseUrl + "/api/auth/login", post({ email, password: "demo" }));
  if (!response.ok) throw new Error("No se pudo iniciar la cuenta de demostración.");
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("No se recibió la sesión de demostración.");
  async function request(relative, options = {}) {
    const target = new URL(relative, baseUrl);
    if (target.origin !== baseUrl || !target.pathname.startsWith("/api/")) throw new Error("La prueba solo puede usar la API local de demostración.");
    const headers = new Headers(options.headers); headers.set("Cookie", cookie);
    return fetch(target, { ...options, headers, signal: AbortSignal.timeout(15000) });
  }
  async function json(relative, options = {}, status = 200) {
    const result = await request(relative, options);
    if (result.status !== status) {
      const error = await result.json().catch(() => ({}));
      throw new Error(`${relative.split("?")[0]}: ${error.message ?? result.status}`);
    }
    return result.status === 204 ? null : result.json();
  }
  return { request, json };
}

export async function uploadDemo(client, name, { schoolId = "sch_1", cycleId = "2026", indicatorId = "infraestructura-001", category, supersedesId, uploadKey = name } = {}) {
  const bytes = await readFile(path.join(root, "scripts/demo/ejemplos", name));
  const body = new FormData(); body.set("file", new Blob([bytes], { type: "application/pdf" }), name);
  body.set("uploadKey", "demostracion-v1-" + uploadKey);
  if (category) body.set("category", category);
  if (supersedesId) body.set("supersedesId", supersedesId);
  const scope = new URLSearchParams({ schoolId, cycleId, indicatorId });
  return client.json((category ? "/api/fni/permanent-documents" : "/api/fni/documents/upload") + "?" + scope, { method: "POST", body });
}

export async function ensureLink(client, document, indicatorId = "infraestructura-001", cycleId = "2026") {
  const scope = new URLSearchParams({ schoolId: "sch_1", cycleId, indicatorId });
  const workspace = await client.json("/api/fni/workspace?" + scope);
  const found = workspace.responses[indicatorId]?.files?.find(file => file.permanentDocumentId === document.id);
  if (found) return found;
  const response = await client.json("/api/fni/documents/link-permanent?" + scope, post({ documentId: document.id }));
  return response.files.find(file => file.permanentDocumentId === document.id);
}
