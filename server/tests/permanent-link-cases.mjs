import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { before, describe, test } from "node:test";

export function registerPermanentLinkCases({ loginAs, readJson, getBaseUrl, getDataDir }) {
  describe("permanentes compartidos entre indicadores del mismo colegio", { concurrency: 1 }, () => {
    const cycle = "2084", history = "2085", protectedCycle = "2086";
    const first = "infraestructura-003", second = "temas-acad-micos-001";
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    let school, foreign, foundation, platform, pie, sep, foreignDocument, annual, firstUse, secondUse, historicalUse, latest;
    const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const query = (indicator = first, cycleId = cycle) => `?schoolId=sch_1&cycleId=${cycleId}&indicatorId=${indicator}`;
    const workspace = async (cycleId = cycle) => readJson(await school.request(`/api/fni/workspace?schoolId=sch_1&cycleId=${cycleId}`));
    const files = async (indicator = first, cycleId = cycle) => (await workspace(cycleId)).responses[indicator]?.files ?? [];
    const attach = (document, indicator = first, cycleId = cycle, client = school) => client.request("/api/fni/documents/link-permanent" + query(indicator, cycleId), json("POST", { documentId: document.id }));
    async function link(document, indicator = first, cycleId = cycle, client = school) {
      const response = await attach(document, indicator, cycleId, client);
      assert.equal(response.status, 200, await response.clone().text());
      return (await readJson(response)).files.find((file) => file.permanentDocumentId === document.id);
    }
    function form(name) {
      const body = new FormData();
      body.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      return body;
    }
    async function upload(name, category, schoolId = "sch_1", supersedesId) {
      const body = form(name);
      body.set("category", category);
      if (supersedesId) body.set("supersedesId", supersedesId);
      const response = await foundation.request(`/api/fni/permanent-documents?schoolId=${schoolId}`, { method: "POST", body });
      assert.equal(response.status, 200, await response.clone().text());
      return readJson(response);
    }
    const preview = async (document) => {
      const response = await foundation.request("/api/fni/permanent-documents/delete-preview?schoolId=sch_1", json("POST", { documentIds: [document.id] }));
      assert.equal(response.status, 200, await response.clone().text());
      return readJson(response);
    };
    const erase = (plan) => foundation.request("/api/fni/permanent-documents/delete-selected?schoolId=sch_1", json("POST", { documentIds: plan.documents.map((item) => item.id), token: plan.token }));
    before(async () => {
      school = await loginAs("ppontillo@beleneduca.cl");
      foreign = await loginAs("romina.correa@beleneduca.cl");
      foundation = await loginAs("pedro.letelier@beleneduca.cl");
      platform = await loginAs("ebravo@outlook.cl");
      for (const id of [cycle, history, protectedCycle]) assert.equal((await foundation.request("/api/management/cycles", json("POST", { id, name: `Ciclo de vinculación ${id}` }))).status, 201);
      pie = await upload("Convenio PIE compartido.pdf", "convenio-pie");
      sep = await upload("Convenio SEP compartido.pdf", "convenio-sep");
      foreignDocument = await upload("Documento exclusivo de otro colegio.pdf", "convenio-pie", "sch_3");
      const response = await school.request("/api/fni/documents/upload" + query(), { method: "POST", body: form("Anexo del ciclo.pdf") });
      assert.equal(response.status, 200);
      annual = await readJson(response);
    });

    test("reutiliza categorias sin indicador fijo, combina PDF y no duplica archivos fisicos", async () => {
      const directory = path.join(getDataDir(), "documents", "evidence");
      const before = (await readdir(directory)).sort();
      firstUse = await link(pie);
      secondUse = await link(pie, second);
      await link(sep);
      await link(sep, second);
      historicalUse = await link(pie, first, history);
      await link(sep, first, history);
      assert.deepEqual((await readdir(directory)).sort(), before);
      assert.notEqual(firstUse.id, secondUse.id);
      assert.equal(firstUse.source, "permanent");
      assert.equal(firstUse.name, pie.name);
      assert.equal((await files()).length, 3);
      assert.deepEqual(new Set((await files()).map((file) => file.source)), new Set(["cycle", "permanent"]));
      const library = await readJson(await school.request("/api/fni/permanent-documents?schoolId=sch_1"));
      assert.equal(library.filter((document) => document.id === pie.id).length, 1);
      for (const use of [firstUse, secondUse, historicalUse]) {
        const download = await school.request(use.downloadUrl);
        assert.equal(download.status, 200);
        assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);
      }
    });

    test("valida sesion, colegio, indicador y documento al ampliar los vinculos", async () => {
      const body = json("POST", { documentId: pie.id });
      assert.equal((await fetch(getBaseUrl() + "/api/fni/documents/link-permanent" + query(), body)).status, 401);
      assert.equal((await attach(pie, first, cycle, foreign)).status, 403);
      assert.equal((await attach(foreignDocument)).status, 404);
      assert.equal((await attach(pie, "indicador-inexistente")).status, 404);
      assert.equal((await attach({ id: "documento-inexistente" })).status, 404);
      assert.equal((await school.request("/api/fni/documents/link-permanent" + query(), json("POST", {}))).status, 400);
      assert.equal((await files()).length, 3);
    });

    test("mantiene No aplica, envio escolar y ciclos cerrados en otros indicadores", async () => {
      const requirementPath = "/api/fni/documents/requirement" + query(first, protectedCycle);
      const marked = await school.request(requirementPath, json("PUT", { notApplicable: true, reason: "Este documento no corresponde al colegio.", expectedUpdatedAt: null }));
      assert.equal(marked.status, 200);
      const { documentRequirement } = await readJson(marked);
      assert.equal((await attach(pie, first, protectedCycle)).status, 409);
      assert.equal((await school.request(requirementPath, json("PUT", { notApplicable: false, reason: "", expectedUpdatedAt: documentRequirement.updatedAt }))).status, 200);
      const use = await link(pie, first, protectedCycle);
      assert.equal((await school.request(`/api/fni/workspace/submission?schoolId=sch_1&cycleId=${protectedCycle}`, json("PUT", { submission: { status: "enviado" } }))).status, 204);
      assert.equal((await attach(pie, second, protectedCycle)).status, 409);
      await link(pie, second, protectedCycle, foundation);
      assert.equal((await foundation.request(`/api/management/cycles/${protectedCycle}/close`, { method: "POST" })).status, 200);
      assert.equal((await attach(pie, "infraestructura-004", protectedCycle, foundation)).status, 409);
      assert.equal((await school.request(use.downloadUrl)).status, 200);
    });

    test("fija versiones historicas y hace idempotentes las vinculaciones simultaneas", async () => {
      assert.equal((await foundation.request(`/api/management/cycles/${history}/close`, { method: "POST" })).status, 200);
      latest = await upload("Convenio PIE actualizado.pdf", "convenio-pie", "sch_1", pie.id);
      assert.equal((await attach(pie, "infraestructura-004")).status, 404);
      for (const [cycleId, use] of [[cycle, firstUse], [history, historicalUse]]) {
        assert.equal((await files(first, cycleId)).find((file) => file.id === use.id).permanentDocumentId, pie.id);
        const response = await school.request(use.downloadUrl);
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), pdf);
      }
      const repeated = await Promise.all([attach(latest, "infraestructura-004"), attach(latest, "infraestructura-004")]);
      assert.deepEqual(repeated.map((response) => response.status), [200, 200]);
      const results = await Promise.all(repeated.map(readJson));
      assert.equal(results[0].files[0].id, results[1].files[0].id);
      assert.equal((await files("infraestructura-004")).length, 1);
      const events = await readJson(await platform.request("/api/admin/audit"));
      assert.equal(events.filter((event) => event.meta?.action === "PERMANENT_DOCUMENT_LINKED" && event.meta.permanentDocumentId === latest.id && event.meta.cycleId === cycle).length, 1);
    });

    test("desvincula un uso sin perder los otros y elimina todos los usos abiertos de biblioteca", async () => {
      assert.equal((await school.request(`/api/fni/documents/${firstUse.id}`, { method: "DELETE" })).status, 204);
      assert.ok(!(await files()).some((file) => file.id === firstUse.id));
      for (const item of [pie, secondUse, historicalUse]) assert.equal((await school.request(item.downloadUrl)).status, 200);
      const plan = await preview(sep);
      assert.equal(plan.removedUses, 2);
      assert.equal(plan.preservedUses, 1);
      assert.equal(plan.documents[0].uses.length, 3);
      const closedSep = (await files(first, history)).find((file) => file.permanentDocumentId === sep.id);
      const removed = await erase(plan);
      assert.equal(removed.status, 200, await removed.clone().text());
      for (const indicator of [first, second]) assert.ok(!(await files(indicator)).some((file) => file.permanentDocumentId === sep.id));
      assert.equal((await attach(sep, "infraestructura-005")).status, 404);
      assert.equal((await school.request(closedSep.downloadUrl)).status, 200);
      for (const item of [annual, secondUse, historicalUse]) assert.equal((await school.request(item.downloadUrl)).status, 200);
    });

    test("serializa eliminar un permanente y vincularlo a un indicador sin relacion fija", async () => {
      const document = await upload("Constitución para vinculación simultánea.pdf", "constitucion-sostenedor");
      const plan = await preview(document);
      const [removed, attached] = await Promise.all([erase(plan), attach(document, second)]);
      assert.ok((removed.status === 200 && attached.status === 404) || (removed.status === 409 && attached.status === 200), `Eliminación ${removed.status}, vínculo ${attached.status}`);
      const use = (await files(second)).find((file) => file.permanentDocumentId === document.id);
      if (attached.status === 200) {
        assert.ok(use);
        assert.equal((await school.request(use.downloadUrl)).status, 200);
      } else assert.equal(use, undefined);
    });
  });
}
