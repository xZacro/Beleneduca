import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createAuditProof } from "../fni-audit-proof.mjs";
import { EventEmitter } from "node:events";
import { createDocumentTransferAudit } from "../fni-document-transfer.mjs";
import { activityAction, chileDay, matchesActivity, parseActivityQuery, reviewSignals } from "../fni-activity-rules.mjs";

test("rango de Chile: incluye el dia completo aun cuando cambia la hora", () => {
  const range = parseActivityQuery(new URLSearchParams({ from: "2026-09-06", to: "2026-09-06" }));
  assert.equal(chileDay(range.from), "2026-09-06");
  assert.equal(chileDay(new Date(range.to.getTime() - 1)), "2026-09-06");
  assert.equal(chileDay(range.to), "2026-09-07");
  assert.throws(() => parseActivityQuery(new URLSearchParams({ from: "2026-02-30" })));
  assert.throws(() => parseActivityQuery(new URLSearchParams({ from: "2026-12-01", to: "2026-01-01" })));
  assert.throws(() => parseActivityQuery(new URLSearchParams({ pageSize: "100000" })));
});

test("las senales usan ventanas moviles, documentos distintos y no acusan ni bloquean", () => {
  const start = Date.parse("2026-11-30T12:09:50Z");
  const rows = Array.from({ length: 20 }, (_, index) => ({ id: String(index), at: new Date(start + index * 1000).toISOString(), actorEmail: "cuenta@example.test", actorName: "Cuenta de prueba", meta: { action: "DOCUMENT_DOWNLOAD_REQUESTED", schoolId: "sch_1", documentId: `doc-${index}` } }));
  const signals = reviewSignals(rows);
  assert.equal(signals.length, 1);
  assert.equal(signals[0].count, 20);
  assert.equal(signals[0].rule, "downloads");
  assert.equal(reviewSignals(rows.map(row => ({ ...row, meta: { ...row.meta, documentId: "mismo-pdf" } }))).length, 0);
  assert.equal(reviewSignals(rows.map((row, index) => ({ ...row, at: new Date(start + index * 600001).toISOString() }))).length, 0);
});

test("seguimiento ignora sesiones, cuentas administrativas y acciones ajenas al periodo", () => {
  const filters = parseActivityQuery(new URLSearchParams({ view: "work", from: "2026-11-30", to: "2026-11-30" }));
  const actor = { email: "admin@example.test", roles: ["ADMIN"] };
  const event = { at: "2026-11-30T14:00:00Z", type: "CHANGE", actorName: "Colegio", actorEmail: "colegio@example.test", actorRoles: ["COLEGIO"], meta: { action: "RESPONSES_SAVED", schoolId: "sch_1" } };
  assert.equal(matchesActivity(event, filters, actor), true);
  assert.equal(matchesActivity({ ...event, actorRoles: ["PLATFORM_ADMIN"] }, filters, actor), false);
  assert.equal(matchesActivity({ ...event, type: "HEARTBEAT" }, filters, actor), false);
  assert.equal(matchesActivity({ ...event, at: "2026-11-20T14:00:00Z" }, filters, actor), false);
});

test("archivos ausentes, incluidos registros anteriores, no se cuentan como bloqueos por permisos", () => {
  const actor = { email: "plataforma@example.test", roles: ["PLATFORM_ADMIN"] };
  const rows = Array.from({ length: 5 }, (_, index) => ({ id: String(index), type: "CHANGE", at: `2033-05-01T12:00:0${index}Z`, actorEmail: "colegio@example.test", actorName: "Cuenta", actorRoles: ["COLEGIO"], meta: { action: "DOCUMENT_ACCESS_DENIED", result: "NOT_FOUND", documentId: `doc-${index}` } }));
  assert.equal(activityAction(rows[0]), "DOCUMENT_NOT_AVAILABLE");
  assert.equal(reviewSignals(rows).length, 0);
  assert.equal(reviewSignals(rows.map(row => ({ ...row, meta: { ...row.meta, action: "DOCUMENT_NOT_AVAILABLE" } }))).length, 0);
  assert.equal(reviewSignals(rows.map(row => ({ ...row, meta: { ...row.meta, result: "DENIED" } }))).at(0).rule, "denials");
  const query = { from: "2033-05-01", to: "2033-05-01", view: "documents" };
  assert.equal(matchesActivity(rows[0], parseActivityQuery(new URLSearchParams({ ...query, action: "DOCUMENT_ACCESS_DENIED" })), actor), false);
  assert.equal(matchesActivity(rows[0], parseActivityQuery(new URLSearchParams({ ...query, action: "DOCUMENT_NOT_AVAILABLE" })), actor), true);
});

