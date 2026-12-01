import { Prisma } from "@prisma/client";
import { createPrismaClient } from "./prisma-client.mjs";
import { listJsonAuditEvents } from "./fni-audit-json.mjs";
import { DELETE_ACTIONS, UPLOAD_ACTIONS, activityAction, matchesActivity, reviewSignals } from "./fni-activity-rules.mjs";

let prisma;
const client = () => prisma ??= createPrismaClient();
const mode = () => process.env.FNI_API_STORAGE === "prisma";
const mapEvent = row => ({ ...row, at: new Date(row.at).toISOString(), actorRoles: Array.isArray(row.actorRoles) ? row.actorRoles : [], meta: row.meta ?? null });
const columns = Prisma.sql`a.id, a.type, a.at, a.actor_user_id AS "actorUserId", a.actor_name AS "actorName", a.actor_email AS "actorEmail", a.actor_school_id AS "actorSchoolId", a.actor_roles AS "actorRoles", a.meta`;
const actionSql = Prisma.sql`(CASE WHEN a.meta->>'action' = 'DOCUMENT_ACCESS_DENIED' AND a.meta->>'result' = 'NOT_FOUND' THEN 'DOCUMENT_NOT_AVAILABLE' ELSE COALESCE(a.meta->>'action', a.type::text) END)`;

function whereSql(filters, actor) {
  const conditions = [Prisma.sql`a.at >= ${filters.from} AND a.at < ${filters.to}`, Prisma.sql`a.type <> 'HEARTBEAT'`, Prisma.sql`COALESCE(a.meta->>'action', '') <> 'DOCUMENT_TRANSFER_RESULT'`];
  if (filters.view !== "all") conditions.push(Prisma.sql`COALESCE(a.meta->>'action', '') <> 'DOCUMENT_MUTATION_REQUESTED'`);
  if (!actor.roles.includes("PLATFORM_ADMIN")) conditions.push(Prisma.sql`(a.actor_email = ${actor.email} OR NOT (a.actor_roles @> '["ADMIN"]'::jsonb OR a.actor_roles @> '["PLATFORM_ADMIN"]'::jsonb))`);
  if (filters.view === "work") conditions.push(Prisma.sql`a.actor_roles = '["COLEGIO"]'::jsonb`);
  if (filters.actions) conditions.push(Prisma.sql`${actionSql} IN (${Prisma.join(filters.actions)})`);
  if (filters.action) conditions.push(Prisma.sql`${actionSql} = ${filters.action}`);
  if (filters.signal) conditions.push(Prisma.sql`a.actor_email = ${filters.signal.account} AND a.at >= ${filters.signal.from} AND a.at <= ${filters.signal.to} AND ${actionSql} IN (${Prisma.join(filters.signal.actions)})`);
  if (filters.schoolId) conditions.push(Prisma.sql`COALESCE(NULLIF(a.meta->>'schoolId',''), a.actor_school_id) = ${filters.schoolId}`);
  if (filters.cycleId) conditions.push(Prisma.sql`a.meta->>'cycleId' = ${filters.cycleId}`);
  if (filters.q) {
    const term = '%' + filters.q.replace(/[\\%_]/g, value => '\\' + value) + '%';
    conditions.push(Prisma.sql`(a.actor_name ILIKE ${term} OR a.actor_email ILIKE ${term} OR a.meta->>'fileName' ILIKE ${term} OR a.meta->>'documentId' ILIKE ${term} OR a.meta->>'targetEmail' ILIKE ${term})`);
  }
  return Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
}

async function matchingEvents(filters, actor, all = false) {
  if (mode()) return (await client().$queryRaw(Prisma.sql`SELECT ${columns} FROM audit_events a ${whereSql(filters, actor)} ORDER BY a.at DESC, a.id DESC ${all ? Prisma.empty : Prisma.sql`LIMIT ${filters.pageSize} OFFSET ${(filters.page - 1) * filters.pageSize}`}`)).map(mapEvent);
  const events = (await listJsonAuditEvents(null)).filter(event => matchesActivity(event, filters, actor));
  return all ? events : events.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize);
}

