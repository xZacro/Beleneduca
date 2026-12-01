import { before, after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createPrismaClient } from "../prisma-client.mjs";
import { hashPassword, verifyPassword } from "../fni-passwords.mjs";

export function registerConsoleRecoveryCases({ loginAs }) {
  describe("recuperación de acceso desde la consola autorizada del servidor", { concurrency: 1 }, () => {
    const email = `consola-${randomUUID()}@demo.invalid`;
    const disabledEmail = `inactiva-${randomUUID()}@demo.invalid`;
    const initial = "Acceso anterior de prueba 2026";
    const replacement = " Té azul 7! ";
    let prisma;
    let target;

    function cli(args, secret = "") {
      return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, ["server/recuperar-acceso.mjs", ...args], {
          cwd: process.cwd(), env: { ...process.env, FNI_API_STORAGE: "prisma" },
          stdio: ["pipe", "pipe", "pipe"], windowsHide: true,
        });
        let output = "";
        child.stdout.on("data", chunk => output += chunk);
        child.stderr.on("data", chunk => output += chunk);
        child.once("error", reject);
        child.once("exit", code => resolve({ code, output }));
        child.stdin.on("error", () => {});
        child.stdin.end(secret);
      });
    }

    before(async () => {
      prisma = createPrismaClient();
      target = await prisma.user.create({ data: {
        email, name: "Persona ficticia para recuperación", status: "ACTIVE", passwordHash: hashPassword(initial),
        roles: { create: [{ role: "PLATFORM_ADMIN" }, { role: "FUNDACION" }] },
      }, include: { roles: true } });
      await prisma.user.create({ data: {
        email: disabledEmail, name: "Cuenta ficticia inactiva", status: "DISABLED", passwordHash: hashPassword(initial),
        roles: { create: [{ role: "ADMIN" }] },
      } });
    });
    after(async () => { if (prisma) await prisma.$disconnect(); });

    test("comprueba una cuenta sin cambiarla y rechaza cuentas ausentes o inactivas", async () => {
      assert.equal((await cli(["--check", email])).code, 0);
      assert.notEqual((await cli(["--check", "ausente-consola@demo.invalid"])).code, 0);
      assert.notEqual((await cli(["--check", disabledEmail])).code, 0);
      const user = await prisma.user.findUnique({ where: { id: target.id } });
      assert.equal(user.passwordHash, target.passwordHash);
      assert.equal((await prisma.user.findUnique({ where: { email: disabledEmail } })).status, "DISABLED");
      assert.equal(await prisma.user.count({ where: { email: "ausente-consola@demo.invalid" } }), 0);
    });

    test("una clave inválida o repetida no modifica el acceso ni sus sesiones", async () => {
      const session = await loginAs(email, initial);
      for (const password of ["b9X2k7m4P6r", "password1234", "av".repeat(64) + "z", "🧭".repeat(129), initial]) {
        const result = await cli([email], password);
        assert.notEqual(result.code, 0);
        assert.ok(!result.output.includes(password));
        assert.ok(!result.output.includes("scrypt$"));
        assert.equal((await session.request("/api/auth/me")).status, 200);
      }
      assert.equal((await prisma.user.findUnique({ where: { id: target.id } })).passwordHash, target.passwordHash);
    });

    test("recupera con 12 caracteres, conserva perfiles y revoca solo las sesiones de esa cuenta", async () => {
      const first = await loginAs(email, initial);
      const second = await loginAs(email, initial);
      const foreign = await loginAs("ebravo@outlook.cl");
      const count = await prisma.user.count();
      assert.equal(Array.from(replacement).length, 12);
      const result = await cli([email], replacement);
      assert.equal(result.code, 0, result.output);
      assert.ok(!result.output.includes(replacement));
      assert.ok(!result.output.includes("scrypt$"));
      assert.equal((await first.request("/api/auth/me")).status, 401);
      assert.equal((await second.request("/api/auth/me")).status, 401);
      assert.equal((await foreign.request("/api/auth/me")).status, 200);
      const renewed = await loginAs(email, replacement);
      assert.equal((await renewed.request("/api/auth/me")).status, 200);
      const user = await prisma.user.findUnique({ where: { id: target.id }, include: { roles: true } });
      assert.deepEqual(user.roles.map(role => role.role).sort(), target.roles.map(role => role.role).sort());
      assert.equal(user.schoolId, target.schoolId);
      assert.equal(user.status, target.status);
      assert.equal(user.name, target.name);
      assert.equal(verifyPassword(initial, user.passwordHash), false);
      assert.equal(verifyPassword(replacement, user.passwordHash), true);
      assert.equal(verifyPassword(replacement.trim(), user.passwordHash), false);
      assert.equal(await prisma.user.count(), count);
      const audit = await prisma.auditEvent.findFirst({ where: { actorEmail: "operaciones@fni.local" }, orderBy: { at: "desc" } });
      assert.equal(audit.meta.action, "USER_PASSWORD_RESET");
      assert.equal(audit.meta.source, "server_console");
      assert.equal(audit.meta.targetEmail, email);
      assert.equal(audit.actorUserId, null);
      assert.ok(!JSON.stringify(audit).includes(replacement));
    });

    test("si no se puede registrar la recuperación, se revierten clave y revocaciones en la misma transacción", async () => {
      const session = await loginAs(email, replacement);
      const before = await prisma.user.findUnique({ where: { id: target.id } });
      const functionName = "console_recovery_" + randomUUID().replaceAll("-", "");
      await prisma.$executeRawUnsafe(`CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.meta->>'source' = 'server_console' THEN RAISE EXCEPTION 'Fallo ficticio de auditoría'; END IF; RETURN NEW; END $$`);
      try {
        await prisma.$executeRawUnsafe(`CREATE TRIGGER ${functionName} BEFORE INSERT ON audit_events FOR EACH ROW EXECUTE FUNCTION ${functionName}()`);
        const result = await cli([email], "Otro acceso ficticio de prueba 2026");
        assert.notEqual(result.code, 0);
        assert.equal((await prisma.user.findUnique({ where: { id: target.id } })).passwordHash, before.passwordHash);
        assert.equal((await session.request("/api/auth/me")).status, 200);
      } finally {
        await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS ${functionName} ON audit_events`);
        await prisma.$executeRawUnsafe(`DROP FUNCTION ${functionName}()`);
      }
    });
  });
}
