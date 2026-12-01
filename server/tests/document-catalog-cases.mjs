import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { unzipSync } from "fflate";

export function registerDocumentCatalogCases({ loginAs, readJson, getBaseUrl }) {
  describe("documentos centrales entre colegios y ciclos", { concurrency: 1 }, () => {
    let foundation, platform, school, other, annual, foreign, historical, permanent, foreignPermanent, old, current, pinned, linked;
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const payload = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const ref = (file, kind = "evidence") => ({ id: file.id, kind });
    async function json(path, options) { const response = await foundation.request(path, options); assert.equal(response.status, 200, await response.clone().text()); return readJson(response); }
    async function upload(session, schoolId, name, category, supersedesId, cycleId = "2092") {
      const body = new FormData(); body.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      if (category) body.set("category", category);
      if (supersedesId) body.set("supersedesId", supersedesId);
      const route = category ? `/api/fni/permanent-documents?schoolId=${schoolId}` : `/api/fni/documents/upload?schoolId=${schoolId}&cycleId=${cycleId}&indicatorId=infraestructura-001`;
      const response = await session.request(route, { method: "POST", body });
      assert.equal(response.status, 200, await response.clone().text()); return readJson(response);
    }
    async function link(document, cycleId, indicatorId) { return json(`/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=${cycleId}&indicatorId=${indicatorId}`, payload({ documentId: document.id })); }
    const preview = (documents) => json("/api/fni/document-catalog/delete-preview", payload({ documents }));
    const remove = (documents, token) => foundation.request("/api/fni/document-catalog/delete-selected", payload({ documents, token }));

    before(async () => {
      foundation = await loginAs("pedro.letelier@beleneduca.cl"); platform = await loginAs("ebravo@outlook.cl");
      school = await loginAs("ppontillo@beleneduca.cl"); other = await loginAs("romina.correa@beleneduca.cl");
      for (const id of ["2092", "2091"]) assert.equal((await foundation.request("/api/management/cycles", payload({ id, name: `Ciclo ${id} catálogo` }))).status, 201);
      annual = await upload(school, "sch_1", "Catálogo anual.pdf"); foreign = await upload(other, "sch_3", "Catálogo anual.pdf");
      historical = await upload(school, "sch_1", "Catálogo cerrado.pdf", null, null, "2091");
      permanent = await upload(foundation, "sch_1", "Catálogo PIE.pdf", "convenio-pie");
      foreignPermanent = await upload(foundation, "sch_3", "Catálogo PIE otro.pdf", "convenio-pie");
      linked = (await link(permanent, "2092", "infraestructura-003")).files.find((row) => row.permanentDocumentId === permanent.id);
      await link(permanent, "2092", "infraestructura-002");
      pinned = (await link(permanent, "2091", "infraestructura-003")).files.find((row) => row.permanentDocumentId === permanent.id);
      old = await upload(foundation, "sch_1", "Catálogo Resolución anterior.pdf", "reconocimiento-oficial");
      await link(old, "2091", "infraestructura-002");
      current = await upload(foundation, "sch_1", "Catálogo Resolución actual.pdf", "reconocimiento-oficial", old.id);
      assert.equal((await foundation.request("/api/management/cycles/2091/close", { method: "POST" })).status, 200);
    });

    test("requiere perfil institucional y valida filtros y selecciones", async () => {
      assert.equal((await fetch(getBaseUrl() + "/api/fni/document-catalog")).status, 401);
      assert.equal((await school.request("/api/fni/document-catalog?schoolId=sch_1")).status, 403);
      for (const path of ["delete-preview", "delete-selected"]) {
        assert.equal((await other.request(`/api/fni/document-catalog/${path}`, payload({ documents: [ref(annual)], token: "inventado" }))).status, 403);
        assert.equal((await fetch(`${getBaseUrl()}/api/fni/document-catalog/${path}`, payload({ documents: [ref(annual)] }))).status, 401);
      }
      for (const query of ["page=0", "page=NaN", "pageSize=101", "kind=unknown", "versions=unknown", `q=${"a".repeat(201)}`]) {
        const response = await foundation.request(`/api/fni/document-catalog?${query}`);
        assert.equal(response.status, 400, `${query}: ${await response.text()}`);
      }
      for (const documents of [[], Array.from({ length: 51 }, () => ref(annual)), [{ id: annual.id, kind: "other" }]]) assert.equal((await foundation.request("/api/fni/document-catalog/delete-preview", payload({ documents }))).status, 400);
      assert.equal((await platform.request("/api/fni/document-catalog")).status, 200);
    });

    test("filtra, pagina y muestra una fila permanente con sus usos y versiones", async () => {
      const scoped = await json("/api/fni/document-catalog?schoolId=sch_1&cycleId=2092&q=catalogo");
      assert.deepEqual(new Set(scoped.items.map((row) => row.file.id)), new Set([annual.id, permanent.id]));
      const row = scoped.items.find((row) => row.file.id === permanent.id);
      assert.equal(row.uses.length, 3); assert.equal(row.uses.filter((use) => use.closed).length, 1);
      assert.equal(row.categoryId, "convenio-pie"); assert.equal(row.file.dataUrl, undefined);
      const previous = await json("/api/fni/document-catalog?schoolId=sch_1&kind=permanent&versions=previous&q=catalogo");
      assert.deepEqual(previous.items.map((row) => row.file.id), [old.id]);
      const category = await json("/api/fni/document-catalog?categoryId=convenio-pie&cycleId=2092&q=catalogo");
      assert.deepEqual(category.items.map((row) => row.file.id), [permanent.id]);
      const all = await json("/api/fni/document-catalog?q=catalogo&pageSize=1&page=999");
      assert.equal(all.total, 7); assert.equal(all.page, 7); assert.equal(all.items.length, 1);
      const keys = [];
      for (let page = 1; page <= 7; page++) keys.push((await json(`/api/fni/document-catalog?q=catalogo&pageSize=1&page=${page}`)).items[0].key);
      assert.equal(new Set(keys).size, 7);
      const closed = await json("/api/fni/document-catalog?cycleId=2091&kind=evidence&q=catalogo");
      assert.equal(closed.items[0].file.id, historical.id); assert.equal(closed.items[0].canDelete, false);
      assert.ok(!JSON.stringify(scoped).includes("managerEmail"));
    });

    test("descarga una selección mixta de colegios sin perder nombres ni bytes", async () => {
      const response = await foundation.request("/api/fni/documents/batch-download", payload({ documents: [ref(annual), ref(foreign), ref(permanent, "permanent")] }));
      assert.equal(response.status, 200);
      const entries = unzipSync(new Uint8Array(await response.arrayBuffer()));
      assert.deepEqual(Object.keys(entries).sort(), ["Catálogo anual.pdf", "Catálogo anual (2).pdf", "Catálogo PIE.pdf"].sort());
      for (const bytes of Object.values(entries)) assert.deepEqual(Buffer.from(bytes), pdf);
    });

    test("rechaza cambios de usos, referencias directas y solo consulta sin eliminación parcial", async () => {
      const documents = [ref(annual), ref(permanent, "permanent")];
      const plan = await preview(documents);
      await link(permanent, "2092", "infraestructura-005");
      assert.equal((await remove(documents, plan.token)).status, 409);
      for (const documents of [[ref(annual), ref(historical)], [ref(annual), ref(linked)], [ref(annual), { id: "missing", kind: "permanent" }]]) {
        assert.equal((await foundation.request("/api/fni/document-catalog/delete-preview", payload({ documents }))).status, 409);
      }
      assert.equal((await school.request(annual.downloadUrl)).status, 200); assert.equal((await foundation.request(permanent.downloadUrl)).status, 200);
    });

    test("una nueva versión y el cierre posterior invalidan la confirmación completa", async () => {
      const documents = [ref(foreign), ref(permanent, "permanent")];
      const plan = await preview(documents);
      await upload(foundation, "sch_1", "Catálogo PIE actualizado.pdf", "convenio-pie", permanent.id);
      assert.equal((await remove(documents, plan.token)).status, 409);
      const mixed = [ref(annual), ref(foreign)]; const beforeClose = await preview(mixed);
      assert.equal((await foundation.request("/api/management/cycles/2092/close", { method: "POST" })).status, 200);
      assert.equal((await remove(mixed, beforeClose.token)).status, 409);
      for (const file of [annual, foreign]) assert.equal((await foundation.request(file.downloadUrl)).status, 200);
      assert.equal((await platform.request("/api/management/cycles/2092/reopen", payload({ reason: "Continuar prueba de catálogo" }))).status, 200);
    });

    test("elimina tipos y colegios juntos conservando evidencias cerradas y recuperación", async () => {
      const documents = [ref(annual), ref(foreign), ref(permanent, "permanent"), ref(foreignPermanent, "permanent")];
      const plan = await preview(documents); assert.equal(plan.removedUses, 3); assert.equal(plan.preservedUses, 1);
      const response = await remove(documents, plan.token); assert.equal(response.status, 200, await response.clone().text());
      const result = await readJson(response); assert.equal(result.deleted.length, 4); assert.equal(result.preservedUses, 1);
      for (const file of [annual, foreign, permanent, foreignPermanent]) assert.equal((await foundation.request(file.downloadUrl)).status, 404);
      assert.equal((await foundation.request(pinned.downloadUrl)).status, 200); assert.equal((await foundation.request(current.downloadUrl)).status, 200);
      const retained = (await json("/api/fni/document-catalog?schoolId=sch_1&q=catalogo%20pie")).items.find((row) => row.file.id === permanent.id);
      assert.equal(retained.inLibrary, false); assert.equal(retained.canDelete, false); assert.equal(retained.uses.length, 1);
      assert.deepEqual(retained.download, ref(pinned));
      const download = await foundation.request("/api/fni/documents/batch-download", payload({ documents: [retained.download] }));
      assert.equal(download.status, 200); assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);
      for (const schoolId of ["sch_1", "sch_3"]) {
        const trash = await json(`/api/fni/documents/trash?schoolId=${schoolId}`);
        const ours = trash.items.filter((row) => documents.some((document) => document.id === row.id));
        assert.equal(ours.length, 2); assert.ok(ours.every((row) => row.canRestore));
      }
      assert.equal((await remove(documents, plan.token)).status, 409);
      const audit = await readJson(await platform.request("/api/admin/audit"));
      const events = audit.filter((event) => event.meta?.batchId && documents.some((row) => row.id === event.meta.documentId));
      assert.equal(events.length, 4); assert.equal(new Set(events.map((event) => event.meta.batchId)).size, 1);
    });

    test("serializa un vínculo concurrente con eliminación entre colegios", async () => {
      const document = await upload(foundation, "sch_1", "Catálogo concurrencia.pdf", "convenio-sep");
      const annual = await upload(other, "sch_3", "Catálogo concurrencia anual.pdf");
      const documents = [ref(document, "permanent"), ref(annual)]; const plan = await preview(documents);
      const [attached, deleted] = await Promise.all([
        foundation.request("/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=2092&indicatorId=infraestructura-006", payload({ documentId: document.id })),
        remove(documents, plan.token),
      ]);
      if (deleted.status === 200) {
        assert.equal(attached.status, 404); assert.equal((await foundation.request(annual.downloadUrl)).status, 404);
      } else {
        assert.equal(deleted.status, 409, await deleted.text()); assert.equal(attached.status, 200);
        assert.equal((await foundation.request(document.downloadUrl)).status, 200); assert.equal((await foundation.request(annual.downloadUrl)).status, 200);
      }
    });
  });
}