async function transferResults(events) {
  const ids = [...new Set(events.map(event => event.meta?.operationId).filter(Boolean))];
  if (!ids.length) return events;
  const results = mode()
    ? await client().$queryRaw(Prisma.sql`SELECT a.meta FROM audit_events a WHERE a.meta->>'action' = 'DOCUMENT_TRANSFER_RESULT' AND a.meta->>'operationId' IN (${Prisma.join(ids)}) ORDER BY a.at ASC`)
    : (await listJsonAuditEvents(null)).filter(event => event.meta?.action === "DOCUMENT_TRANSFER_RESULT" && ids.includes(event.meta.operationId)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const byId = new Map(results.map(event => [event.meta.operationId, event.meta.result]));
  return events.map(event => event.meta?.operationId && byId.has(event.meta.operationId) ? { ...event, meta: { ...event.meta, result: byId.get(event.meta.operationId) } } : event);
}

function publicEvent(event, actor) {
  const allowed = ["action", "schoolId", "cycleId", "indicatorId", "documentId", "fileName", "sizeBytes", "fileCount", "batchId", "operationId", "result", "submissionStatus", "indicatorCount", "targetEmail", "requesterEmail", "status", "profilePreview", "view", "from", "to", "filterAction", "searchApplied", "page"];
  if (actor.roles.includes("PLATFORM_ADMIN")) allowed.push("ipAddress", "userAgent");
  return { ...event, meta: { ...Object.fromEntries(Object.entries(event.meta || {}).filter(([key]) => allowed.includes(key))), action: activityAction(event) } };
}

export async function queryActivity(filters, actor) {
  let summary;
  if (mode()) {
    const [row] = await client().$queryRaw(Prisma.sql`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE ${actionSql} = 'DOCUMENT_DOWNLOAD_REQUESTED') AS downloads, COUNT(*) FILTER (WHERE ${actionSql} = 'DOCUMENT_VIEW_REQUESTED') AS views, COUNT(*) FILTER (WHERE ${actionSql} IN (${Prisma.join(DELETE_ACTIONS)})) AS deletions, COUNT(*) FILTER (WHERE ${actionSql} IN (${Prisma.join(UPLOAD_ACTIONS)})) AS uploads, COUNT(*) FILTER (WHERE ${actionSql} = 'DOCUMENT_ACCESS_DENIED') AS denied, COUNT(*) FILTER (WHERE ${actionSql} = 'DOCUMENT_NOT_AVAILABLE') AS unavailable FROM audit_events a ${whereSql(filters, actor)}`);
    summary = Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)]));
  } else {
    const rows = await matchingEvents(filters, actor, true);
    const count = actions => rows.filter(row => actions.includes(activityAction(row))).length;
    summary = { total: rows.length, downloads: count(["DOCUMENT_DOWNLOAD_REQUESTED"]), views: count(["DOCUMENT_VIEW_REQUESTED"]), deletions: count(DELETE_ACTIONS), uploads: count(UPLOAD_ACTIONS), denied: count(["DOCUMENT_ACCESS_DENIED"]), unavailable: count(["DOCUMENT_NOT_AVAILABLE"]) };
  }
  const pageCount = Math.max(1, Math.ceil(summary.total / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  const items = await transferResults(await matchingEvents({ ...filters, page }, actor));
  let schoolActivity = [], signals = [];
  if (filters.view === "work") {
    const rows = await matchingEvents(filters, actor, true);
    const groups = new Map();
    for (const row of rows) {
      const schoolId = row.meta?.schoolId || row.actorSchoolId;
      if (!schoolId) continue;
      if (!groups.has(schoolId)) groups.set(schoolId, { schoolId, lastAction: row, actionCount: 0, uploads: 0 });
      const group = groups.get(schoolId);
      group.actionCount++;
      if (UPLOAD_ACTIONS.includes(row.meta?.action)) group.uploads++;
    }
    schoolActivity = [...groups.values()].map(group => ({ ...group, lastAction: publicEvent(group.lastAction, actor) }));
  }
  if (filters.view === "alerts") signals = reviewSignals(await matchingEvents(filters, actor, true));
  return { items: items.map(event => publicEvent(event, actor)), total: summary.total, page, pageSize: filters.pageSize, pageCount, summary, schoolActivity, signals, range: { from: filters.fromDay, to: filters.toDay, timeZone: "America/Santiago" } };
}

export async function recoveryRequests(actor, allowedEmails) {
  const rows = mode() ? (await client().$queryRaw(Prisma.sql`SELECT ${columns} FROM audit_events a WHERE a.meta->>'action' IN ('PASSWORD_RECOVERY_REQUESTED','PASSWORD_RECOVERY_RESOLVED') ORDER BY a.at DESC, a.id DESC`)).map(mapEvent) : await listJsonAuditEvents(null);
  const latest = new Map();
  for (const event of rows) {
    if (!["PASSWORD_RECOVERY_REQUESTED", "PASSWORD_RECOVERY_RESOLVED"].includes(event.meta?.action)) continue;
    const email = String(event.meta?.requesterEmail || event.actorEmail).toLowerCase();
    if (!actor.roles.includes("PLATFORM_ADMIN") && !allowedEmails.includes(email)) continue;
    if (!latest.has(email)) latest.set(email, event);
  }
  return [...latest.values()].filter(event => event.meta?.action === "PASSWORD_RECOVERY_REQUESTED" && event.meta?.status !== "RESOLVED").map(event => ({ id: event.id, requesterEmail: String(event.meta?.requesterEmail || event.actorEmail), at: event.at }));
}
export async function closeActivityReader() { if (prisma) await prisma.$disconnect(); }
