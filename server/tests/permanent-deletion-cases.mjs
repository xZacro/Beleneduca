import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import path from "node:path";
import { before, describe, test } from "node:test";

export function registerPermanentDeletionCases({ loginAs, readJson, getBaseUrl, getDataDir }) {
  describe("eliminacion de la biblioteca permanente", { concurrency: 1 }, () => {
    let school, foundation, platform, document, unused, foreign, openUse, closedUse, extraUse, previous, latest;
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const body = (value) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) });
    const previewPath = "/api/fni/permanent-documents/delete-preview?schoolId=sch_1";
    const deletePath = "/api/fni/permanent-documents/delete-selected?schoolId=sch_1";
    const filePath = (id) => path.join(getDataDir(), "documents", "evidence", id + ".pdf");
    const preview = async (files) => {
      const response = await foundation.request(previewPath, body({ documentIds: files.map((file) => file.id) }));
      assert.equal(response.status, 200, await response.clone().text());
      return readJson(response);
    };
    const erase = (plan) => foundation.request(deletePath, body({ documentIds: plan.documents.map((item) => item.id), token: plan.token }));
    async function upload(name, schoolId = "sch_1", supersedesId) {
      const form = new FormData();
      form.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      form.set("category", "reconocimiento-oficial");
      if (supersedesId) form.set("supersedesId", supersedesId);
      const response = await foundation.request(`/api/fni/permanent-documents?schoolId=${schoolId}`, { method: "POST", body: form });
      assert.equal(response.status, 200, await response.clone().text());
      return readJson(response);
    }
    async function link(doc, cycleId) {
      const response = await foundation.request(`/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=${cycleId}&indicatorId=infraestructura-001`, body({ documentId: doc.id }));
      assert.equal(response.status, 200);
      return (await readJson(response)).files.find((file) => file.permanentDocumentId === doc.id);
    }
    before(async () => {
      school = await loginAs("ppontillo@beleneduca.cl");
      foundation = await loginAs("pedro.letelier@beleneduca.cl");
      platform = await loginAs("ebravo@outlook.cl");
      for (const id of ["2094", "2095", "2096"]) {
        assert.equal((await foundation.request("/api/management/cycles", body({ id, name: `Ciclo de prueba ${id}`, startsAt: null, endsAt: null }))).status, 201);
      }
      document = await upload("Resolución permanente para eliminar.pdf");
      unused = await upload("Documento sin usos.pdf");
      foreign = await upload("Documento de otro colegio.pdf", "sch_3");
      previous = await upload("Versión anterior.pdf");
      latest = await upload("Versión actual.pdf", "sch_1", previous.id);
      openUse = await link(document, "2096");
      closedUse = await link(document, "2095");
      assert.equal((await foundation.request("/api/management/cycles/2095/close", { method: "POST" })).status, 200);
    });

    test("muestra usos abiertos e historicos y protege permisos y colegio", async () => {
      assert.equal((await fetch(getBaseUrl() + previewPath, body({ documentIds: [document.id] }))).status, 401);
      assert.equal((await school.request(previewPath, body({ documentIds: [document.id] }))).status, 403);
      assert.equal((await school.request(deletePath, body({ documentIds: [document.id], token: "x" }))).status, 403);
      assert.equal((await foundation.request(previewPath, body({ documentIds: [document.id, foreign.id] }))).status, 409);
      const plan = await preview([document, unused]);
      assert.equal(plan.removedUses, 1);
      assert.equal(plan.preservedUses, 1);
      assert.equal(plan.documents.find((item) => item.id === document.id).uses.length, 2);
      assert.equal(plan.documents.find((item) => item.id === unused.id).uses.length, 0);
      assert.match(plan.token, /^[0-9a-f]{64}$/);
      assert.equal((await foundation.request(deletePath, body({ documentIds: [document.id, unused.id], token: "sin-confirmacion" }))).status, 409);
      assert.equal((await school.request(openUse.downloadUrl)).status, 200);
    });

    test("una vinculacion o cierre posterior invalida la confirmacion sin cambios parciales", async () => {
      const oldPlan = await preview([document, unused]);
      extraUse = await link(document, "2094");
      assert.equal((await erase(oldPlan)).status, 409);
      const currentPlan = await preview([document, unused]);
      assert.equal(currentPlan.removedUses, 2);
      assert.equal((await foundation.request("/api/management/cycles/2094/close", { method: "POST" })).status, 200);
      assert.equal((await erase(currentPlan)).status, 409);
      for (const file of [document, unused, openUse, closedUse, extraUse]) assert.equal((await school.request(file.downloadUrl)).status, 200);
    });

    test("elimina de la biblioteca y ciclos abiertos conservando los PDF cerrados", async () => {
      const plan = await preview([document, unused]);
      const response = await erase(plan);
      assert.equal(response.status, 200, await response.clone().text());
      const result = await readJson(response);
      assert.equal(result.deletedIds.length, 2);
      assert.equal(result.removedUses, 1);
      assert.equal(result.preservedUses, 2);
      const library = await readJson(await school.request("/api/fni/permanent-documents?schoolId=sch_1"));
      assert.ok(!library.some((file) => result.deletedIds.includes(file.id)));
      assert.equal((await school.request(document.downloadUrl)).status, 404);
      assert.equal((await school.request(unused.downloadUrl)).status, 404);
      assert.equal((await school.request(openUse.downloadUrl)).status, 404);
      for (const file of [closedUse, extraUse]) {
        const stored = await school.request(file.downloadUrl);
        assert.equal(stored.status, 200);
        assert.deepEqual(Buffer.from(await stored.arrayBuffer()), pdf);
      }
      assert.equal((await school.request("/api/fni/documents/batch-download", body({ documents: [{ id: document.id, kind: "permanent" }] }))).status, 404);
      assert.equal((await school.request("/api/fni/documents/batch-download", body({ documents: [closedUse, extraUse].map((file) => ({ id: file.id, kind: "evidence" })) }))).status, 200);
      assert.equal((await foundation.request("/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=2096&indicatorId=infraestructura-001", body({ documentId: document.id }))).status, 404);
      await access(filePath(unused.id));
      await access(filePath(document.id));
      const events = await readJson(await platform.request("/api/admin/audit"));
      const removed = events.filter((event) => event.meta?.action === "PERMANENT_DOCUMENT_DELETED" && result.deletedIds.includes(event.meta.documentId));
      assert.equal(removed.length, 2);
      assert.equal(new Set(removed.map((event) => event.meta.batchId)).size, 1);
      assert.equal((await preview([previous])).documents[0].isCurrent, false);
    });

    test("protege versiones, serializa nuevas vinculaciones y conserva archivos durante la recuperacion", async () => {
      assert.equal((await erase(await preview([latest]))).status, 200);
      assert.equal((await preview([previous])).documents[0].isCurrent, false);
      const racing = await upload("Documento de carrera.pdf");
      const plan = await preview([racing]);
      const [removed, attached] = await Promise.all([
        erase(plan),
        foundation.request("/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=2096&indicatorId=infraestructura-001", body({ documentId: racing.id })),
      ]);
      assert.ok((removed.status === 200 && attached.status === 404) || (removed.status === 409 && attached.status === 200), `Eliminación ${removed.status}, vínculo ${attached.status}`);
      assert.equal((await school.request(`/api/fni/documents/${encodeURIComponent(closedUse.id)}`, { method: "DELETE" })).status, 409);
      for (const [cycleId, file] of [["2095", closedUse], ["2094", extraUse]]) {
        assert.equal((await platform.request(`/api/management/cycles/${cycleId}/reopen`, body({ reason: "Prueba de limpieza de evidencia retirada" }))).status, 200);
        assert.equal((await foundation.request(`/api/fni/documents/${encodeURIComponent(file.id)}`, { method: "DELETE" })).status, 204);
      }
      await access(filePath(document.id));
    });
  });
}
