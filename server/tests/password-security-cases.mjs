import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export function registerPasswordSecurityCases({ loginAs, readJson, getBaseUrl, storageMode }) {
  describe("seguridad de la contraseña personal", { concurrency: 1 }, () => {
    const email = "romina.correa@beleneduca.cl";
    const nextPassword = " Té azul 7! ";
    const post = (client, path, body, headers = {}) => client.request(path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
    const login = (password) => fetch(getBaseUrl() + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });

    test("el cambio exige sesión y conserva el ingreso con la contraseña anterior mientras no se modifique", async () => {
      const anonymous = await fetch(getBaseUrl() + "/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: "demo", newPassword: nextPassword }) });
      assert.equal(anonymous.status, 401);
      const account = await loginAs(email);
      assert.equal((await account.request("/api/auth/me")).status, 200);
    });

    test("los rechazos no cambian la clave ni cierran sesiones y no se puede cambiar desde una vista de perfil", async () => {
      const first = await loginAs(email);
      const second = await loginAs(email);
      for (const body of [
        { currentPassword: "demo", newPassword: "corta" },
        { currentPassword: "demo", newPassword: "b9X2k7m4P6r" },
        { currentPassword: "demo", newPassword: "password1234" },
        { currentPassword: "demo", newPassword: "Belén Educa 2026!" },
        { currentPassword: "demo", newPassword: "av".repeat(64) + "z" },
        { currentPassword: "demo", newPassword: { value: "no-es-texto" } },
        { currentPassword: "demo", newPassword: ["esto", "no", "es", "texto"] },
        { currentPassword: {}, newPassword: nextPassword },
        { currentPassword: "no-coincide", newPassword: nextPassword },
      ]) {
        assert.equal((await post(first, "/api/auth/change-password", body)).status, 400);
      }
      assert.equal((await first.request("/api/auth/me")).status, 200);
      assert.equal((await second.request("/api/auth/me")).status, 200);
      const platform = await loginAs("ebravo@outlook.cl");
      assert.equal((await post(platform, "/api/auth/change-password", { currentPassword: "demo", newPassword: nextPassword }, { "x-fni-preview-role": "ADMIN" })).status, 403);
    });

    test("cambiar la clave conserva esta sesión, cierra las otras del mismo usuario y no afecta a otras cuentas", async () => {
      assert.equal(Array.from(nextPassword).length, 12);
      const first = await loginAs(email);
      const second = await loginAs(email);
      const third = await loginAs(email);
      const foreign = await loginAs("pedro.letelier@beleneduca.cl");
      assert.equal((await post(first, "/api/auth/change-password", { currentPassword: "demo", newPassword: nextPassword })).status, 204);
      assert.equal((await first.request("/api/auth/me")).status, 200);
      assert.equal((await second.request("/api/auth/me")).status, 401);
      assert.equal((await third.request("/api/auth/me")).status, 401);
      assert.equal((await foreign.request("/api/auth/me")).status, 200);
      assert.equal((await login("demo")).status, 401);
      assert.equal((await login(nextPassword.trim())).status, 401);
      const signedIn = await login(nextPassword);
      assert.equal(signedIn.status, 200);
      const user = await readJson(signedIn);
      assert.ok(!JSON.stringify(user).includes(nextPassword));
      assert.equal((await post(first, "/api/auth/change-password", { currentPassword: nextPassword, newPassword: nextPassword })).status, 400);
      const platform = await loginAs("ebravo@outlook.cl");
      const audit = await readJson(await platform.request("/api/admin/audit"));
      assert.ok(audit.some(event => event.actorEmail === email && event.meta?.action === "PASSWORD_CHANGED"));
      assert.ok(!JSON.stringify(audit).includes(nextPassword));
    });

    if (storageMode === "prisma") test("altas y restablecimientos de administración aplican la misma regla y revocan las sesiones del destinatario", async () => {
      const platform = await loginAs("ebravo@outlook.cl");
      const createdEmail = "password-policy-" + randomUUID() + "@demo.cl";
      const payload = { name: "Cuenta temporal de contraseña", email: createdEmail, roles: ["COLEGIO"], schoolId: "sch_3", status: "ACTIVE" };
      for (const password of ["demo", "b9X2k7m4P6r", "password1234", "123456789012345", "av".repeat(65), { value: "no-es-texto" }]) {
        assert.equal((await post(platform, "/api/admin/users", { ...payload, password })).status, 400);
      }
      const initial = "Nube azul 7!";
      assert.equal(Array.from(initial).length, 12);
      const created = await post(platform, "/api/admin/users", { ...payload, password: initial });
      assert.equal(created.status, 201);
      const user = await readJson(created);
      const session = await loginAs(createdEmail, initial);
      for (const password of ["corta", "b9X2k7m4P6r", "password1234", "PasswordPassword", { value: "no-es-texto" }]) {
        assert.equal((await post(platform, `/api/admin/users/${user.id}/reset-password`, { password })).status, 400);
        assert.equal((await session.request("/api/auth/me")).status, 200);
      }
      const replacement = "Lago rojo 8!";
      assert.equal(Array.from(replacement).length, 12);
      assert.equal((await post(platform, `/api/admin/users/${user.id}/reset-password`, { password: replacement })).status, 204);
      assert.equal((await session.request("/api/auth/me")).status, 401);
      const renewed = await loginAs(createdEmail, replacement);
      assert.equal((await renewed.request("/api/auth/me")).status, 200);
    });
  });
}
