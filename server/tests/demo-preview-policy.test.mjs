import assert from "node:assert/strict";
import test from "node:test";
import { createProfilePreview, isDemoProfileEditingAvailable, isProfilePreviewRequestAllowed, parseProfilePreviewRequest } from "../fni-profile-preview.mjs";

const owner = { name: "Dueño de prueba", email: "owner@example.test", roles: ["PLATFORM_ADMIN"] };
const environment = { NODE_ENV: "development", FNI_DEMO_MODE: "true", FNI_DEMO_PROFILE_EDIT: "true", FNI_API_STORAGE: "json", FNI_API_HOST: "127.0.0.1" };
const schools = [{ id: "colegio-a", code: "A", name: "Colegio A" }];

test("editar otra vista exige demo explícita, almacenamiento local y cuenta de Plataforma", () => {
  assert.equal(isDemoProfileEditingAvailable(owner, environment), true);
  for (const patch of [{ NODE_ENV: "production" }, { FNI_DEMO_MODE: "false" }, { FNI_DEMO_PROFILE_EDIT: "false" }, { FNI_API_STORAGE: "prisma" }, { FNI_API_HOST: "0.0.0.0" }]) {
    assert.equal(isDemoProfileEditingAvailable(owner, { ...environment, ...patch }), false);
    assert.throws(() => createProfilePreview(owner, { role: "COLEGIO", schoolId: "colegio-a", allowChanges: true }, schools, { ...environment, ...patch }), error => error.status === 403);
  }
  assert.equal(isDemoProfileEditingAvailable({ ...owner, roles: ["ADMIN"] }, environment), false);
  const preview = createProfilePreview(owner, { role: "COLEGIO", schoolId: "colegio-a", allowChanges: true }, schools, environment);
  assert.equal(preview.user.schoolId, "colegio-a");
  assert.deepEqual(preview.user.roles, ["COLEGIO"]);
  assert.equal(preview.user.profilePreview.actor, owner);
  assert.equal(preview.allowChanges, true);
});

test("la edición de demo permite documentos y formularios sin habilitar credenciales o administración", () => {
  for (const allowChanges of [false, true]) {
    assert.equal(isProfilePreviewRequestAllowed("PUT", "/fni/workspace/responses", { allowChanges }), allowChanges);
    assert.equal(isProfilePreviewRequestAllowed("DELETE", "/fni/documents/id-de-prueba", { allowChanges }), allowChanges);
    for (const path of ["/auth/change-password", "/auth/login", "/admin/users", "/admin/audit/password-recovery/resolve", "/management/seed"]) assert.equal(isProfilePreviewRequestAllowed("POST", path, { allowChanges }), false);
  }
  assert.equal(createProfilePreview(owner, { role: "FUNDACION" }, [], environment).allowChanges, false);
});

test("el modo de edición rechaza parámetros ambiguos o sin perfil", () => {
  assert.equal(parseProfilePreviewRequest({ "x-fni-preview-role": "COLEGIO", "x-fni-preview-school": "colegio-a", "x-fni-preview-edit": "1" }, new URLSearchParams()).allowChanges, true);
  for (const [headers, query] of [[{ "x-fni-preview-edit": "1" }, ""], [{}, "viewAsRole=ADMIN&viewAsEdit=1&viewAsEdit=0"], [{ "x-fni-preview-role": "ADMIN", "x-fni-preview-edit": "1" }, "viewAsEdit=0"], [{ "x-fni-preview-role": "ADMIN", "x-fni-preview-edit": "true" }, ""]]) assert.throws(() => parseProfilePreviewRequest(headers, new URLSearchParams(query)), error => error.status === 400);
});
