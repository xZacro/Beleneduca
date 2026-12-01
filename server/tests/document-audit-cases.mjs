import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrismaClient } from "../prisma-client.mjs";

const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n");
const json = body => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function registerDocumentAuditCases({ loginAs, readJson, getBaseUrl, getDataDir, storageMode, getLogs = () => "" }) {
  describe("seguimiento y registro de documentos", { concurrency: 1 }, () => {
    let owner, school, otherSchool, admin, first, spare, permanent;
    const cycleId = `audit-${randomUUID().slice(0, 8)}`;
    const firstName = `${cycleId} Trazabilidad ñ de ejemplo.pdf`;
    const scope = new URLSearchParams({ schoolId: "sch_1", cycleId, indicatorId: "infraestructura-001" });
    const dates = { from: new Date(Date.now() - 86400000).toISOString().slice(0, 10), to: new Date(Date.now() + 86400000).toISOString().slice(0, 10) };
    const query = extra => "/api/admin/activity?" + new URLSearchParams({ ...dates, view: "documents", schoolId: "sch_1", cycleId, q: cycleId, pageSize: "100", ...extra });
    async function upload(name, permanentCategory, client = owner) {
      const form = new FormData(); form.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      if (permanentCategory) form.set("category", permanentCategory);
      const response = await client.request((permanentCategory ? "/api/fni/permanent-documents?schoolId=sch_1" : `/api/fni/documents/upload?${scope}`), { method: "POST", body: form });
      assert.equal(response.status, 200);
      return readJson(response);
    }
    test("registra vistas, descargas individuales y cada PDF de un paquete", async () => {
      owner = await loginAs("ebravo@outlook.cl");
      school = await loginAs("ppontillo@beleneduca.cl");
      otherSchool = await loginAs("romina.correa@beleneduca.cl");
      admin = await loginAs("pablo.munoz@beleneduca.cl");
      assert.equal((await owner.request("/api/management/cycles", json({ id: cycleId, name: "Ciclo de prueba de auditoría" }))).status, 201);
      first = await upload(firstName, null, school);
      spare = await upload(`${cycleId} Respaldo para prueba.pdf`, null, school);
      permanent = await upload(`${cycleId} Permanente de auditoría.pdf`, "reconocimiento-oficial");
      for (const href of [first.downloadUrl, first.downloadUrl + "?download=true", permanent.downloadUrl]) {
        const response = await school.request(href);
        assert.equal(response.status, 200);
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), pdf);
      }
      const pack = await school.request("/api/fni/documents/batch-download", json({ documents: [{ id: first.id, kind: "evidence" }, { id: permanent.id, kind: "permanent" }] }));
      assert.equal(pack.status, 200); await pack.arrayBuffer();
      let report;
      for (let attempt = 0; attempt < 30; attempt++) {
        report = await readJson(await owner.request(query({ cycleId: "" })));
        if (report.items.filter(event => event.meta?.operationId).every(event => event.meta.result === "DELIVERED")) break;
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      const requests = report.items.filter(event => event.meta?.operationId);
      assert.equal(requests.length, 5);
      assert.ok(requests.every(event => event.meta.result === "DELIVERED"), JSON.stringify(requests.map(event => ({ name: event.meta.fileName, result: event.meta.result }))) + "\n" + getLogs().slice(-6000));
      assert.equal(report.summary.views, 2);
      assert.equal(report.summary.downloads, 3);
      const batch = requests.filter(event => event.meta.fileCount === 2);
      assert.equal(batch.length, 2);
      assert.equal(batch[0].meta.operationId, batch[1].meta.operationId);
      assert.ok(report.health.localIntegrity);
      const work = await readJson(await owner.request(query({ view: "work" })));
      assert.equal(work.summary.uploads, 2);
      assert.equal(work.schoolActivity.length, 1);
      assert.equal(work.schoolActivity[0].lastAction.actorEmail, "ppontillo@beleneduca.cl");
      assert.equal("schools" in work, false);
      const history = await readJson(await owner.request(query({ view: "all", q: "", action: "AUDIT_HISTORY_VIEWED" })));
      const consultation = history.items.find(event => event.meta.view === "work");
      assert.equal(consultation.meta.from, dates.from);
      assert.equal(consultation.meta.to, dates.to);
      assert.equal(consultation.meta.cycleId, cycleId);
      assert.equal(consultation.meta.searchApplied, true);
      assert.equal("q" in consultation.meta, false);
    });
    test("registra acceso denegado sin entregar el PDF y conserva nombre tras eliminar", async () => {
      assert.equal((await otherSchool.request(first.downloadUrl)).status, 403);
      const denied = await readJson(await owner.request(query({ cycleId: "", q: first.id, action: "DOCUMENT_ACCESS_DENIED" })));
      assert.equal(denied.summary.denied, 1);
      assert.equal(denied.items[0].actorEmail, "romina.correa@beleneduca.cl");
      assert.equal(denied.items[0].meta.result, "DENIED");
      assert.equal((await owner.request(`/api/fni/documents/${first.id}`, { method: "DELETE" })).status, 204);
      const removed = await readJson(await owner.request(query({ action: "DOCUMENT_DELETED" })));
      assert.equal(removed.items[0].meta.fileName, firstName);
      assert.equal(removed.items[0].meta.documentId, first.id);
      const requested = await readJson(await owner.request(query({ view: "all", action: "DOCUMENT_MUTATION_REQUESTED" })));
      assert.equal(requested.items[0].meta.fileName, firstName);
      assert.equal(requested.items[0].meta.result, "REQUESTED");
      assert.equal(requested.items[0].meta.operationId, removed.items[0].meta.operationId);
      const missing = await school.request(first.downloadUrl);
      assert.equal(missing.status, 404);
      assert.ok(!missing.headers.get("content-type").includes("application/pdf"));
      const separated = await readJson(await owner.request(query({ schoolId: "", cycleId: "", q: first.id })));
      assert.equal(separated.summary.denied, 1);
      assert.equal(separated.summary.unavailable, 1);
      assert.equal(separated.items.find(event => event.meta.action === "DOCUMENT_NOT_AVAILABLE").meta.result, "NOT_FOUND");
      assert.equal((await school.request(query({}))).status, 403);
      assert.equal((await admin.request(query({ view: "all" }))).status, 403);
      assert.equal((await fetch(getBaseUrl() + query({}))).status, 401);
    });
    test("filtra permisos y periodo antes de paginar mas de 200 eventos", async () => {
      const rows = Array.from({ length: 270 }, (_, index) => ({ id: randomUUID(), type: "CHANGE", at: new Date(Date.parse("2033-05-01T12:00:00Z") + index * 1000), actorUserId: null, actorName: index < 30 ? "Colegio de prueba" : "Otro administrador", actorEmail: index < 30 ? "colegio-prueba@example.test" : "otro-admin@example.test", actorSchoolId: "sch_1", actorRoles: index < 30 ? ["COLEGIO"] : ["PLATFORM_ADMIN"], meta: { action: index < 30 ? "DOCUMENT_DOWNLOAD_REQUESTED" : "DOCUMENT_VIEW_REQUESTED", schoolId: "sch_1", cycleId, fileName: "Archivo de prueba.pdf", documentId: `fixture-${index}` } }));
      rows.push(...["DOCUMENT_ACCESS_DENIED", "DOCUMENT_NOT_AVAILABLE"].map((action, index) => ({ ...rows[100], id: randomUUID(), meta: { ...rows[100].meta, action, result: "NOT_FOUND", documentId: `ausente-${index}` } })));
      if (storageMode === "prisma") {
        const db = createPrismaClient();
        try { await db.auditEvent.createMany({ data: rows }); } finally { await db.$disconnect(); }
      } else {
        const filename = path.join(getDataDir(), "audit.json");
        const existing = JSON.parse(await readFile(filename, "utf8"));
        existing.events.unshift(...rows.map(row => ({ ...row, at: row.at.toISOString() })));
        await writeFile(filename, JSON.stringify(existing));
      }
      try {
      const filters = { from: "2033-05-01", to: "2033-05-01", pageSize: "10", page: "3", q: "" };
      const report = await readJson(await admin.request(query(filters)));
      assert.equal(report.total, 30);
      assert.equal(report.items.length, 10);
      assert.equal(report.pageCount, 3);
      assert.ok(report.items.every(row => row.actorRoles.includes("COLEGIO")));
      const all = await readJson(await owner.request(query(filters)));
      assert.equal(all.total, 272);
      assert.equal(all.summary.views, 240);
      assert.equal(all.summary.downloads, 30);
      assert.equal(all.summary.denied, 0);
      assert.equal(all.summary.unavailable, 2);
      const unavailable = await readJson(await owner.request(query({ ...filters, action: "DOCUMENT_NOT_AVAILABLE", page: "1" })));
      assert.equal(unavailable.total, 2);
      assert.ok(unavailable.items.every(event => event.meta.action === "DOCUMENT_NOT_AVAILABLE"));
      assert.equal((await readJson(await owner.request(query({ ...filters, action: "DOCUMENT_ACCESS_DENIED", page: "1" })))).total, 0);
      const alerts = await readJson(await owner.request(query({ ...filters, view: "alerts", page: "1" })));
      assert.equal(alerts.signals.length, 1);
      assert.equal(alerts.signals[0].count, 30);
      const signal = alerts.signals[0];
      const origin = await readJson(await owner.request(query({ ...filters, page: "1", pageSize: "100", signalRule: signal.rule, signalAccount: signal.actorEmail, signalFrom: signal.from, signalTo: signal.at })));
      assert.equal(origin.total, 30);
      assert.ok(origin.items.every(event => event.actorEmail === signal.actorEmail && event.meta.action === "DOCUMENT_DOWNLOAD_REQUESTED"));
      const injection = await readJson(await owner.request(query({ ...filters, q: "%' OR 1=1 --" })));
      assert.equal(injection.total, 0);
      assert.equal((await owner.request(query({ from: "2026-02-30" }))).status, 400);
      } finally {
        const ids = rows.map(row => row.id);
        if (storageMode === "prisma") {
          const db = createPrismaClient();
          try { await db.auditEvent.deleteMany({ where: { id: { in: ids } } }); } finally { await db.$disconnect(); }
        } else {
          const filename = path.join(getDataDir(), "audit.json");
          const existing = JSON.parse(await readFile(filename, "utf8"));
          existing.events = existing.events.filter(row => !ids.includes(row.id));
          await writeFile(filename, JSON.stringify(existing));
        }
      }
    });
    test("las solicitudes de acceso respetan las cuentas que administra cada perfil", async () => {
      const rows = ["ebravo@outlook.cl", "ppontillo@beleneduca.cl"].map(email => ({ id: randomUUID(), type: "CHANGE", at: new Date(), actorUserId: null, actorName: "Solicitud de prueba", actorEmail: "solicitud@example.test", actorSchoolId: null, actorRoles: [], meta: { action: "PASSWORD_RECOVERY_REQUESTED", requesterEmail: email, status: "PENDING" } }));
      if (storageMode === "prisma") {
        const db = createPrismaClient();
        try { await db.auditEvent.createMany({ data: rows }); } finally { await db.$disconnect(); }
      } else {
        const filename = path.join(getDataDir(), "audit.json");
        const existing = JSON.parse(await readFile(filename, "utf8"));
        existing.events.unshift(...rows.map(row => ({ ...row, at: row.at.toISOString() })));
        await writeFile(filename, JSON.stringify(existing));
      }
      const ids = rows.map(row => row.id);
      try {
        const pending = await readJson(await admin.request("/api/admin/access-requests"));
        assert.deepEqual(pending.filter(row => ids.includes(row.id)).map(row => row.requesterEmail), ["ppontillo@beleneduca.cl"]);
        const legacy = await readJson(await admin.request("/api/admin/audit"));
        assert.ok(!legacy.some(row => row.id === rows[0].id));
        assert.equal((await admin.request("/api/admin/audit/password-recovery/resolve", json({ requesterEmail: "ebravo@outlook.cl" }))).status, 403);
        const all = await readJson(await owner.request("/api/admin/access-requests"));
        assert.equal(all.filter(row => ids.includes(row.id)).length, 2);
        assert.equal((await school.request("/api/admin/access-requests")).status, 403);
      } finally {
        if (storageMode === "prisma") {
          const db = createPrismaClient();
          try { await db.auditEvent.deleteMany({ where: { id: { in: ids } } }); } finally { await db.$disconnect(); }
        } else {
          const filename = path.join(getDataDir(), "audit.json");
          const existing = JSON.parse(await readFile(filename, "utf8"));
          existing.events = existing.events.filter(row => !ids.includes(row.id));
          await writeFile(filename, JSON.stringify(existing));
        }
      }
    });
    test("si no se puede registrar, no entrega PDF ni ejecuta eliminaciones", async () => {
      let db;
      const filename = path.join(getDataDir(), "audit.json"), backup = filename + ".test-backup";
      if (storageMode === "prisma") {
        db = createPrismaClient();
        await db.$executeRawUnsafe('ALTER TABLE audit_events ADD CONSTRAINT audit_test_reject_insert CHECK (false) NOT VALID');
      } else { await rename(filename, backup); await mkdir(filename); }
      try {
        const response = await owner.request(spare.downloadUrl);
        assert.equal(response.status, 503);
        assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
        assert.equal((await owner.request(`/api/fni/documents/${spare.id}`, { method: "DELETE" })).status, 503);
      } finally {
        if (db) { await db.$executeRawUnsafe('ALTER TABLE audit_events DROP CONSTRAINT audit_test_reject_insert'); await db.$disconnect(); }
        else { await rmdir(filename); await rename(backup, filename); }
      }
      const preserved = await owner.request(spare.downloadUrl);
      assert.equal(preserved.status, 200);
      assert.deepEqual(Buffer.from(await preserved.arrayBuffer()), pdf);
    });
  });
}
