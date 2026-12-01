import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPrismaClient } from "./prisma-client.mjs";
import { hashPassword, verifyPassword } from "./fni-passwords.mjs";
import { getNewPasswordError } from "../src/shared/security/passwordPolicy.mjs";

export class ConsoleRecoveryError extends Error {}

function normalizeEmail(value) {
  if (typeof value !== "string" || value.trim().length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value.trim())) {
    throw new ConsoleRecoveryError("Indica el correo completo de la cuenta existente.");
  }
  return value.trim().toLowerCase();
}

function requireActiveAccount(user) {
  if (!user) throw new ConsoleRecoveryError("No se encontró esa cuenta. No se crearon usuarios ni se cambió ninguna clave.");
  if (user.status !== "ACTIVE") throw new ConsoleRecoveryError("La cuenta no está activa. Revisa su estado antes de restablecer la contraseña.");
  return user;
}

export async function checkConsoleRecoveryAccount(prisma, email) {
  const user = requireActiveAccount(await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true, email: true, status: true },
  }));
  return { email: user.email };
}

export async function recoverAccountFromConsole(prisma, email, password) {
  const normalizedEmail = normalizeEmail(email);
  if (typeof password !== "string") throw new ConsoleRecoveryError("La contraseña debe enviarse como texto por la entrada protegida.");
  const problem = getNewPasswordError(password);
  if (problem) throw new ConsoleRecoveryError(problem);
  const passwordHash = hashPassword(password);

  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "users" WHERE "email" = ${normalizedEmail} FOR UPDATE`;
    const user = requireActiveAccount(await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, status: true, passwordHash: true },
    }));
    if (verifyPassword(password, user.passwordHash)) throw new ConsoleRecoveryError("Elige una contraseña distinta a la actual.");
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    const revoked = await tx.userSession.updateMany({
      where: { userId: user.id, status: { in: ["ONLINE", "IDLE"] } },
      data: { status: "REVOKED", lastLogoutAt: new Date() },
    });
    const audit = await tx.auditEvent.create({ data: {
      type: "CHANGE",
      actorName: "Consola del servidor",
      actorEmail: "operaciones@fni.local",
      actorRoles: ["PLATFORM_ADMIN"],
      meta: { action: "USER_PASSWORD_RESET", source: "server_console", targetUserId: user.id, targetEmail: user.email },
    } });
    return { email: user.email, revokedSessions: revoked.count, auditId: audit.id };
  });
}

async function readSecret(stream) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    const bytes = Buffer.from(chunk);
    size += bytes.length;
    if (size > 512) throw new ConsoleRecoveryError("La contraseña debe tener como máximo 128 caracteres.");
    chunks.push(bytes);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args[0] === "--check";
  if (checkOnly) args.shift();
  if (args.length !== 1) throw new ConsoleRecoveryError("Uso: recuperar-acceso.mjs [--check] CORREO. La contraseña se recibe por entrada, nunca como argumento.");
  const email = normalizeEmail(args[0]);
  if (process.env.FNI_API_STORAGE !== "prisma") throw new ConsoleRecoveryError("Este procedimiento requiere la instalación PostgreSQL de FNI.");
  const password = checkOnly ? null : await readSecret(process.stdin);
  const prisma = createPrismaClient();
  try {
    if (checkOnly) {
      const user = await checkConsoleRecoveryAccount(prisma, email);
      console.log(`Cuenta activa encontrada: ${user.email}.`);
    } else {
      const result = await recoverAccountFromConsole(prisma, email, password);
      console.log(`Acceso restablecido para ${result.email}. Sesiones anteriores cerradas: ${result.revokedSessions}.`);
      console.log("Ingresa al portal con la nueva contraseña. El perfil y el colegio se conservaron.");
    }
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error instanceof ConsoleRecoveryError ? error.message : "No se pudo confirmar el restablecimiento. Revisa la conexión a la base y el estado de la cuenta; no se muestran claves en los registros.");
    process.exitCode = 1;
  });
}
