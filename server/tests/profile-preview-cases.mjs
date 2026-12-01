import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

export function registerProfilePreviewCases({ loginAs, readJson, getBaseUrl }) {
  describe("vistas de perfiles en solo lectura", { concurrency: 1 }, () => {
    let platform, foundation, school, admin, own, foreign, baseline;
    const cycle = "preview-profiles";
    const control = "/api/platform/profile-preview";
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const headers = (role, schoolId) => ({ "x-fni-preview-role": role, ...(schoolId ? { "x-fni-preview-school": schoolId } : {}) });
    const jsonBody = (body, method = "POST", extra = {}) => ({ method, headers: { "Content-Type": "application/json", ...extra }, body: JSON.stringify(body) });
    const workspace = (schoolId = "sch_1") => `/api/fni/workspace?schoolId=${schoolId}&cycleId=${cycle}`;
    async function json(client, path, options = {}) {
      const response = await client.request(path, options);
      assert.equal(response.status, 200, await response.clone().text());
      return readJson(response);
    }
    async function upload(schoolId, name) {
      const body = new FormData(); body.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      return json(foundation, `/api/fni/documents/upload?schoolId=${schoolId}&cycleId=${cycle}&indicatorId=infraestructura-001`, { method: "POST", body });
    }

    before(async () => {
      platform = await loginAs("ebravo@outlook.cl");
      foundation = await loginAs("pedro.letelier@beleneduca.cl");
      school = await loginAs("ppontillo@beleneduca.cl");
      admin = await loginAs("pablo.munoz@beleneduca.cl");
      const createdCycle = await foundation.request("/api/management/cycles", jsonBody({ id: cycle, name: "Prueba de vistas de perfiles" }));
      assert.equal(createdCycle.status, 201, await createdCycle.clone().text());
      own = await upload("sch_1", "Perfil Colegio A.pdf");
      foreign = await upload("sch_3", "Perfil Colegio B.pdf");
      baseline = await json(platform, workspace());
    });

    test("solo Plataforma puede abrir, cambiar y cerrar vistas", async () => {
      assert.equal((await fetch(getBaseUrl() + control)).status, 401);
      for (const client of [foundation, school, admin]) {
        for (const method of ["GET", "POST", "DELETE"]) assert.equal((await client.request(control, method === "POST" ? jsonBody({ role: "FUNDACION" }) : { method })).status, 403);
      }
      const options = await json(platform, control);
      assert.deepEqual(options.roles, ["FUNDACION", "ADMIN", "COLEGIO"]);
      assert.equal(options.demoEditingAvailable, false);
      assert.equal((await platform.request(control, jsonBody({ role: "ADMIN", allowChanges: true }))).status, 403);
      assert.equal((await platform.request(workspace(), { headers: { ...headers("COLEGIO", "sch_1"), "x-fni-preview-edit": "1" } })).status, 403);
      assert.ok(options.schools.some((row) => row.id === "sch_1"));
      assert.ok(options.schools.every((row) => !Object.hasOwn(row, "managerEmail")));
      for (const role of options.roles) {
        const selected = await json(platform, control, jsonBody({ role, schoolId: role === "COLEGIO" ? "sch_1" : null }));
        assert.equal(selected.role, role);
        assert.equal(selected.schoolId, role === "COLEGIO" ? "sch_1" : null);
      }
      assert.equal((await platform.request(control, { method: "DELETE" })).status, 204);
      assert.deepEqual((await json(platform, "/api/auth/me")).roles, ["PLATFORM_ADMIN"]);
    });

    test("rechaza suplantacion, perfiles invalidos y contextos ambiguos", async () => {
      for (const client of [foundation, school, admin]) assert.equal((await client.request("/api/schools", { headers: headers("ADMIN") })).status, 403);
      for (const selected of [{ role: "PLATFORM_ADMIN" }, { role: "unknown" }, { role: "COLEGIO" }, { role: "COLEGIO", schoolId: "missing-school" }, { role: "FUNDACION", schoolId: "sch_1" }]) {
        assert.equal((await platform.request(control, jsonBody(selected))).status, 400);
      }
      assert.equal((await platform.request("/api/schools", { headers: { "x-fni-preview-school": "sch_1" } })).status, 400);
      assert.equal((await platform.request("/api/schools?viewAsRole=ADMIN&viewAsRole=FUNDACION")).status, 400);
      assert.equal((await platform.request("/api/schools?viewAsRole=FUNDACION", { headers: headers("COLEGIO", "sch_1") })).status, 400);
    });

    test("Fundacion conserva sus vistas institucionales y no recibe administracion", async () => {
      const context = { headers: headers("FUNDACION") };
      assert.equal((await platform.request(`/api/foundation/schools?cycleId=${cycle}`, context)).status, 200);
      assert.equal((await platform.request(`/api/management/dashboard?cycleId=${cycle}`, context)).status, 200);
      const catalog = await json(platform, "/api/fni/document-catalog?q=Perfil%20Colegio", context);
      assert.ok(catalog.items.some((row) => row.file.id === own.id));
      assert.ok(catalog.items.some((row) => row.file.id === foreign.id));
      for (const path of ["/api/admin/users", "/api/admin/sessions", "/api/admin/audit"]) assert.equal((await platform.request(path, context)).status, 403);
      assert.equal((await platform.request(control, context)).status, 200);
    });

    test("Administrador ve sus herramientas con los limites del rol", async () => {
      const context = { headers: headers("ADMIN") };
      const users = await json(platform, "/api/admin/users", context);
      assert.ok(users.length);
      assert.ok(users.every((row) => row.roles.every((role) => role === "COLEGIO")));
      assert.equal((await platform.request("/api/admin/sessions", context)).status, 200);
      assert.equal((await platform.request("/api/admin/audit", context)).status, 200);
      assert.equal((await platform.request(control, context)).status, 200);
    });

    test("Colegio queda limitado al elegido incluso en PDF nativo y descargas conjuntas", async () => {
      const context = headers("COLEGIO", "sch_1");
      assert.deepEqual((await json(platform, "/api/schools", { headers: context })).map((row) => row.id), ["sch_1"]);
      assert.equal((await platform.request(workspace(), { headers: context })).status, 200);
      assert.equal((await platform.request(workspace("sch_3"), { headers: context })).status, 403);
      assert.equal((await platform.request("/api/fni/document-catalog", { headers: context })).status, 403);
      assert.equal((await platform.request("/api/fni/permanent-documents?schoolId=sch_3", { headers: context })).status, 403);
      const query = "?viewAsRole=COLEGIO&viewAsSchool=sch_1";
      const ownPdf = await platform.request(`/api/fni/documents/${own.id}/download${query}`);
      assert.equal(ownPdf.status, 200);
      assert.deepEqual(Buffer.from(await ownPdf.arrayBuffer()), pdf);
      assert.equal((await platform.request(`/api/fni/documents/${foreign.id}/download${query}`)).status, 403);
      const batch = await platform.request("/api/fni/documents/batch-download", jsonBody({ documents: [{ id: own.id, kind: "evidence" }] }, "POST", context));
      assert.equal(batch.status, 200);
      assert.deepEqual(Buffer.from(await batch.arrayBuffer()), pdf);
      assert.equal((await platform.request("/api/fni/documents/batch-download", jsonBody({ documents: [{ id: own.id, kind: "evidence" }, { id: foreign.id, kind: "evidence" }] }, "POST", context))).status, 403);
    });

    test("bloquea escrituras de todos los perfiles sin cambiar documentos, cuentas o contrasenas", async () => {
      const requests = [
        [`/api/fni/workspace/responses?schoolId=sch_1&cycleId=${cycle}`, "PUT", { responses: {} }],
        [`/api/fni/workspace/reviews?schoolId=sch_1&cycleId=${cycle}`, "PUT", { reviews: {} }],
        [`/api/fni/workspace/submission?schoolId=sch_1&cycleId=${cycle}`, "PUT", { status: "SUBMITTED" }],
        [`/api/fni/documents/upload?schoolId=sch_1&cycleId=${cycle}&indicatorId=infraestructura-001`, "POST", {}],
        [`/api/fni/documents/${own.id}`, "DELETE", {}],
        ["/api/fni/documents/restore", "POST", {}],
        ["/api/fni/document-catalog/delete-selected", "POST", {}],
        ["/api/admin/users", "POST", {}],
        ["/api/auth/change-password", "POST", {}],
        ["/auth/change-password", "POST", {}],
        ["/api/auth/password-recovery", "POST", { email: "preview.admin@beleneduca.cl" }],
      ];
      for (const role of ["FUNDACION", "ADMIN", "COLEGIO"]) for (const [path, method, body] of requests) {
        const response = await platform.request(path, jsonBody(body, method, headers(role, role === "COLEGIO" ? "sch_1" : null)));
        assert.equal(response.status, 403, `${role} ${method} ${path}`);
        assert.match((await readJson(response)).message, /solo lectura/);
      }
      const after = await json(platform, workspace());
      for (const key of ["responses", "reviews", "submission"]) assert.deepEqual(after[key], baseline[key]);
      assert.equal((await platform.request(`/api/fni/documents/${own.id}/download`)).status, 200);
      const viaQuery = await platform.request(`/api/fni/workspace/responses?schoolId=sch_1&cycleId=${cycle}&viewAsRole=FUNDACION`, jsonBody({ responses: {} }, "PUT"));
      assert.equal(viaQuery.status, 403);
    });

    test("las vistas concurrentes no alteran la sesion real ni comparten colegio", async () => {
      const results = await Promise.all(["sch_1", "sch_3"].map(async (schoolId) => {
        const ownContext = { headers: headers("COLEGIO", schoolId) };
        assert.deepEqual((await json(platform, "/api/schools", ownContext)).map((row) => row.id), [schoolId]);
        assert.equal((await platform.request(workspace(schoolId), ownContext)).status, 200);
        assert.equal((await platform.request(workspace(schoolId === "sch_1" ? "sch_3" : "sch_1"), ownContext)).status, 403);
        return json(platform, "/api/auth/me", ownContext);
      }));
      assert.ok(results.every((user) => user.email === "ebravo@outlook.cl" && user.roles.includes("PLATFORM_ADMIN")));
      assert.deepEqual((await json(platform, "/api/auth/me")).roles, ["PLATFORM_ADMIN"]);
    });

    test("registra la vista con el actor real y conserva permisos al volver", async () => {
      const audit = await json(platform, "/api/admin/audit");
      const opened = audit.find((event) => event.meta?.action === "PROFILE_PREVIEW_STARTED" && event.meta.role === "COLEGIO" && event.meta.schoolId === "sch_1");
      assert.ok(opened);
      assert.equal(opened.actorEmail, "ebravo@outlook.cl");
      assert.ok(opened.actorRoles.includes("PLATFORM_ADMIN"));
      assert.ok(audit.some((event) => event.meta?.action === "PROFILE_PREVIEW_ENDED"));
      const owner = (await json(platform, "/api/admin/users")).find((user) => user.email === "ebravo@outlook.cl");
      assert.deepEqual(owner.roles, ["PLATFORM_ADMIN"]);
      assert.equal(owner.schoolId, null);
    });
  });
}
