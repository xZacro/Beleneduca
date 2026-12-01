import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { unzipSync } from "fflate";
import { demoRoot, root, historyCycle, loginDemo, post, ensureLink, uploadDemo, checkDemoServer } from "./cliente-demo.mjs";

const results = [];
const state = JSON.parse(await readFile(path.join(demoRoot, "estado-demo.json"), "utf8"));
const client = await loginDemo();
const scope = "?schoolId=sch_1&cycleId=2026";
const documents = [state.first, state.second];
const ref = file => ({ id: file.id, kind: "evidence" });
const expectedBytes = async document => readFile(path.join(root, "scripts/demo/ejemplos", document.name));

async function restoreIfNeeded(id, kind) {
  const trash = await client.json("/api/fni/documents/trash?schoolId=sch_1");
  const item = trash.items.find(row => row.id === id && row.kind === kind);
  if (item) await client.json("/api/fni/documents/restore", post({ id, kind, deletedAt: item.deletedAt }));
}

try {
  const actor = await client.json("/api/auth/me");
  assert.ok(actor.roles.includes("PLATFORM_ADMIN"));
  results.push("Sesión real de Plataforma habilitada para gestionar documentos");
  const workspace = await client.json("/api/fni/workspace" + scope);
  assert.ok(workspace.responses["infraestructura-001"].files.length >= 3);
  results.push("Varios PDF del ciclo y permanente conviven en un indicador");

  for (const document of documents) {
    const response = await client.request(document.downloadUrl + "?download=true");
    assert.equal(response.status, 200);
    assert.ok(response.headers.get("content-type").startsWith("application/pdf"));
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await expectedBytes(document));
    const disposition = response.headers.get("content-disposition");
    assert.ok(disposition.includes(encodeURIComponent(document.name)) || disposition.includes(document.name));
  }
  const one = await client.request("/api/fni/documents/batch-download", post({ documents: [ref(state.first)] }));
  assert.equal(one.status, 200); assert.ok(one.headers.get("content-type").startsWith("application/pdf"));
  const multiple = await client.request("/api/fni/documents/batch-download", post({ documents: documents.map(ref) }));
  assert.equal(multiple.status, 200); assert.equal(multiple.headers.get("content-type"), "application/zip");
  const zip = unzipSync(new Uint8Array(await multiple.arrayBuffer()));
  assert.deepEqual(Object.keys(zip).sort(), documents.map(file => file.name).sort());
  for (const document of documents) assert.deepEqual(Buffer.from(zip[document.name]), await expectedBytes(document));
  results.push("Descarga individual y conjunta conservan nombres y bytes originales");

  await client.json("/api/fni/documents/batch-delete" + scope, post({ documentIds: documents.map(file => file.id) }));
  for (const document of documents) assert.equal((await client.request(document.downloadUrl)).status, 404);
  for (const document of documents) await restoreIfNeeded(document.id, "evidence");
  for (const document of documents) assert.deepEqual(Buffer.from(await (await client.request(document.downloadUrl)).arrayBuffer()), await expectedBytes(document));
  results.push("Eliminación múltiple y recuperación desde Papelera conservan los PDF");

  const plan = await client.json("/api/fni/permanent-documents/delete-preview?schoolId=sch_1", post({ documentIds: [state.current.id] }));
  await client.json("/api/fni/permanent-documents/delete-selected?schoolId=sch_1", post({ documentIds: [state.current.id], token: plan.token }));
  assert.equal((await client.request(state.current.downloadUrl)).status, 404);
  const retained = await client.request(state.historical.downloadUrl);
  assert.equal(retained.status, 200);
  assert.deepEqual(Buffer.from(await retained.arrayBuffer()), await expectedBytes(state.current));
  await restoreIfNeeded(state.current.id, "permanent");
  await ensureLink(client, state.current);
  await ensureLink(client, state.current, "infraestructura-002");
  results.push("Eliminar un permanente mantiene su evidencia cerrada; recuperar biblioteca y volver a vincular funciona");

  const school = await loginDemo("ppontillo@beleneduca.cl");
  assert.equal((await school.request(state.other.downloadUrl)).status, 403);
  const previewWrite = await client.request("/api/fni/documents/upload" + scope + "&indicatorId=infraestructura-001", { method: "POST", headers: { "x-fni-preview-role": "ADMIN" }, body: new FormData() });
  assert.equal(previewWrite.status, 403);
  await assert.rejects(uploadDemo(client, "Acta de prueba para cargar.pdf", { cycleId: historyCycle, uploadKey: "rechazo-cerrado" }), error => /cerrad/i.test(error.message));
  const history = await client.json(`/api/fni/workspace?schoolId=sch_1&cycleId=${historyCycle}`);
  assert.ok(history.responses["infraestructura-001"].files.length >= 2);
  results.push("Separación por colegio, vistas de solo lectura y ciclo cerrado protegidos");
} finally {
  for (const document of documents) await restoreIfNeeded(document.id, "evidence");
  await restoreIfNeeded(state.current.id, "permanent");
  await ensureLink(client, state.current);
  await ensureLink(client, state.current, "infraestructura-002");
}
const ready = await checkDemoServer();
const report = { date: new Date().toISOString(), environment: "Demostración local separada, PDF ficticios", status: "passed", checks: results, documentCount: ready.documents.documentCount, seedStatePreserved: true, humanAcceptance: "Pendiente de participantes; este ensayo técnico no constituye aprobación de la Fundación", productionDeployment: "No ejecutado" };
await writeFile(path.join(demoRoot, "Resultado del ensayo.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ status: report.status, checks: results.length, documentCount: report.documentCount, state: "PDF recuperados; documentos de ejemplo listos para presentar" }));
