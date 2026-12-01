import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { unzipSync } from "fflate";

export function registerDocumentBatchCases({ loginAs, readJson, getBaseUrl }) {
  describe("operaciones de documentos seleccionados", { concurrency: 1 }, () => {
    let school, otherSchool, foundation, platform, first, second, third, foreign, permanent, linked, otherCycleLink;
    const scope = "schoolId=sch_1&cycleId=2097";
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const payload = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const selection = (files, kind = "evidence") => payload({ documents: files.map((file) => ({ id: file.id, kind })) });

    before(async () => {
      school = await loginAs("ppontillo@beleneduca.cl");
      otherSchool = await loginAs("romina.correa@beleneduca.cl");
      foundation = await loginAs("pedro.letelier@beleneduca.cl");
      platform = await loginAs("ebravo@outlook.cl");
      const cycle = await foundation.request("/api/management/cycles", payload({ id: "2097", name: "Ciclo de prueba de selección", startsAt: null, endsAt: null }));
      assert.equal(cycle.status, 201);
      async function upload(session, schoolId, indicatorId, name) {
        const form = new FormData();
        form.set("file", new Blob([pdf], { type: "application/pdf" }), name);
        const response = await session.request(`/api/fni/documents/upload?schoolId=${schoolId}&cycleId=2097&indicatorId=${indicatorId}`, { method: "POST", body: form });
        assert.equal(response.status, 200, await response.clone().text());
        return readJson(response);
      }
      first = await upload(school, "sch_1", "infraestructura-001", "Acta anual.pdf");
      second = await upload(school, "sch_1", "infraestructura-001", "Acta anual.pdf");
      third = await upload(school, "sch_1", "infraestructura-002", "Recepción final.pdf");
      foreign = await upload(otherSchool, "sch_3", "infraestructura-001", "Documento de otro colegio.pdf");
      const form = new FormData();
      form.set("file", new Blob([pdf], { type: "application/pdf" }), "Resolución permanente.pdf");
      form.set("category", "reconocimiento-oficial");
      const uploaded = await foundation.request("/api/fni/permanent-documents?schoolId=sch_1", { method: "POST", body: form });
      assert.equal(uploaded.status, 200);
      permanent = await readJson(uploaded);
      const attach = await school.request(`/api/fni/documents/link-permanent?${scope}&indicatorId=infraestructura-001`, payload({ documentId: permanent.id }));
      assert.equal(attach.status, 200);
      linked = (await readJson(attach)).files.find((file) => file.permanentDocumentId === permanent.id);
      const otherCycle = await foundation.request("/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=2026&indicatorId=infraestructura-001", payload({ documentId: permanent.id }));
      assert.equal(otherCycle.status, 200);
      otherCycleLink = (await readJson(otherCycle)).files.find((file) => file.permanentDocumentId === permanent.id);
    });

    test("descarga uno como PDF y varios con nombres únicos sin perder contenido", async () => {
      const single = await school.request("/api/fni/documents/batch-download", selection([first]));
      assert.equal(single.status, 200);
      assert.equal(single.headers.get("content-type"), "application/pdf");
      assert.match(single.headers.get("content-disposition"), /^attachment;/);
      assert.deepEqual(Buffer.from(await single.arrayBuffer()), pdf);
      const multiple = await school.request("/api/fni/documents/batch-download", selection([first, second, third, linked, first]));
      assert.equal(multiple.status, 200);
      assert.equal(multiple.headers.get("content-type"), "application/zip");
      assert.equal(multiple.headers.get("cache-control"), "no-store");
      const entries = unzipSync(new Uint8Array(await multiple.arrayBuffer()));
      assert.deepEqual(Object.keys(entries).sort(), ["Acta anual.pdf", "Acta anual (2).pdf", "Recepción final.pdf", "Resolución permanente.pdf"].sort());
      for (const bytes of Object.values(entries)) assert.deepEqual(Buffer.from(bytes), pdf);
      const library = await school.request("/api/fni/documents/batch-download", selection([permanent], "permanent"));
      assert.equal(library.status, 200);
      assert.equal(library.headers.get("content-type"), "application/pdf");
    });

    test("rechaza selecciones inválidas, ajenas, enviadas o cerradas sin eliminar parcialmente", async () => {
      const downloadPath = "/api/fni/documents/batch-download";
      const deletePath = `/api/fni/documents/batch-delete?${scope}`;
      assert.equal((await fetch(getBaseUrl() + downloadPath, selection([first]))).status, 401);
      assert.equal((await fetch(getBaseUrl() + deletePath, payload({ documentIds: [first.id] }))).status, 401);
      for (const documents of [[], Array.from({ length: 51 }, () => ({ id: first.id, kind: "evidence" })), [{ id: first.id, kind: "unknown" }]]) {
        assert.equal((await school.request(downloadPath, payload({ documents }))).status, 400);
      }
      assert.equal((await school.request(downloadPath, selection([first, foreign]))).status, 403);
      assert.equal((await school.request(downloadPath, selection([first, { id: "inexistente" }]))).status, 404);
      assert.equal((await school.request(deletePath, payload({ documentIds: [first.id, foreign.id] }))).status, 409);
      assert.equal((await school.request(deletePath, payload({ documentIds: [first.id, otherCycleLink.id] }))).status, 409);
      assert.equal((await school.request(deletePath, payload({ documentIds: [first.id, "inexistente"] }))).status, 409);
      assert.equal((await otherSchool.request(deletePath, payload({ documentIds: [first.id] }))).status, 403);
      assert.equal((await school.request(`/api/fni/workspace/submission?${scope}`, { ...payload({ submission: { status: "enviado" } }), method: "PUT" })).status, 204);
      assert.equal((await school.request(deletePath, payload({ documentIds: [first.id, third.id] }))).status, 409);
      assert.equal((await foundation.request(`/api/fni/workspace/submission?${scope}`, { ...payload({ submission: { status: "devuelto" } }), method: "PUT" })).status, 204);
      assert.equal((await foundation.request("/api/management/cycles/2097/close", { method: "POST" })).status, 200);
      assert.equal((await foundation.request(deletePath, payload({ documentIds: [first.id, third.id] }))).status, 409);
      assert.equal((await school.request(downloadPath, selection([first, third]))).status, 200);
      assert.equal((await platform.request("/api/management/cycles/2097/reopen", payload({ reason: "Continuar prueba de selección" }))).status, 200);
      for (const file of [first, second, third, linked]) assert.equal((await school.request(file.downloadUrl)).status, 200);
      assert.equal((await otherSchool.request(foreign.downloadUrl)).status, 200);
    });

    test("elimina en varios indicadores y desvincula permanentes en una sola operación", async () => {
      const response = await school.request(`/api/fni/documents/batch-delete?${scope}`, payload({ documentIds: [first.id, third.id, linked.id, first.id] }));
      assert.equal(response.status, 200);
      const result = await readJson(response);
      assert.equal(result.removedCount, 2);
      assert.equal(result.unlinkedCount, 1);
      assert.deepEqual(result.indicators["infraestructura-001"].map((file) => file.id), [second.id]);
      assert.deepEqual(result.indicators["infraestructura-002"], []);
      for (const file of [first, third, linked]) assert.equal((await school.request(file.downloadUrl)).status, 404);
      assert.equal((await school.request(second.downloadUrl)).status, 200);
      const preserved = await school.request(permanent.downloadUrl);
      assert.equal(preserved.status, 200);
      assert.deepEqual(Buffer.from(await preserved.arrayBuffer()), pdf);
      assert.equal((await school.request(otherCycleLink.downloadUrl)).status, 200);
      const audit = await readJson(await platform.request("/api/admin/audit"));
      const events = audit.filter((event) => event.meta?.batchId && event.meta?.cycleId === "2097");
      assert.equal(events.length, 3);
      assert.equal(new Set(events.map((event) => event.meta.batchId)).size, 1);
      assert.equal(events.filter((event) => event.meta.action === "PERMANENT_DOCUMENT_UNLINKED").length, 1);
    });
  });
}
