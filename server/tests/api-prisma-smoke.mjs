import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registerDocumentBatchCases } from "./document-batch-cases.mjs";
import { registerPermanentDeletionCases } from "./permanent-deletion-cases.mjs";
import { registerDocumentRecoveryCases } from "./document-recovery-cases.mjs";
import { registerDocumentRequirementCases } from "./document-requirement-cases.mjs";
import { registerPermanentLinkCases } from "./permanent-link-cases.mjs";
import { registerDocumentCatalogCases } from "./document-catalog-cases.mjs";
import { registerProfilePreviewCases } from "./profile-preview-cases.mjs";
import { registerPasswordSecurityCases } from "./password-security-cases.mjs";
import { registerConsoleRecoveryCases } from "./console-recovery-cases.mjs";
import { registerDocumentAuditCases } from "./document-audit-cases.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(__dirname, "..", "..");

let apiProcess = null;
let baseUrl = "";
let capturedLogs = "";
let testDataDir = "";

function appendLog(chunk) {
  capturedLogs += chunk.toString("utf8");
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("No se pudo resolver un puerto libre.")));
        return;
      }

      const { port } = address;
      server.close((closeError) => {
        if (closeError) {
          reject(closeError);
          return;
        }

        resolve(port);
      });
    });
  });
}

