import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { replaceFile } from "./fni-atomic-file.mjs";
import path from "node:path";

import { resolveApiDataDir } from "./fni-data-dir.mjs";

const dataDir = resolveApiDataDir();
const auditPath = path.join(dataDir, "audit.json");

let writeQueue = Promise.resolve();

function defaultAuditDb() {
  return {
    events: [],
  };
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeEvent(value) {
  if (!isRecord(value)) return null;

  return {
    id: typeof value.id === "string" ? value.id : randomUUID(),
    type: typeof value.type === "string" ? value.type : "CHANGE",
    at: typeof value.at === "string" ? value.at : new Date().toISOString(),
    actorUserId: typeof value.actorUserId === "string" ? value.actorUserId : null,
    actorName: typeof value.actorName === "string" ? value.actorName : "Sistema",
    actorEmail: typeof value.actorEmail === "string" ? value.actorEmail : "system@local",
    actorSchoolId: typeof value.actorSchoolId === "string" ? value.actorSchoolId : null,
    actorRoles: Array.isArray(value.actorRoles) ? value.actorRoles.filter((item) => typeof item === "string") : [],
    meta: isRecord(value.meta) ? value.meta : null,
  };
}

async function ensureAuditFile() {
  try {
    await access(auditPath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await mkdir(dataDir, { recursive: true });
    await writeFile(auditPath, `${JSON.stringify(defaultAuditDb(), null, 2)}\n`, "utf8");
  }
}

async function readAuditDb() {
  await ensureAuditFile();

    const raw = await readFile(auditPath, "utf8");
    const parsed = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.events)) throw new Error("El archivo de auditoría no tiene una estructura válida.");
    const events = Array.isArray(parsed.events)
      ? parsed.events.map(normalizeEvent).filter(Boolean)
      : [];

    return { events };
}

function updateAuditDb(mutator) {
  const nextWrite = writeQueue.then(async () => {
    const db = await readAuditDb();
    const result = await mutator(db);
    await mkdir(dataDir, { recursive: true });
    const temporary = auditPath + ".next";
    await writeFile(temporary, `${JSON.stringify(db, null, 2)}\n`, { mode: 0o600 });
    await replaceFile(temporary, auditPath);
    return result;
  });

  writeQueue = nextWrite.catch(() => undefined);
  return nextWrite;
}

function buildAuditEvent(type, actor, meta = null) {
  return {
    id: randomUUID(),
    type,
    at: new Date().toISOString(),
    actorUserId: null,
    actorName:
      typeof actor?.name === "string" && actor.name.trim() ? actor.name.trim() : "Sistema",
    actorEmail:
      typeof actor?.email === "string" && actor.email.trim()
        ? actor.email.trim().toLowerCase()
        : "system@local",
    actorSchoolId:
      typeof actor?.schoolId === "string" && actor.schoolId.trim() ? actor.schoolId.trim() : null,
    actorRoles: Array.isArray(actor?.roles)
      ? actor.roles.filter((role) => typeof role === "string")
      : [],
    meta: isRecord(meta) ? meta : null,
  };
}

export async function initJsonAuditStore() {
  await ensureAuditFile();
}

export async function recordJsonAuditEvent(type, actor, meta = null, identity = null) {
  const event = { ...buildAuditEvent(type, actor, meta), ...identity };

  await updateAuditDb((db) => {
    db.events.unshift(event);
  });

  return event;
}

export async function listJsonAuditEvents(limit = 200) {
  const db = await readAuditDb();
  return db.events
    .map(normalizeEvent)
    .filter(Boolean)
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
    .slice(0, limit ?? undefined);
}
