import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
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
import { registerDocumentAuditCases } from "./document-audit-cases.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(__dirname, "..", "..");

let apiProcess = null;
let baseUrl = "";
let testDataDir = "";
let capturedLogs = "";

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

async function waitForServer(url, timeoutMs = 10_000) {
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

    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  throw new Error(`La API no estuvo lista a tiempo.\n\nLogs:\n${capturedLogs}`);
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

describe("API backend", { concurrency: 1 }, () => {
  before(async () => {
    const port = await getFreePort();
    testDataDir = await mkdtemp(path.join(workspaceRoot, "server", ".test-data-"));
    const staticDir = path.join(testDataDir, "static");
    await mkdir(staticDir);
    await writeFile(path.join(staticDir, "index.html"), "<!doctype html><title>FNI test</title><p>Portal FNI</p>");
    baseUrl = `http://127.0.0.1:${port}`;

    apiProcess = spawn(process.execPath, ["server/api-server.mjs"], {
      cwd: workspaceRoot,
      env: {
        ...process.env,
        FNI_API_STORAGE: "json",
        FNI_API_PORT: String(port),
        FNI_API_DATA_DIR: testDataDir,
        FNI_SERVE_STATIC: "true",
        FNI_STATIC_DIR: staticDir,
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

    if (testDataDir) {
      await rm(testDataDir, { recursive: true, force: true });
    }
  });

  test("rechaza auth/me sin sesion", async () => {
    const response = await fetch(`${baseUrl}/api/auth/me`);

    assert.equal(response.status, 401);
    assert.match(await response.text(), /Sesion no valida o expirada/i);
  });

  test("las consultas y actividad concurrentes conservan una sesion JSON valida", async () => {
    const session = await loginAs("pedro.letelier@beleneduca.cl");
    await Promise.all(Array.from({ length: 8 }, async (_, worker) => {
      for (let index = 0; index < 30; index++) {
        const heartbeat = (index + worker) % 4 === 0;
        const response = await session.request(heartbeat ? "/api/auth/heartbeat" : "/api/auth/me", { method: heartbeat ? "POST" : "GET" });
        assert.equal(response.status, heartbeat ? 204 : 200, await response.text());
      }
    }));
  });

  test("HTML, API y errores incluyen protecciones de privacidad y contenido", async () => {
    for (const [pathname, status] of [["/", 200], ["/api/health", 200], ["/api/auth/me", 401]]) {
      const response = await fetch(`${baseUrl}${pathname}`);
      assert.equal(response.status, status);
      assert.equal(response.headers.get("referrer-policy"), "same-origin");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
      assert.equal(response.headers.get("content-security-policy"), "frame-ancestors 'self'");
      await response.arrayBuffer();
    }
  });

  test("solicitud de recuperacion se registra como actividad interna", async () => {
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

  test("ready expone estado operativo del modo JSON", async () => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 200);
    assert.ok(response.headers.get("x-request-id"));

    const payload = await readJson(response);
    assert.equal(payload.ok, true);
    assert.equal(payload.storage.mode, "json");
    assert.equal(payload.storage.readiness.mode, "json");
    assert.equal(payload.documents.ok, true);
    assert.equal(typeof payload.documents.documentCount, "number");
  });

  test("colegio solo puede acceder a su propio workspace", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");

    const ownWorkspaceResponse = await school.request("/api/fni/workspace?schoolId=sch_1&cycleId=2026");
    assert.equal(ownWorkspaceResponse.status, 200);

    const ownWorkspace = await readJson(ownWorkspaceResponse);
    assert.deepEqual(Object.keys(ownWorkspace), ["responses", "reviews", "submission"]);

    const otherWorkspaceResponse = await school.request("/api/fni/workspace?schoolId=sch_2&cycleId=2026");
    assert.equal(otherWorkspaceResponse.status, 403);
  });

  test("responses y submission se persisten en workspace", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");

    const saveResponsesResponse = await school.request("/api/fni/workspace/responses?schoolId=sch_1&cycleId=2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        responses: {
          ind_test: {
            answers: { q1: "SI" },
            documentRef: "Acta 2026-01",
            comments: "Respuesta persistida en test",
            file: null,
            updatedAt: "2026-03-20T10:00:00.000Z",
          },
        },
      }),
    });
    assert.equal(saveResponsesResponse.status, 204);

    const saveSubmissionResponse = await school.request(
      "/api/fni/workspace/submission?schoolId=sch_1&cycleId=2026",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submission: {
            status: "enviado",
            submittedAt: "2026-03-20T10:05:00.000Z",
            returnedAt: null,
            approvedAt: null,
            message: "Envio de prueba",
          },
        }),
      }
    );
    assert.equal(saveSubmissionResponse.status, 204);

    const workspaceResponse = await school.request("/api/fni/workspace?schoolId=sch_1&cycleId=2026");
    assert.equal(workspaceResponse.status, 200);

    const workspace = await readJson(workspaceResponse);
    assert.equal(workspace.responses.ind_test.answers.q1, "SI");
    assert.equal(workspace.responses.ind_test.documentRef, "Acta 2026-01");
    assert.equal(workspace.submission.status, "enviado");
    assert.equal(workspace.submission.message, "Envio de prueba");
  });

  test("documentos PDF se suben, descargan y eliminan individualmente", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");
    const filename = 'Acta de difusión "aprobada" (2) 📄.PDF';
    const ref = "schoolId=sch_1&cycleId=2026";
    const indicatorId = "infraestructura-001";
    const submissionResponse = await school.request(`/api/fni/workspace/submission?${ref}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submission: { status: "devuelto" } }),
    });
    assert.equal(submissionResponse.status, 204);
    const pdfBuffer = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF");
    const formData = new FormData();

    formData.set("file", new Blob([pdfBuffer], { type: "application/pdf" }), filename);
    formData.set("fileName", filename);

    const uploadResponse = await school.request(
      `/api/fni/documents/upload?${ref}&indicatorId=${indicatorId}`,
      {
        method: "POST",
        body: formData,
      }
    );
    assert.equal(uploadResponse.status, 200);

    const uploadedFile = await readJson(uploadResponse);
    assert.equal(uploadedFile.name, filename);
    assert.equal(uploadedFile.type, "application/pdf");
    assert.ok(uploadedFile.id);
    assert.ok(uploadedFile.downloadUrl);
    formData.set("file", new Blob([pdfBuffer], { type: "application/pdf" }), "evidencia-adicional.pdf");
    formData.set("fileName", "evidencia-adicional.pdf");
    const secondResponse = await school.request(`/api/fni/documents/upload?${ref}&indicatorId=${indicatorId}`, {
      method: "POST",
      body: formData,
    });
    assert.equal(secondResponse.status, 200);
    const second = await readJson(secondResponse);

    const workspaceAfterUploadResponse = await school.request(
      "/api/fni/workspace?schoolId=sch_1&cycleId=2026"
    );
    const workspaceAfterUpload = await readJson(workspaceAfterUploadResponse);

    assert.deepEqual(workspaceAfterUpload.responses[indicatorId].files.map((file) => file.id), [uploadedFile.id, second.id]);
    assert.equal(workspaceAfterUpload.responses[indicatorId].files[0].name, filename);

    const downloadResponse = await school.request(
      `/api/fni/documents/${encodeURIComponent(uploadedFile.id)}/download`
    );
    assert.equal(downloadResponse.status, 200);
    assert.equal(downloadResponse.headers.get("content-type"), "application/pdf");
    const disposition = downloadResponse.headers.get("content-disposition");
    assert.match(disposition, /^inline; filename="[^"]+"; filename\*=UTF-8''/);
    assert.equal(decodeURIComponent(disposition.split("filename*=UTF-8''")[1]), filename);
    assert.equal(downloadResponse.headers.get("cache-control"), "no-store");
    assert.equal(downloadResponse.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(downloadResponse.headers.get("content-security-policy"), "frame-ancestors 'self'");
    assert.equal(Buffer.from(await downloadResponse.arrayBuffer()).compare(pdfBuffer), 0);

    const attachmentResponse = await school.request(`${uploadedFile.downloadUrl}?download=true`);
    assert.equal(attachmentResponse.status, 200);
    assert.match(attachmentResponse.headers.get("content-disposition"), /^attachment;/);
    assert.equal(decodeURIComponent(attachmentResponse.headers.get("content-disposition").split("filename*=UTF-8''")[1]), filename);
    assert.equal(Buffer.from(await attachmentResponse.arrayBuffer()).compare(pdfBuffer), 0);
    const unauthenticatedDownload = await fetch(`${baseUrl}${uploadedFile.downloadUrl}?download=true`);
    assert.equal(unauthenticatedDownload.status, 401);
    const otherSchool = await loginAs("kimberly.orellana@beleneduca.cl");
    assert.equal((await otherSchool.request(`${uploadedFile.downloadUrl}?download=true`)).status, 403);

    const deleteResponse = await school.request(
      `/api/fni/documents/${encodeURIComponent(uploadedFile.id)}`,
      {
        method: "DELETE",
      }
    );
    assert.equal(deleteResponse.status, 204);

    const workspaceAfterDeleteResponse = await school.request(
      "/api/fni/workspace?schoolId=sch_1&cycleId=2026"
    );
    const workspaceAfterDelete = await readJson(workspaceAfterDeleteResponse);

    assert.deepEqual(workspaceAfterDelete.responses[indicatorId].files.map((file) => file.id), [second.id]);

    const deletedDownloadResponse = await school.request(
      `/api/fni/documents/${encodeURIComponent(uploadedFile.id)}/download`
    );
    assert.equal(deletedDownloadResponse.status, 404);
  });

  test("descargar y desvincular un permanente conserva el archivo en la biblioteca", async () => {
    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const school = await loginAs("ppontillo@beleneduca.cl");
    const otherSchool = await loginAs("kimberly.orellana@beleneduca.cl");
    const name = "Resolución oficial (versión 2).pdf";
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const form = new FormData();
    form.set("file", new Blob([pdf], { type: "application/pdf" }), name);
    form.set("category", "reconocimiento-oficial");
    const uploaded = await foundation.request("/api/fni/permanent-documents?schoolId=sch_1", { method: "POST", body: form });
    assert.equal(uploaded.status, 200);
    const permanent = await readJson(uploaded);
    assert.equal(permanent.name, name);

    const preview = await school.request(permanent.downloadUrl);
    assert.equal(preview.status, 200);
    assert.match(preview.headers.get("content-disposition"), /^inline;/);
    const attachment = await school.request(`${permanent.downloadUrl}?download=true`);
    assert.equal(attachment.status, 200);
    assert.match(attachment.headers.get("content-disposition"), /^attachment;/);
    assert.equal(attachment.headers.get("content-disposition"), "attachment; filename=\"documento.pdf\"; filename*=UTF-8''Resoluci%C3%B3n%20oficial%20%28versi%C3%B3n%202%29.pdf");
    assert.equal(Buffer.from(await attachment.arrayBuffer()).compare(pdf), 0);
    assert.equal((await otherSchool.request(`${permanent.downloadUrl}?download=true`)).status, 403);
    assert.equal((await fetch(`${baseUrl}${permanent.downloadUrl}?download=true`)).status, 401);

    const linked = await school.request("/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=2026&indicatorId=infraestructura-001", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: permanent.id }),
    });
    assert.equal(linked.status, 200);
    const evidence = (await readJson(linked)).files.find((file) => file.permanentDocumentId === permanent.id);
    assert.ok(evidence);
    assert.equal(evidence.source, "permanent");
    const evidenceDownload = await school.request(`${evidence.downloadUrl}?download=true`);
    assert.equal(evidenceDownload.status, 200);
    assert.match(evidenceDownload.headers.get("content-disposition"), /^attachment;/);
    assert.equal(Buffer.from(await evidenceDownload.arrayBuffer()).compare(pdf), 0);
    const removed = await school.request(`/api/fni/documents/${encodeURIComponent(evidence.id)}?includeFiles=true`, { method: "DELETE" });
    assert.equal(removed.status, 200);
    assert.ok(!(await readJson(removed)).files.some((file) => file.id === evidence.id));
    assert.equal((await school.request(evidence.downloadUrl)).status, 404);
    const library = await readJson(await school.request("/api/fni/permanent-documents?schoolId=sch_1"));
    assert.ok(library.some((file) => file.id === permanent.id));
    const preserved = await school.request(`${permanent.downloadUrl}?download=true`);
    assert.equal(preserved.status, 200);
    assert.equal(Buffer.from(await preserved.arrayBuffer()).compare(pdf), 0);
  });

  test("rechaza archivos que no sean PDF en la subida de documentos", async () => {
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

  test("colegio no puede guardar reviews y fundacion si puede", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");
    const schoolReviewAttempt = await school.request("/api/fni/workspace/reviews?schoolId=sch_1&cycleId=2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reviews: {
          ind_test: {
            status: "observado",
            reviewComment: "No deberia poder guardar esto",
            reviewedBy: "Colegio",
            reviewedAt: "2026-03-20T10:10:00.000Z",
          },
        },
      }),
    });
    assert.equal(schoolReviewAttempt.status, 403);

    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const foundationReviewAttempt = await foundation.request(
      "/api/fni/workspace/reviews?schoolId=sch_1&cycleId=2026",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reviews: {
            ind_test: {
              status: "observado",
              reviewComment: "Observacion registrada por Fundacion",
              reviewedBy: "Fundacion",
              reviewedAt: "2026-03-20T10:15:00.000Z",
            },
          },
        }),
      }
    );
    assert.equal(foundationReviewAttempt.status, 204);

    const workspaceResponse = await foundation.request("/api/fni/workspace?schoolId=sch_1&cycleId=2026");
    const workspace = await readJson(workspaceResponse);

    assert.equal(workspace.reviews.ind_test.status, "observado");
    assert.equal(workspace.reviews.ind_test.reviewComment, "Observacion registrada por Fundacion");
  });

  test("permisos de foundation y admin en endpoints protegidos", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");
    const schoolDashboardResponse = await school.request("/api/management/dashboard?cycleId=2026");
    assert.equal(schoolDashboardResponse.status, 403);

    const schoolFoundationListResponse = await school.request("/api/foundation/schools?cycleId=2026");
    assert.equal(schoolFoundationListResponse.status, 403);

    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const foundationDashboardResponse = await foundation.request("/api/management/dashboard?cycleId=2026");
    assert.equal(foundationDashboardResponse.status, 200);

    const foundationAdminUsersResponse = await foundation.request("/api/admin/users");
    assert.equal(foundationAdminUsersResponse.status, 403);

    const admin = await loginAs("ebravo@outlook.cl");
    const adminUsersResponse = await admin.request("/api/admin/users");
    assert.equal(adminUsersResponse.status, 200);

    const adminUsers = await readJson(adminUsersResponse);
    assert.ok(Array.isArray(adminUsers));
    assert.ok(adminUsers.length >= 19);
  });

  test("solo admin puede editar indicadores del catalogo", async () => {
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
      assert.equal(updatedIndicator.id, "asistencia-001");
      assert.equal(updatedIndicator.name, "Asistencia - indicador editado");
      assert.equal(updatedIndicator.order, 3);
      assert.equal(updatedIndicator.status, "inactive");

      const indicatorResponse = await admin.request("/api/indicators/asistencia-001");
      assert.equal(indicatorResponse.status, 200);

      const indicator = await readJson(indicatorResponse);
      assert.equal(indicator.name, "Asistencia - indicador editado");
      assert.equal(indicator.status, "inactive");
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

  test("administracion de plataforma protege perfiles y la actividad de otros administradores", async () => {
    const platform = await loginAs("ebravo@outlook.cl");
    const admin = await loginAs("pablo.munoz@beleneduca.cl");
    const me = await readJson(await platform.request("/api/auth/me"));
    assert.deepEqual(me.roles, ["PLATFORM_ADMIN"]);

    const users = await readJson(await platform.request("/api/admin/users"));
    const owner = users.find((user) => user.email === me.email);
    const schoolUser = users.find((user) => user.roles.includes("COLEGIO"));
    const adminUsers = await readJson(await admin.request("/api/admin/users"));
    assert.ok(adminUsers.length > 0);
    assert.ok(adminUsers.every((user) => user.roles.every((role) => role === "COLEGIO")));

    const elevatedPayload = {
      name: "Cuenta de prueba",
      email: "privilegios@demo.cl",
      roles: ["PLATFORM_ADMIN"],
      schoolId: null,
      status: "ACTIVE",
      password: "PruebaSegura-123",
    };
    assert.equal((await admin.request("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(elevatedPayload),
    })).status, 403);
    assert.equal((await admin.request("/api/admin/users/" + owner.id, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...owner, roles: ["COLEGIO"], schoolId: schoolUser.schoolId }),
    })).status, 403);
    assert.equal((await admin.request("/api/admin/users/" + owner.id + "/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "ClaveNoAutorizada-123" }),
    })).status, 403);

    assert.equal((await admin.request("/api/management/cycles/2026/reopen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Intento desde Admin" }),
    })).status, 403);
    assert.equal((await platform.request("/api/management/cycles/2026/reopen", {
      method: "POST",
    })).status, 400);

    const events = await readJson(await admin.request("/api/admin/audit"));
    assert.ok(events.every((event) =>
      event.actorEmail === "pablo.munoz@beleneduca.cl" ||
      !event.actorRoles.some((role) => role === "PLATFORM_ADMIN" || role === "ADMIN")
    ));
  });

  test("usuario autenticado puede cambiar su propia contrasena", async () => {
    const school = await loginAs("kimberly.orellana@beleneduca.cl");
    const changePasswordResponse = await school.request("/api/auth/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        currentPassword: "demo",
        newPassword: "El bosque tiene senderos propios 47",
      }),
    });

    assert.equal(changePasswordResponse.status, 204);

    const oldLoginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "kimberly.orellana@beleneduca.cl",
        password: "demo",
      }),
    });
    assert.equal(oldLoginResponse.status, 401);

    const newLoginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "kimberly.orellana@beleneduca.cl",
        password: "El bosque tiene senderos propios 47",
      }),
    });
    assert.equal(newLoginResponse.status, 200);
  });

  test("admin puede consultar auditoria operativa", async () => {
    const admin = await loginAs("ebravo@outlook.cl");
    const auditResponse = await admin.request("/api/admin/audit");

    assert.equal(auditResponse.status, 200);

    const events = await readJson(auditResponse);
    assert.ok(Array.isArray(events));
    assert.ok(events.some((event) => event.type === "LOGIN"));
    assert.ok(
      events.some(
        (event) =>
          event.type === "CHANGE" &&
          ["RESPONSES_SAVED", "DOCUMENT_UPLOADED", "REVIEWS_SAVED", "PASSWORD_CHANGED"].includes(
            event.meta?.action
          )
      )
    );
  });

  test("fundacion y admin gestionan ciclos segun permisos definidos", async () => {
    const school = await loginAs("ppontillo@beleneduca.cl");
    const schoolCreateResponse = await school.request("/api/management/cycles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: "2027",
        name: "Ciclo 2027",
        startsAt: "2027-03-01",
        endsAt: "2027-12-31",
      }),
    });
    assert.equal(schoolCreateResponse.status, 403);

    const schoolCloseResponse = await school.request("/api/management/cycles/2026/close", {
      method: "POST",
    });
    assert.equal(schoolCloseResponse.status, 403);

    const foundation = await loginAs("pedro.letelier@beleneduca.cl");
    const createResponse = await foundation.request("/api/management/cycles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: "2027",
        name: "Ciclo 2027",
        startsAt: "2027-03-01",
        endsAt: "2027-12-31",
      }),
    });
    assert.equal(createResponse.status, 201);

    const createdCycle = await readJson(createResponse);
    assert.equal(createdCycle.id, "2027");
    assert.equal(createdCycle.name, "Ciclo 2027");
    assert.equal(createdCycle.status, "OPEN");
    assert.equal(createdCycle.isClosed, false);

    const updateResponse = await foundation.request("/api/management/cycles/2027", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Ciclo 2027 Ajustado",
        startsAt: "2027-03-15",
        endsAt: "2027-12-20",
      }),
    });
    assert.equal(updateResponse.status, 200);

    const updatedCycle = await readJson(updateResponse);
    assert.equal(updatedCycle.id, "2027");
    assert.equal(updatedCycle.name, "Ciclo 2027 Ajustado");

    const cyclesBeforeResponse = await foundation.request("/api/cycles");
    const cyclesBefore = await readJson(cyclesBeforeResponse);
    const cycleBefore = cyclesBefore.find((cycle) => cycle.id === "2026");
    const createdCycleAfter = cyclesBefore.find((cycle) => cycle.id === "2027");

    assert.equal(cycleBefore.status, "OPEN");
    assert.equal(createdCycleAfter.name, "Ciclo 2027 Ajustado");

    const closeResponse = await foundation.request("/api/management/cycles/2026/close", {
      method: "POST",
    });
    assert.equal(closeResponse.status, 200);

    const closedCycle = await readJson(closeResponse);
    assert.equal(closedCycle.id, "2026");
    assert.equal(closedCycle.status, "CLOSED");
    assert.ok(closedCycle.closedAt);
    assert.equal(closedCycle.isClosed, true);

    const cyclesAfterResponse = await foundation.request("/api/cycles");
    assert.equal(cyclesAfterResponse.status, 200);

    const cyclesAfter = await readJson(cyclesAfterResponse);
    const cycleAfter = cyclesAfter.find((cycle) => cycle.id === "2026");

    assert.equal(cycleAfter.status, "CLOSED");
    assert.ok(cycleAfter.closedAt);
    assert.equal(cycleAfter.isClosed, true);

    const dashboardResponse = await foundation.request("/api/management/dashboard?cycleId=2026");
    assert.equal(dashboardResponse.status, 200);

    const dashboard = await readJson(dashboardResponse);
    assert.equal(dashboard.cycle.id, "2026");
    assert.equal(dashboard.cycle.status, "CLOSED");
    assert.equal(dashboard.cycle.isClosed, true);

    const blockedResponsesResponse = await school.request(
      "/api/fni/workspace/responses?schoolId=sch_1&cycleId=2026",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          responses: {
            ind_after_close: {
              answers: { q1: "NO" },
              documentRef: "",
              comments: "",
              file: null,
              updatedAt: "2026-03-20T10:30:00.000Z",
            },
          },
        }),
      }
    );
    assert.equal(blockedResponsesResponse.status, 409);

    const blockedSubmissionResponse = await school.request(
      "/api/fni/workspace/submission?schoolId=sch_1&cycleId=2026",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submission: {
            status: "devuelto",
            submittedAt: null,
            returnedAt: "2026-03-20T10:31:00.000Z",
            approvedAt: null,
            message: "No deberia persistir",
          },
        }),
      }
    );
    assert.equal(blockedSubmissionResponse.status, 409);

    const blockedUploadFormData = new FormData();
    blockedUploadFormData.set(
      "file",
      new Blob([Buffer.from("%PDF-1.4\n%%EOF")], { type: "application/pdf" }),
      "cerrado.pdf"
    );

    const blockedUploadResponse = await school.request(
      "/api/fni/documents/upload?schoolId=sch_1&cycleId=2026&indicatorId=ind_doc_closed",
      {
        method: "POST",
        body: blockedUploadFormData,
      }
    );
    assert.equal(blockedUploadResponse.status, 409);

    const blockedReviewResponse = await foundation.request(
      "/api/fni/workspace/reviews?schoolId=sch_1&cycleId=2026",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reviews: {
            ind_after_close: {
              status: "aprobado",
              reviewComment: "No deberia persistir",
              reviewedBy: "Fundacion",
              reviewedAt: "2026-03-20T10:32:00.000Z",
            },
          },
        }),
      }
    );
    assert.equal(blockedReviewResponse.status, 409);

    const blockedFoundationUpdateResponse = await foundation.request("/api/management/cycles/2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Ciclo 2026 bloqueado",
        startsAt: "2026-01-01",
        endsAt: "2026-12-31",
      }),
    });
    assert.equal(blockedFoundationUpdateResponse.status, 409);

    const blockedFoundationReopenResponse = await foundation.request("/api/management/cycles/2026/reopen", {
      method: "POST",
    });
    assert.equal(blockedFoundationReopenResponse.status, 403);

    const admin = await loginAs("ebravo@outlook.cl");
    const reopenResponse = await admin.request("/api/management/cycles/2026/reopen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Corregir antecedentes del ciclo" }),
    });
    assert.equal(reopenResponse.status, 200);

    const reopenedCycle = await readJson(reopenResponse);
    assert.equal(reopenedCycle.id, "2026");
    assert.equal(reopenedCycle.status, "OPEN");
    assert.equal(reopenedCycle.isClosed, false);

    const editableAgainResponse = await foundation.request("/api/management/cycles/2026", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Ciclo 2026 abierto nuevamente",
        startsAt: "2026-01-01",
        endsAt: "2026-12-31",
      }),
    });
    assert.equal(editableAgainResponse.status, 200);

    const schoolEditAfterReopenResponse = await school.request(
      "/api/fni/workspace/responses?schoolId=sch_1&cycleId=2026",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          responses: {
            ind_after_reopen: {
              answers: { q1: "SI" },
              documentRef: "",
              comments: "Persistido tras reapertura",
              file: null,
              updatedAt: "2026-03-20T10:40:00.000Z",
            },
          },
        }),
      }
    );
    assert.equal(schoolEditAfterReopenResponse.status, 204);

    const auditResponse = await admin.request("/api/admin/audit");
    assert.equal(auditResponse.status, 200);

    const auditEvents = await readJson(auditResponse);
    assert.ok(
      auditEvents.some(
        (event) =>
          event.type === "CHANGE" &&
          event.meta?.action === "CYCLE_CREATED" &&
          event.meta?.cycleId === "2027"
      )
    );
    assert.ok(
      auditEvents.some(
        (event) =>
          event.type === "CHANGE" &&
          event.meta?.action === "CYCLE_UPDATED" &&
          ["2026", "2027"].includes(String(event.meta?.cycleId ?? ""))
      )
    );
    assert.ok(
      auditEvents.some(
        (event) =>
          event.type === "CHANGE" &&
          event.meta?.action === "CYCLE_CLOSED" &&
          event.meta?.cycleId === "2026"
      )
    );
    assert.ok(
      auditEvents.some(
        (event) =>
          event.type === "CHANGE" &&
          event.meta?.action === "CYCLE_REOPENED" &&
          event.meta?.cycleId === "2026"
      )
    );
  });
  registerDocumentBatchCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerPermanentDeletionCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir });
  registerDocumentRecoveryCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir, storageMode: "json" });
  registerDocumentRequirementCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getLogs: () => capturedLogs });
  registerPermanentLinkCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir });
  registerDocumentCatalogCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerProfilePreviewCases({ loginAs, readJson, getBaseUrl: () => baseUrl });
  registerDocumentAuditCases({ loginAs, readJson, getBaseUrl: () => baseUrl, getDataDir: () => testDataDir, storageMode: "json", getLogs: () => capturedLogs });
  registerPasswordSecurityCases({ loginAs, readJson, getBaseUrl: () => baseUrl, storageMode: "json" });
});
