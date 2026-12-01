import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

export function registerDocumentRequirementCases({ loginAs, readJson, getBaseUrl, getLogs = () => "" }) {
  describe("No aplica documental con motivo", { concurrency: 1 }, () => {
    let school, foreign, foundation, platform, file;
    const cycleId = "2087";
    const raceCycle = "2088";
    const indicatorId = "infraestructura-001";
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const query = (cycle = cycleId, indicator = indicatorId) => `?schoolId=sch_1&cycleId=${cycle}&indicatorId=${indicator}`;
    const workspace = async (cycle = cycleId) => readJson(await school.request(`/api/fni/workspace?schoolId=sch_1&cycleId=${cycle}`));
    const current = async (cycle = cycleId) => (await workspace(cycle)).responses[indicatorId]?.documentRequirement ?? { notApplicable: false, reason: "", updatedAt: null };
    const update = (client, value, reason, expectedUpdatedAt, cycle = cycleId) => client.request("/api/fni/documents/requirement" + query(cycle), json("PUT", { notApplicable: value, reason, expectedUpdatedAt }));
    const set = async (value, reason, client = school) => {
      const response = await update(client, value, reason, (await current()).updatedAt);
      assert.equal(response.status, 200, await response.clone().text());
      return (await readJson(response)).documentRequirement;
    };
    function uploadForm(name) {
      const form = new FormData();
      form.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      return form;
    }
    before(async () => {
      school = await loginAs("ppontillo@beleneduca.cl");
      foreign = await loginAs("romina.correa@beleneduca.cl");
      foundation = await loginAs("pedro.letelier@beleneduca.cl");
      platform = await loginAs("ebravo@outlook.cl");
      for (const id of [cycleId, raceCycle]) assert.equal((await foundation.request("/api/management/cycles", json("POST", { id, name: `Ciclo No aplica ${id}` }))).status, 201);
    });

    test("valida motivo, tipo, indicador, sesion y acceso por colegio", async () => {
      const path = "/api/fni/documents/requirement" + query();
      const valid = { notApplicable: true, reason: "No corresponde a este colegio.", expectedUpdatedAt: null };
      assert.equal((await fetch(getBaseUrl() + path, json("PUT", valid))).status, 401);
      assert.equal((await foreign.request(path, json("PUT", valid))).status, 403);
      for (const invalid of [{ ...valid, reason: "  " }, { ...valid, reason: "x".repeat(1001) }, { ...valid, notApplicable: "true" }, { notApplicable: true, reason: "Sin version" }]) assert.equal((await school.request(path, json("PUT", invalid))).status, 400);
      assert.equal((await school.request("/api/fni/documents/requirement" + query(cycleId, "indicador-inexistente"), json("PUT", valid))).status, 404);
      assert.equal((await current()).notApplicable, false);
    });

    test("registra No aplica sin aprobar ni modificar respuestas y resiste guardados antiguos", async () => {
      const schools = async () => (await readJson(await foundation.request(`/api/foundation/schools?cycleId=${cycleId}`))).find((row) => row.id === "sch_1");
      const before = await schools();
      const requirement = await set(true, "  El colegio no imparte esta modalidad educativa.  ");
      assert.equal(requirement.reason, "El colegio no imparte esta modalidad educativa.");
      assert.ok(requirement.updatedByName);
      const snapshot = await workspace();
      assert.deepEqual(snapshot.responses[indicatorId].answers, {});
      assert.equal(snapshot.reviews[indicatorId], undefined);
      const after = await schools();
      assert.equal(after.missingEvidenceCount, before.missingEvidenceCount - 1);
      assert.equal(after.completionPct, before.completionPct);
      const answers = { hasDocument: "NO", isUpdated: "NA" };
      const saved = await school.request(`/api/fni/workspace/responses?schoolId=sch_1&cycleId=${cycleId}`, json("PUT", { responses: {
        [indicatorId]: { answers, comments: "Contexto del formulario", documentRef: "Referencia física", documentRequirement: { notApplicable: false, reason: "dato antiguo" } },
        "infraestructura-002": { answers: {}, comments: "", documentRef: "", documentRequirement: { notApplicable: true, reason: "Intento de saltar validacion" } },
      } }));
      assert.equal(saved.status, 204);
      const result = await workspace();
      assert.deepEqual(result.responses[indicatorId].answers, answers);
      assert.equal(result.responses[indicatorId].documentRef, "Referencia física");
      assert.equal(result.responses[indicatorId].comments, "Contexto del formulario");
      assert.deepEqual(result.responses[indicatorId].documentRequirement, requirement);
      assert.equal(result.responses["infraestructura-002"].documentRequirement?.notApplicable ?? false, false);
      const events = await readJson(await platform.request("/api/admin/audit"));
      assert.ok(events.some((event) => event.meta?.action === "DOCUMENT_REQUIREMENT_CHANGED" && event.meta.cycleId === cycleId && event.meta.documentRequirement?.reason === requirement.reason && !event.meta.previous.notApplicable));
    });

    test("evita PDF activos con No aplica y protege carga, vinculo y restauracion", async () => {
      await set(false, "");
      const uploaded = await school.request("/api/fni/documents/upload" + query(), { method: "POST", body: uploadForm("Documento para regla No aplica.pdf") });
      assert.equal(uploaded.status, 200);
      file = await readJson(uploaded);
      const unchanged = await current();
      assert.equal((await update(school, true, "No corresponde", unchanged.updatedAt)).status, 409);
      assert.equal((await school.request(file.downloadUrl)).status, 200);
      assert.equal((await school.request(`/api/fni/documents/${file.id}`, { method: "DELETE" })).status, 204);
      await set(true, "El documento no corresponde a esta modalidad.");
      assert.equal((await school.request("/api/fni/documents/upload" + query(), { method: "POST", body: uploadForm("No debe crearse.pdf") })).status, 409);
      const permanentForm = uploadForm("Permanente sin vincular.pdf");
      permanentForm.set("category", "reconocimiento-oficial");
      const permanent = await readJson(await foundation.request("/api/fni/permanent-documents?schoolId=sch_1", { method: "POST", body: permanentForm }));
      assert.equal((await school.request("/api/fni/documents/link-permanent" + query(), json("POST", { documentId: permanent.id }))).status, 409);
      const trash = await readJson(await school.request("/api/fni/documents/trash?schoolId=sch_1"));
      const item = trash.items.find((row) => row.id === file.id);
      assert.equal(item.canRestore, false);
      assert.match(item.blockedReason, /No aplica/);
      assert.equal((await school.request("/api/fni/documents/restore", json("POST", { id: item.id, kind: item.kind, deletedAt: item.deletedAt }))).status, 409);
      assert.equal((await workspace()).responses[indicatorId].files.length, 0);
      await set(false, "");
      assert.equal((await school.request("/api/fni/documents/restore", json("POST", { id: item.id, kind: item.kind, deletedAt: item.deletedAt }))).status, 200);
      assert.equal((await current()).reason, "");
    });

    test("rechaza ediciones concurrentes del motivo sin sobrescribir el guardado valido", async () => {
      assert.equal((await school.request(`/api/fni/documents/${file.id}`, { method: "DELETE" })).status, 204);
      const previous = await current();
      const responses = await Promise.all([update(school, true, "Primer motivo de prueba", previous.updatedAt), update(school, true, "Segundo motivo de prueba", previous.updatedAt)]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409], getLogs().slice(-5000));
      const winner = await readJson(responses.find((response) => response.status === 200));
      assert.deepEqual(await current(), winner.documentRequirement);
      assert.equal((await update(school, false, "", previous.updatedAt)).status, 409);
    });

    test("respeta envio y cierre y no arrastra la marca a otro ciclo", async () => {
      const submission = (status) => json("PUT", { submission: { status } });
      assert.equal((await school.request(`/api/fni/workspace/submission?schoolId=sch_1&cycleId=${cycleId}`, submission("enviado"))).status, 204);
      assert.equal((await update(school, false, "", (await current()).updatedAt)).status, 409);
      const changed = await set(true, "Motivo revisado por Fundación.", foundation);
      assert.equal((await foundation.request(`/api/management/cycles/${cycleId}/close`, { method: "POST" })).status, 200);
      assert.equal((await update(foundation, false, "", changed.updatedAt)).status, 409);
      assert.deepEqual(await current(), changed);
      assert.equal((await current(raceCycle)).notApplicable, false);
    });

    test("serializa marcar No aplica y subir PDF en el mismo indicador", async () => {
      const results = await Promise.all([
        update(school, true, "No corresponde a este ciclo de prueba.", null, raceCycle),
        school.request("/api/fni/documents/upload" + query(raceCycle), { method: "POST", body: uploadForm("Carga concurrente.pdf") }),
      ]);
      assert.ok((results[0].status === 200 && results[1].status === 409) || (results[0].status === 409 && results[1].status === 200), JSON.stringify(results.map((response) => response.status)) + getLogs().slice(-5000));
      const response = (await workspace(raceCycle)).responses[indicatorId];
      assert.ok(!(response.documentRequirement?.notApplicable && response.files.length));
    });
  });
}