test("una señal filtra su cuenta, intervalo y acciones sin incluir otras operaciones", () => {
  const params = new URLSearchParams({ view: "documents", from: "2033-05-01", to: "2033-05-01", signalRule: "downloads", signalAccount: "colegio@example.test", signalFrom: "2033-05-01T12:00:00.000Z", signalTo: "2033-05-01T12:00:10.000Z" });
  const filters = parseActivityQuery(params), actor = { email: "plataforma@example.test", roles: ["PLATFORM_ADMIN"] };
  const event = { id: "uno", type: "CHANGE", at: "2033-05-01T12:00:10.000Z", actorEmail: "colegio@example.test", actorRoles: ["COLEGIO"], meta: { action: "DOCUMENT_DOWNLOAD_REQUESTED" } };
  assert.equal(matchesActivity(event, filters, actor), true);
  assert.equal(matchesActivity({ ...event, actorEmail: "otra-cuenta@example.test" }, filters, actor), false);
  assert.equal(matchesActivity({ ...event, at: "2033-05-01T12:00:10.001Z" }, filters, actor), false);
  assert.equal(matchesActivity({ ...event, meta: { action: "DOCUMENT_VIEW_REQUESTED" } }, filters, actor), false);
  params.set("signalTo", "2033-05-01T12:10:00.000Z");
  assert.throws(() => parseActivityQuery(params));
  params.set("signalRule", "__proto__");
  assert.throws(() => parseActivityQuery(params));
  params.delete("signalAccount");
  assert.throws(() => parseActivityQuery(params));
});

test("copia protegida detecta cambios, lineas truncadas y retirada del ultimo registro", async () => {
  const base = await mkdtemp(path.resolve("node_modules/.tmp/activity-proof-"));
  const proof = createAuditProof(base);
  await proof.init();
  await Promise.all([proof.append({ id: "uno", name: "Acta ñ.pdf" }), proof.append({ id: "dos" })]);
  await createAuditProof(base).init();
  const logPath = path.join(base, "events.jsonl");
  const original = await readFile(logPath, "utf8");
  await writeFile(logPath, original.replace("Acta ñ.pdf", "Archivo modificado.pdf"));
  await assert.rejects(createAuditProof(base).init());
  await writeFile(logPath, original.slice(0, -3));
  await assert.rejects(createAuditProof(base).init());
  await writeFile(logPath, original.split("\n")[0] + "\n");
  await assert.rejects(createAuditProof(base).init());
  await writeFile(logPath, original);
  await createAuditProof(base).init();
});

test("una entrega interrumpida no se marca como completada ni duplica el resultado", async () => {
  const starts = [], results = [];
  const trace = createDocumentTransferAudit(async (_, event) => starts.push(event), async (_, event) => results.push(event));
  const response = new EventEmitter();
  assert.equal(await trace({}, response, { email: "colegio@example.test" }, [{ documentId: "uno" }, { documentId: "dos" }], true), true);
  assert.equal(starts.length, 2);
  assert.equal(starts[0].operationId, starts[1].operationId);
  response.emit("close");
  response.emit("finish");
  assert.equal(results.length, 1);
  assert.equal(results[0].result, "INTERRUPTED");
  const aborted = new EventEmitter();
  aborted.destroyed = true;
  assert.equal(await trace({}, aborted, {}, [{ documentId: "tres" }], false), false);
  assert.equal(results.at(-1).result, "INTERRUPTED");
});

test("una solicitud no se habilita si no se pudo registrar su autorizacion", async () => {
  const response = new EventEmitter();
  const trace = createDocumentTransferAudit(async () => { throw new Error("Registro no disponible"); }, async () => assert.fail("No debe registrar una entrega"));
  await assert.rejects(trace({}, response, {}, [{ documentId: "uno" }], true));
  assert.equal(response.listenerCount("finish"), 0);
});