async function waitForServer(url, timeoutMs = 12_000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(`${url}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // seguimos esperando el arranque
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  throw new Error(`La API Prisma no estuvo lista a tiempo.\n\nLogs:\n${capturedLogs}`);
}

function extractCookie(response) {
  const headerValue =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()[0]
      : response.headers.get("set-cookie");

  if (!headerValue) {
    throw new Error("La respuesta no incluyo cookie de sesion.");
  }

  return headerValue.split(";")[0];
}

class SessionClient {
  constructor(cookie) {
    this.cookie = cookie;
  }

  async request(pathname, options = {}) {
    const headers = new Headers(options.headers ?? {});
    headers.set("Cookie", this.cookie);

    return fetch(`${baseUrl}${pathname}`, {
      ...options,
      headers,
    });
  }
}

async function loginAs(email, password = "demo") {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  assert.equal(response.status, 200, `No se pudo iniciar sesion con ${email}`);
  return new SessionClient(extractCookie(response));
}

async function readJson(response) {
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}

describe("API backend Prisma smoke", { concurrency: 1 }, () => {
  before(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    testDataDir = await mkdtemp(path.join(workspaceRoot, "server", ".test-data-"));

    apiProcess = spawn(process.execPath, ["server/api-server.mjs"], {
      cwd: workspaceRoot,
      env: {
        ...process.env,
        FNI_API_STORAGE: "prisma",
        FNI_API_PORT: String(port),
        FNI_API_DATA_DIR: testDataDir,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    apiProcess.stdout.on("data", appendLog);
    apiProcess.stderr.on("data", appendLog);

    await waitForServer(baseUrl);
  });

  after(async () => {
    if (apiProcess && !apiProcess.killed) {
      apiProcess.kill("SIGTERM");
      await new Promise((resolve) => {
        apiProcess.once("exit", resolve);
      });
    }
    if (testDataDir) await rm(testDataDir, { recursive: true, force: true });
  });

  test("health expone storage prisma", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);

    const payload = await readJson(response);
    assert.equal(payload.storage.mode, "prisma");
  });

  test("solicitud de recuperacion queda registrada en Prisma", async () => {
    const recoveryResponse = await fetch(`${baseUrl}/api/auth/password-recovery`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "ebravo@outlook.cl",
        message: "Perdi el acceso a mi cuenta.",
      }),
    });

    assert.equal(recoveryResponse.status, 200);

    const recoveryPayload = await readJson(recoveryResponse);
    assert.equal(recoveryPayload.ok, true);
    assert.equal(recoveryPayload.status, "PENDING");
    assert.equal(recoveryPayload.requesterEmail, "ebravo@outlook.cl");

    const admin = await loginAs("ebravo@outlook.cl");
    const auditResponse = await admin.request("/api/admin/audit");
    assert.equal(auditResponse.status, 200);

    const auditEvents = await readJson(auditResponse);
    assert.ok(
      auditEvents.some(
        (event) =>
          event.meta?.action === "PASSWORD_RECOVERY_REQUESTED" &&
          event.meta?.requesterEmail === "ebravo@outlook.cl"
      )
    );

    const resolveResponse = await admin.request("/api/admin/audit/password-recovery/resolve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requesterEmail: "ebravo@outlook.cl",
      }),
    });

    assert.equal(resolveResponse.status, 204);

    const auditAfterResolveResponse = await admin.request("/api/admin/audit");
    assert.equal(auditAfterResolveResponse.status, 200);

    const auditAfterResolve = await readJson(auditAfterResolveResponse);
    const latestRecoveryEvent = auditAfterResolve
      .filter(
        (event) =>
          event.meta?.requesterEmail === "ebravo@outlook.cl" &&
          (event.meta?.action === "PASSWORD_RECOVERY_REQUESTED" ||
            event.meta?.action === "PASSWORD_RECOVERY_RESOLVED")
      )
      .sort((left, right) => {
        const leftDate = left.at ? new Date(left.at).getTime() : 0;
        const rightDate = right.at ? new Date(right.at).getTime() : 0;
        return rightDate - leftDate;
      })[0];

    assert.equal(latestRecoveryEvent?.meta?.action, "PASSWORD_RECOVERY_RESOLVED");
    assert.equal(latestRecoveryEvent?.meta?.status, "RESOLVED");
  });

  test("ready expone estado operativo de Prisma", async () => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 200);
    assert.ok(response.headers.get("x-request-id"));

    const payload = await readJson(response);
    assert.equal(payload.ok, true);
    assert.equal(payload.storage.mode, "prisma");
    assert.equal(payload.storage.readiness.mode, "prisma");
    assert.equal(payload.documents.ok, true);
  });

  test("rechaza archivos que no sean PDF en Prisma", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");
    const formData = new FormData();

    formData.set(
      "file",
      new Blob([Buffer.from("Este no es un PDF")], { type: "text/plain" }),
      "evidencia.txt"
    );

    const uploadResponse = await school.request(
      "/api/fni/documents/upload?schoolId=sch_1&cycleId=2026&indicatorId=ind_doc_test",
      {
        method: "POST",
        body: formData,
      }
    );

    assert.equal(uploadResponse.status, 400);
    assert.match(await uploadResponse.text(), /Solo se permiten archivos PDF/i);
  });

  test("Prisma conserva adjuntos individuales y la versión permanente de cada ciclo", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");
    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const admin = await loginAs("ebravo@outlook.cl");
    const indicatorId = "infraestructura-001";
    const newCycleId = `qa-${randomUUID().slice(0, 8)}`;
    const ref = (cycleId) => `schoolId=sch_1&cycleId=${cycleId}`;
    const workspaceUrl = (cycleId) => `/api/fni/workspace?${ref(cycleId)}`;
    const uploadUrl = (cycleId, id = indicatorId) => `/api/fni/documents/upload?${ref(cycleId)}&indicatorId=${id}`;
    const linkUrl = (cycleId) => `/api/fni/documents/link-permanent?${ref(cycleId)}&indicatorId=${indicatorId}`;
    const permanentUrl = "/api/fni/permanent-documents?schoolId=sch_1";
    const pdf = (name) => Buffer.from(`%PDF-1.4\n% ${name}\n%%EOF`);
    const form = (name, fields = {}, bytes = pdf(name)) => {
      const data = new FormData();
      data.set("file", new Blob([bytes], { type: "application/pdf" }), name);
      for (const [key, value] of Object.entries(fields)) data.set(key, value);
      return data;
    };
    const postJson = (client, url, payload, method = "POST") => client.request(url, {
      method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const get = async (response) => {
      assert.equal(response.status, 200, `Unexpected response: ${await response.clone().text()}`);
      return readJson(response);
    };

    const uploads = await Promise.all(["evidencia.pdf", "evidencia.pdf"].map((name, index) =>
      school.request(uploadUrl("2026"), { method: "POST", body: form(name, { uploadKey: `parallel-${index}` }) })
    ));
    const [first, second] = await Promise.all(uploads.map(get));
    assert.notEqual(first.id, second.id);
    const repeated = await get(await school.request(uploadUrl("2026"), {
      method: "POST", body: form("evidencia.pdf", { uploadKey: "parallel-0" }),
    }));
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.files.length, 2);
    const failedReplacement = await school.request(uploadUrl("2026"), {
      method: "POST",
      body: form("invalido.pdf", { replaceDocumentId: first.id }, Buffer.from("invalido")),
    });
    assert.equal(failedReplacement.status, 400);
    const oldDownload = await school.request(first.downloadUrl);
    assert.equal(oldDownload.status, 200);
    assert.deepEqual(Buffer.from(await oldDownload.arrayBuffer()), pdf("evidencia.pdf"));
    const differentIndicator = await school.request(uploadUrl("2026", "infraestructura-002"), {
      method: "POST", body: form("otra-evidencia.pdf", { replaceDocumentId: first.id }),
    });
    assert.equal(differentIndicator.status, 409);
    assert.equal((await school.request(first.downloadUrl)).status, 200);

    assert.equal((await postJson(school, `/api/fni/workspace/responses?${ref("2026")}`, {
      responses: { [indicatorId]: { answers: { hasDocument: "SI" }, comments: "Comentario", files: [], file: null } },
    }, "PUT")).status, 204);
    const replaced = await get(await school.request(uploadUrl("2026"), {
      method: "POST", body: form("evidencia-corregida.pdf", { replaceDocumentId: first.id }),
    }));
    assert.deepEqual(new Set(replaced.files.map((row) => row.id)), new Set([second.id, replaced.id]));
    assert.equal((await school.request(first.downloadUrl)).status, 404);
    const removed = await get(await school.request(`/api/fni/documents/${second.id}?includeFiles=true`, { method: "DELETE" }));
    assert.deepEqual(removed.files.map((row) => row.id), [replaced.id]);
    assert.equal((await get(await school.request(workspaceUrl("2026")))).responses[indicatorId].comments, "Comentario");

    const permanentFields = { category: "reconocimiento-oficial" };
    assert.equal((await school.request(permanentUrl, {
      method: "POST", body: form("REX.pdf", permanentFields),
    })).status, 403);
    assert.equal((await school.request("/api/fni/permanent-documents?schoolId=sch_2")).status, 403);
    assert.equal((await foundation.request(permanentUrl, {
      method: "POST", body: form("antecedentes.pdf", { category: "antecedentes-personal" }),
    })).status, 400);

    const original = await get(await foundation.request(permanentUrl, {
      method: "POST", body: form("REX original.pdf", permanentFields),
    }));
    const amendment = await get(await admin.request(permanentUrl, {
      method: "POST", body: form("REX modificatoria.pdf", permanentFields),
    }));
    const otherSchool = await get(await foundation.request("/api/fni/permanent-documents?schoolId=sch_2", {
      method: "POST", body: form("Otra REX.pdf", permanentFields),
    }));
    assert.equal((await school.request(otherSchool.downloadUrl)).status, 403);
    assert.equal((await postJson(school, linkUrl("2026"), { documentId: otherSchool.id })).status, 404);
    const linked = await get(await postJson(school, linkUrl("2026"), { documentId: original.id }));
    assert.deepEqual((await get(await postJson(school, linkUrl("2026"), { documentId: original.id }))).files, linked.files);
    const historical = linked.files.find((row) => row.permanentDocumentId === original.id);
    assert.ok(historical?.downloadUrl);

    const newCycle = await postJson(foundation, "/api/management/cycles", { id: newCycleId, name: "Ciclo de prueba" });
    assert.equal(newCycle.status, 201);
    const reused = await get(await postJson(school, linkUrl(newCycleId), { documentId: original.id }));
    assert.equal(reused.files[0].permanentDocumentId, original.id);
    assert.notEqual(reused.files[0].id, historical.id);
    assert.equal((await school.request(`/api/fni/documents/${reused.files[0].id}`, { method: "DELETE" })).status, 204);

    assert.equal((await postJson(school, `/api/fni/workspace/submission?${ref("2026")}`, {
      submission: { status: "enviado" },
    }, "PUT")).status, 204);
    assert.equal((await school.request(`/api/fni/documents/${replaced.id}`, { method: "DELETE" })).status, 409);
    assert.equal((await foundation.request("/api/management/cycles/2026/close", { method: "POST" })).status, 200);
    assert.equal((await foundation.request(`/api/fni/documents/${historical.id}`, { method: "DELETE" })).status, 409);

    const newVersion = await get(await foundation.request(permanentUrl, {
      method: "POST", body: form("REX actualizada.pdf", { ...permanentFields, supersedesId: original.id }),
    }));
    const library = await get(await school.request(permanentUrl));
    assert.equal(library.find((row) => row.id === original.id).isCurrent, false);
    assert.equal(library.find((row) => row.id === newVersion.id).isCurrent, true);
    assert.equal(library.find((row) => row.id === amendment.id).isCurrent, true);
    const closedWorkspace = await get(await school.request(workspaceUrl("2026")));
    assert.deepEqual(closedWorkspace.responses[indicatorId].files, linked.files);
    const historicalPdf = await school.request(historical.downloadUrl);
    assert.equal(historicalPdf.status, 200);
    assert.deepEqual(Buffer.from(await historicalPdf.arrayBuffer()), pdf("REX original.pdf"));

    assert.equal((await postJson(school, linkUrl(newCycleId), { documentId: original.id })).status, 404);
    const nextCycleLinks = await Promise.all([newVersion, amendment].map((document) =>
      postJson(school, linkUrl(newCycleId), { documentId: document.id })
    ));
    assert.equal(nextCycleLinks[0].status, 200);
    assert.equal(nextCycleLinks[1].status, 200);
    const current = await get(await school.request(workspaceUrl(newCycleId)));
    const currentFiles = current.responses[indicatorId].files;
    assert.deepEqual(new Set(currentFiles.map((file) => file.permanentDocumentId)), new Set([newVersion.id, amendment.id]));
    const versionLink = currentFiles.find((file) => file.permanentDocumentId === newVersion.id);
    assert.equal((await school.request(`/api/fni/documents/${versionLink.id}`, { method: "DELETE" })).status, 204);
    assert.equal((await school.request(newVersion.downloadUrl)).status, 200);
    assert.equal((await admin.request("/api/management/cycles/2026/reopen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Restaurar el ciclo tras la prueba de evidencias" }),
    })).status, 200);
    assert.equal((await postJson(school, `/api/fni/workspace/submission?${ref("2026")}`, {
      submission: { status: "borrador" },
    }, "PUT")).status, 204);
  });

  test("plataforma gestiona administradores y Admin solo gestiona cuentas de colegio", async () => {
    const platform = await loginAs("ebravo@outlook.cl");
    const admin = await loginAs("pablo.munoz@beleneduca.cl");
    const users = await readJson(await platform.request("/api/admin/users"));
    const owner = users.find((user) => user.email === "ebravo@outlook.cl");
    const schoolUser = users.find((user) => user.roles.includes("COLEGIO"));
    const restrictedUsers = await readJson(await admin.request("/api/admin/users"));
    assert.ok(restrictedUsers.length > 0);
    assert.ok(restrictedUsers.every((user) => user.roles.every((role) => role === "COLEGIO")));

    const mutate = (client, pathname, body, method = "POST") => client.request(pathname, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const ownerUrl = "/api/admin/users/" + owner.id;
    assert.equal((await mutate(admin, ownerUrl, {
      ...owner, roles: ["COLEGIO"], schoolId: schoolUser.schoolId,
    }, "PUT")).status, 403);
    assert.equal((await mutate(admin, ownerUrl + "/reset-password", {
      password: "No-autorizada-123",
    })).status, 403);
    assert.equal((await mutate(admin, "/api/admin/users", {
      name: "Intento de elevación",
      email: "sin-permiso-" + randomUUID() + "@demo.cl",
      roles: ["PLATFORM_ADMIN"],
      status: "ACTIVE",
      schoolId: null,
      password: "No-autorizada-123",
    })).status, 403);
    assert.equal((await mutate(platform, ownerUrl, {
      ...owner, status: "DISABLED",
    }, "PUT")).status, 400);

    const staffResponse = await mutate(platform, "/api/admin/users", {
      name: "Administrador de prueba",
      email: "admin-permisos-" + randomUUID() + "@demo.cl",
      roles: ["ADMIN"],
      status: "ACTIVE",
      schoolId: null,
      password: "Prueba-Administrador-123",
    });
    assert.equal(staffResponse.status, 201);
    const staff = await readJson(staffResponse);
    const promotedResponse = await mutate(platform, "/api/admin/users/" + staff.id, {
      ...staff, roles: ["PLATFORM_ADMIN"],
    }, "PUT");
    assert.equal(promotedResponse.status, 200);
    assert.deepEqual((await readJson(promotedResponse)).roles, ["PLATFORM_ADMIN"]);

    const accountResponse = await mutate(admin, "/api/admin/users", {
      name: "Cuenta de colegio de prueba",
      email: "colegio-permisos-" + randomUUID() + "@demo.cl",
      roles: ["COLEGIO"],
      status: "ACTIVE",
      schoolId: schoolUser.schoolId,
      password: "Prueba-Colegio-123",
    });
    assert.equal(accountResponse.status, 201);
    const account = await readJson(accountResponse);
    assert.equal((await mutate(admin, "/api/admin/users/" + account.id, {
      ...account, roles: ["PLATFORM_ADMIN"], schoolId: null,
    }, "PUT")).status, 403);
    assert.equal((await mutate(admin, "/api/admin/users/" + account.id, {
      ...account, status: "DISABLED",
    }, "PUT")).status, 200);
    assert.equal((await mutate(platform, "/api/admin/users/" + staff.id, {
      ...staff, roles: ["ADMIN"], status: "DISABLED",
    }, "PUT")).status, 200);
  });

  test("admin puede autenticarse y ver usuarios", async () => {
    const admin = await loginAs("ebravo@outlook.cl");

    const meResponse = await admin.request("/api/auth/me");
    assert.equal(meResponse.status, 200);

    const me = await readJson(meResponse);
    assert.equal(me.email, "ebravo@outlook.cl");
    assert.ok(me.roles.includes("PLATFORM_ADMIN"));

    const usersResponse = await admin.request("/api/admin/users");
    assert.equal(usersResponse.status, 200);

    const users = await readJson(usersResponse);
    assert.ok(Array.isArray(users));
    assert.ok(users.some((user) => user.email === "ebravo@outlook.cl"));
    assert.ok(users.some((user) => user.email === "pedro.letelier@beleneduca.cl"));
    assert.ok(users.some((user) => user.email === "ppontillo@beleneduca.cl"));

    const cyclesResponse = await admin.request("/api/cycles");
    assert.equal(cyclesResponse.status, 200);

    const cycles = await readJson(cyclesResponse);
    assert.ok(Array.isArray(cycles));
    assert.ok(cycles.some((cycle) => typeof cycle.isClosed === "boolean"));

    const auditResponse = await admin.request("/api/admin/audit");
    assert.equal(auditResponse.status, 200);

    const auditEvents = await readJson(auditResponse);
    assert.ok(Array.isArray(auditEvents));
  });

  test("fundacion y colegio respetan permisos en Prisma", async () => {
    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const foundationSchoolsResponse = await foundation.request("/api/foundation/schools?cycleId=2026");
    assert.equal(foundationSchoolsResponse.status, 200);

    const foundationSchools = await readJson(foundationSchoolsResponse);
    assert.ok(Array.isArray(foundationSchools));
    assert.ok(foundationSchools.length >= 12);

    const school = await loginAs("ppontillo@beleneduca.cl");
    const ownWorkspaceResponse = await school.request("/api/fni/workspace?schoolId=sch_1&cycleId=2026");
    assert.equal(ownWorkspaceResponse.status, 200);

    const otherWorkspaceResponse = await school.request("/api/fni/workspace?schoolId=sch_2&cycleId=2026");
    assert.equal(otherWorkspaceResponse.status, 403);

    const adminUsersResponse = await school.request("/api/admin/users");
    assert.equal(adminUsersResponse.status, 403);
  });

  test("solo admin puede editar indicadores en Prisma", async () => {
    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const foundationUpdateResponse = await foundation.request("/api/indicators/asistencia-001", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "No deberia actualizarse",
        order: 99,
        status: "inactive",
      }),
    });
    assert.equal(foundationUpdateResponse.status, 403);

    const admin = await loginAs("ebravo@outlook.cl");
    const originalResponse = await admin.request("/api/indicators/asistencia-001");
    assert.equal(originalResponse.status, 200);
    const originalIndicator = await readJson(originalResponse);

    try {
      const updateResponse = await admin.request("/api/indicators/asistencia-001", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Asistencia - indicador editado",
          order: 3,
          status: "inactive",
        }),
      });
      assert.equal(updateResponse.status, 200);

      const updatedIndicator = await readJson(updateResponse);
      assert.equal(updatedIndicator.name, "Asistencia - indicador editado");
      assert.equal(updatedIndicator.order, 3);
      assert.equal(updatedIndicator.status, "inactive");
    } finally {
      const restoreResponse = await admin.request("/api/indicators/asistencia-001", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: originalIndicator.name,
          order: originalIndicator.order,
          status: originalIndicator.status,
        }),
      });
      assert.equal(restoreResponse.status, 200);
    }
  });

  test("fundacion puede editar y cerrar un ciclo; solo admin puede reabrirlo en Prisma", async () => {
    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const admin = await loginAs("ebravo@outlook.cl");
    const dashboardResponse = await foundation.request("/api/management/dashboard?cycleId=2026");
    assert.equal(dashboardResponse.status, 200);

    const dashboard = await readJson(dashboardResponse);
    const originalCycle = dashboard.cycle;

    if (originalCycle.isClosed) {
      const restoreOpenResponse = await admin.request("/api/management/cycles/2026/reopen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Preparar el ciclo para las pruebas" }),
      });
      assert.equal(restoreOpenResponse.status, 200);
    }

    const updateResponse = await foundation.request("/api/management/cycles/2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: `${originalCycle.name} Prisma`,
        startsAt: originalCycle.startsAt,
        endsAt: originalCycle.endsAt,
      }),
    });
    assert.equal(updateResponse.status, 200);

    const updatedCycle = await readJson(updateResponse);
    assert.equal(updatedCycle.name, `${originalCycle.name} Prisma`);

    const closeResponse = await foundation.request("/api/management/cycles/2026/close", {
      method: "POST",
    });
    assert.equal(closeResponse.status, 200);

    const closedCycle = await readJson(closeResponse);
    assert.equal(closedCycle.isClosed, true);

    const blockedFoundationUpdateResponse = await foundation.request("/api/management/cycles/2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "No deberia actualizar",
        startsAt: originalCycle.startsAt,
        endsAt: originalCycle.endsAt,
      }),
    });
    assert.equal(blockedFoundationUpdateResponse.status, 409);

    const blockedFoundationReopenResponse = await foundation.request("/api/management/cycles/2026/reopen", {
      method: "POST",
    });
    assert.equal(blockedFoundationReopenResponse.status, 403);

    const reopenResponse = await admin.request("/api/management/cycles/2026/reopen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Corregir antecedentes del ciclo" }),
    });
    assert.equal(reopenResponse.status, 200);

    const reopenedCycle = await readJson(reopenResponse);
    assert.equal(reopenedCycle.isClosed, false);

    const restoreResponse = await foundation.request("/api/management/cycles/2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: originalCycle.name,
        startsAt: originalCycle.startsAt,
        endsAt: originalCycle.endsAt,
      }),
    });
    assert.equal(restoreResponse.status, 200);
  });
  registerDocumentBatchCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerPermanentDeletionCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir });
  registerDocumentRecoveryCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir, storageMode: "prisma" });
  registerDocumentRequirementCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerPermanentLinkCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir });
  registerDocumentCatalogCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerProfilePreviewCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerDocumentAuditCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir, storageMode: "prisma", getLogs: () => capturedLogs });
  registerPasswordSecurityCases({ loginAs, readJson, getBaseUrl: () => baseUrl, storageMode: "prisma" });
  registerConsoleRecoveryCases({ loginAs });
});
