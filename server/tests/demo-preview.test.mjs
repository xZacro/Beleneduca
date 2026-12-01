import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import net from "node:net";
import path from "node:path";

describe("edición de perfiles solo en la demostración local", { concurrency: 1 }, () => {
  let child, baseUrl, dataDir, owner, school, file;
  let logs = "";
  const scope = "schoolId=sch_1&cycleId=2026&indicatorId=infraestructura-001";
  const control = "/api/platform/profile-preview";
  const edit = (role = "COLEGIO", schoolId = "sch_1") => ({ "x-fni-preview-role": role, ...(role === "COLEGIO" ? { "x-fni-preview-school": schoolId } : {}), "x-fni-preview-edit": "1" });
  const body = (value, method = "POST", headers = {}) => ({ method, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(value) });
  async function request(cookie, pathname, options = {}) {
    return fetch(baseUrl + pathname, { ...options, headers: { ...options.headers, Cookie: cookie } });
  }
  async function login(email) {
    const response = await fetch(baseUrl + "/api/auth/login", body({ email, password: "demo" }));
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  }
  async function upload(cookie, headers, query = scope) {
    const form = new FormData(); form.set("file", new Blob(["%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n"], { type: "application/pdf" }), "PDF de prueba de perfil.pdf");
    return request(cookie, "/api/fni/documents/upload?" + query, { method: "POST", headers, body: form });
  }
  before(async () => {
    const server = net.createServer();
    await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const port = server.address().port;
    await new Promise(resolve => server.close(resolve));
    baseUrl = `http://127.0.0.1:${port}`;
    dataDir = await mkdtemp(path.resolve("node_modules/.tmp/demo-profile-edit-"));
    child = spawn(process.execPath, ["server/api-server.mjs"], { cwd: process.cwd(), windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NODE_ENV: "development", FNI_API_STORAGE: "json", FNI_API_HOST: "127.0.0.1", FNI_API_PORT: String(port), FNI_API_DATA_DIR: dataDir, FNI_DEMO_MODE: "true", FNI_DEMO_PROFILE_EDIT: "true", FNI_SMTP_HOST: "" } });
    child.stdout.on("data", chunk => { logs += chunk; }); child.stderr.on("data", chunk => { logs += chunk; });
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(baseUrl + "/api/ready")).ok) { ready = true; break; } } catch { /* arranque */ }
      await new Promise(resolve => setTimeout(resolve, 75));
    }
    assert.ok(ready, logs);
    owner = await login("ebravo@outlook.cl");
    school = await login("ppontillo@beleneduca.cl");
  });
  after(async () => {
    if (child && child.exitCode === null) { child.kill("SIGTERM"); await new Promise(resolve => child.once("exit", resolve)); }
    if (dataDir) { assert.ok(path.resolve(dataDir).startsWith(path.resolve("node_modules/.tmp") + path.sep)); await rm(dataDir, { recursive: true, force: true }); }
  });

  test("la opción solo se ofrece al dueño y las vistas siguen iniciando en lectura", async () => {
    const options = await (await request(owner, control)).json();
    assert.equal(options.demoEditingAvailable, true);
    assert.equal((await request(school, control)).status, 403);
    const selected = await (await request(owner, control, body({ role: "COLEGIO", schoolId: "sch_1" }))).json();
    assert.equal(selected.allowChanges, false);
    assert.equal((await upload(owner, { "x-fni-preview-role": "COLEGIO", "x-fni-preview-school": "sch_1" })).status, 403);
    assert.equal((await upload(school, edit())).status, 403);
    const editing = await request(owner, control, body({ role: "COLEGIO", schoolId: "sch_1", allowChanges: true }));
    assert.equal(editing.status, 200);
    assert.equal((await editing.json()).allowChanges, true);
  });

  test("Colegio puede cargar y guardar en su colegio sin recibir permisos de otros perfiles", async () => {
    const uploaded = await upload(owner, edit()); assert.equal(uploaded.status, 200, await uploaded.clone().text()); file = await uploaded.json();
    assert.equal((await upload(owner, edit(), "schoolId=sch_3&cycleId=2026&indicatorId=infraestructura-001")).status, 403);
    const workspace = await (await request(owner, "/api/fni/workspace?" + scope, { headers: edit() })).json();
    const value = { ...workspace.responses["infraestructura-001"], comments: "Cambio ficticio desde la vista Colegio" };
    assert.equal((await request(owner, "/api/fni/workspace/responses?" + scope, body({ responses: { "infraestructura-001": value } }, "PUT", edit()))).status, 204);
    const saved = await (await request(owner, "/api/fni/workspace?" + scope, { headers: edit() })).json();
    assert.equal(saved.responses["infraestructura-001"].comments, value.comments);
    assert.equal((await request(owner, "/api/fni/workspace/reviews?" + scope, body({ reviews: {} }, "PUT", edit()))).status, 403);
    assert.equal((await request(owner, "/api/fni/permanent-documents?schoolId=sch_1", body({}, "POST", edit()))).status, 403);
  });

  test("el modo de prueba no modifica credenciales ni habilita gestión de cuentas", async () => {
    for (const target of ["/api/auth/change-password", "/api/admin/users", "/api/admin/audit/password-recovery/resolve"]) assert.equal((await request(owner, target, body({}, "POST", edit("ADMIN")))).status, 403);
    const actual = await (await request(owner, "/api/auth/me", { headers: edit() })).json();
    assert.deepEqual(actual.roles, ["PLATFORM_ADMIN"]);
    assert.equal(actual.schoolId ?? null, null);
    assert.equal((await request(owner, file.downloadUrl, { headers: edit("COLEGIO", "sch_3") })).status, 403);
    assert.equal((await request(owner, file.downloadUrl, { headers: edit() })).status, 200);
  });

  test("permite eliminar y restaurar PDF de prueba, y volver a lectura corta las escrituras", async () => {
    assert.equal((await request(owner, "/api/fni/documents/" + file.id, { method: "DELETE", headers: edit() })).status, 204);
    const trash = await (await request(owner, "/api/fni/documents/trash?schoolId=sch_1", { headers: edit() })).json();
    const removed = trash.items.find(item => item.id === file.id); assert.ok(removed);
    assert.equal((await request(owner, "/api/fni/documents/restore", body({ id: file.id, kind: "evidence", deletedAt: removed.deletedAt }, "POST", edit()))).status, 200);
    assert.equal((await request(owner, control, body({ role: "COLEGIO", schoolId: "sch_1", allowChanges: false }))).status, 200);
    assert.equal((await request(owner, "/api/fni/documents/" + file.id, { method: "DELETE", headers: { "x-fni-preview-role": "COLEGIO", "x-fni-preview-school": "sch_1" } })).status, 403);
  });

  test("cada cambio se atribuye al dueño real y no aumenta la actividad de cuentas Colegio", async () => {
    const audit = await (await request(owner, "/api/admin/audit")).json();
    const change = audit.find(event => event.meta?.action === "DOCUMENT_UPLOADED" && event.meta.documentId === file.id);
    assert.equal(change.actorEmail, "ebravo@outlook.cl");
    assert.deepEqual(change.actorRoles, ["PLATFORM_ADMIN"]);
    assert.equal(change.meta.profilePreview.allowChanges, true);
    assert.equal(change.meta.profilePreview.role, "COLEGIO");
    const activity = await (await request(owner, "/api/admin/activity?view=work&schoolId=sch_1&cycleId=2026")).json();
    assert.equal(activity.total, 0);
    const users = JSON.parse(await readFile(path.join(dataDir, "users.json"), "utf8"));
    assert.ok(JSON.stringify(users).includes('PLATFORM_ADMIN'));
  });
});
