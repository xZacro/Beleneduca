import { randomUUID } from "node:crypto";
import { appendAuditProof, initAuditProof, auditProofStatus } from "./fni-audit-proof.mjs";

let providerPromise = null;
let lastFailureAt = null;
let unavailable = false;
const pendingEvents = new Set();

function safeMeta(value, depth = 0) {
  if (depth > 6) return "[detalle limitado]";
  if (typeof value === "string") return value.replace(/\p{Cc}/gu, " ").slice(0, 2048);
  if (Array.isArray(value)) return value.slice(0, 100).map(item => safeMeta(item, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([key]) => !/^(password|passwordHash|cookie|authorization|token|sessionToken|dataUrl|content)$/i.test(key)).slice(0, 50).map(([key, item]) => [key, safeMeta(item, depth + 1)]));
  return value;
}

function resolveAuditMode() {
  return process.env.FNI_API_STORAGE === "prisma" ? "prisma" : "json";
}

async function getProvider() {
  if (!providerPromise) {
    providerPromise =
      resolveAuditMode() === "prisma"
        ? import("./fni-audit-prisma.mjs").then(({ createPrismaAuditStore }) =>
            createPrismaAuditStore()
          )
        : import("./fni-audit-json.mjs").then(() => ({
            init: () => import("./fni-audit-json.mjs").then(({ initJsonAuditStore }) => initJsonAuditStore()),
            close: async () => {},
            recordEvent: (type, actor, meta, identity) =>
              import("./fni-audit-json.mjs").then(({ recordJsonAuditEvent }) =>
                recordJsonAuditEvent(type, actor, meta, identity)
              ),
          }));
  }

  return providerPromise;
}

export async function initAuditStore() {
  await initAuditProof();
  const provider = await getProvider();
  await provider.init();
}

export async function closeAuditStore() {
  await Promise.allSettled([...pendingEvents]);
  const provider = await getProvider();
  await provider.close();
}

export function recordAuditEvent(type, actor, meta = null) {
  const task = (async () => {
  const identity = { id: randomUUID(), at: new Date().toISOString() };
  const details = safeMeta(meta);
  try {
    await appendAuditProof({ ...identity, type, actorName: actor?.name ?? "Sistema", actorEmail: actor?.email ?? "system@local", actorSchoolId: actor?.schoolId ?? null, actorRoles: actor?.roles ?? [], meta: details });
    const provider = await getProvider();
    await provider.recordEvent(type, actor, details, identity);
    unavailable = false;
    return identity;
  } catch (error) { unavailable = true; lastFailureAt = new Date().toISOString(); throw error; }
  })();
  pendingEvents.add(task);
  task.then(() => pendingEvents.delete(task), () => pendingEvents.delete(task));
  return task;
}

export function getAuditHealth() { return { ...auditProofStatus(), storageHealthy: !unavailable, lastFailureAt }; }
