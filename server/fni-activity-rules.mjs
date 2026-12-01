export const DOCUMENT_ACTIONS = ["DOCUMENT_VIEW_REQUESTED", "DOCUMENT_DOWNLOAD_REQUESTED", "DOCUMENT_ACCESS_DENIED", "DOCUMENT_NOT_AVAILABLE", "DOCUMENT_UPLOADED", "DOCUMENT_REPLACED", "DOCUMENT_DELETED", "DOCUMENT_RESTORED", "DOCUMENT_RECOVERY_EXPIRED", "DOCUMENT_REQUIREMENT_CHANGED", "PERMANENT_DOCUMENT_UPLOADED", "PERMANENT_DOCUMENT_SUPERSEDED", "PERMANENT_DOCUMENT_LINKED", "PERMANENT_DOCUMENT_UNLINKED", "PERMANENT_DOCUMENT_DELETED"];
export const WORK_ACTIONS = ["RESPONSES_SAVED", "SUBMISSION_SAVED", "REVIEWS_SAVED", "DOCUMENT_UPLOADED", "DOCUMENT_REPLACED", "DOCUMENT_REQUIREMENT_CHANGED", "PERMANENT_DOCUMENT_UPLOADED", "PERMANENT_DOCUMENT_SUPERSEDED", "PERMANENT_DOCUMENT_LINKED"];
export const DELETE_ACTIONS = ["DOCUMENT_DELETED", "PERMANENT_DOCUMENT_DELETED"];
export const UPLOAD_ACTIONS = ["DOCUMENT_UPLOADED", "DOCUMENT_REPLACED", "PERMANENT_DOCUMENT_UPLOADED", "PERMANENT_DOCUMENT_SUPERSEDED"];
export const SECURITY_ACTIONS = ["DOCUMENT_DOWNLOAD_REQUESTED", "DOCUMENT_ACCESS_DENIED", ...DELETE_ACTIONS];
export const SIGNAL_ACTIONS = { downloads: ["DOCUMENT_DOWNLOAD_REQUESTED"], deletions: DELETE_ACTIONS, denials: ["DOCUMENT_ACCESS_DENIED"] };
// Interpretar el formato anterior sin reescribir la evidencia almacenada.
export const activityAction = event => event.meta?.action === "DOCUMENT_ACCESS_DENIED" && event.meta?.result === "NOT_FOUND" ? "DOCUMENT_NOT_AVAILABLE" : event.meta?.action || event.type;
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" });
export const chileDay = date => dayFormat.format(date);
export function addDays(day, count) { return new Date(Date.parse(day + "T12:00:00Z") + count * 86400000).toISOString().slice(0, 10); }
function midnight(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day + "T12:00:00Z")) || new Date(day + "T12:00:00Z").toISOString().slice(0, 10) !== day) throw new Error("Selecciona fechas válidas para consultar la actividad.");
  let low = Date.parse(day + "T00:00:00Z") - 86400000;
  let high = low + 3 * 86400000;
  while (high - low > 1) { const middle = Math.floor((low + high) / 2); if (chileDay(new Date(middle)) < day) low = middle; else high = middle; }
  return new Date(high);
}
export function parseActivityQuery(params, now = new Date()) {
  const toDay = params.get("to") || chileDay(now);
  const fromDay = params.get("from") || addDays(toDay, -6);
  const endDay = midnight(toDay);
  const from = midnight(fromDay), to = midnight(addDays(toDay, 1));
  if (endDay < from || to - from > 367 * 86400000) throw new Error("Elige un período ordenado de hasta un año.");
  const view = params.get("view") || "documents";
  if (!["documents", "work", "alerts", "all"].includes(view)) throw new Error("Selecciona una vista de actividad válida.");
  const actions = view === "documents" ? DOCUMENT_ACTIONS : view === "work" ? WORK_ACTIONS : view === "alerts" ? SECURITY_ACTIONS : null;
  const action = params.get("action") || "";
  if (action && ![...DOCUMENT_ACTIONS, ...WORK_ACTIONS, "DOCUMENT_MUTATION_REQUESTED", "AUDIT_HISTORY_VIEWED", "LOGIN", "LOGOUT", "USER_CREATED", "USER_UPDATED", "USER_PASSWORD_RESET"].includes(action)) throw new Error("Selecciona una acción válida.");
  const page = Number(params.get("page") || 1), pageSize = Number(params.get("pageSize") || 25);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 || ![10, 25, 50, 100].includes(pageSize)) throw new Error("Selecciona una página válida.");
  let signal = null;
  const signalValues = ["signalRule", "signalAccount", "signalFrom", "signalTo"].map(key => params.get(key));
  if (signalValues.some(Boolean)) {
    const [rule, account, start, end] = signalValues;
    const startMs = Date.parse(start), endMs = Date.parse(end);
    if (view !== "documents" || !Object.hasOwn(SIGNAL_ACTIONS, rule ?? "") || !account || account.length > 254 || !Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs > endMs || endMs - startMs >= 600000 || startMs < from.getTime() || endMs >= to.getTime()) throw new Error("La señal no coincide con el período seleccionado. Vuelve a consultar las señales.");
    signal = { rule, account, from: new Date(startMs), to: new Date(endMs), actions: SIGNAL_ACTIONS[rule] };
  }
  return { view, actions, action, from, to, fromDay, toDay, page, pageSize, signal, schoolId: (params.get("schoolId") || "").slice(0, 100), cycleId: (params.get("cycleId") || "").slice(0, 100), q: (params.get("q") || "").trim().slice(0, 160) };
}
export function visibleAuditEvent(event, actor) {
  return actor.roles.includes("PLATFORM_ADMIN") || event.actorEmail === actor.email || !event.actorRoles.some(role => ["ADMIN", "PLATFORM_ADMIN"].includes(role));
}
export function matchesActivity(event, filters, actor) {
  const at = new Date(event.at);
  const action = activityAction(event);
  if (!Number.isFinite(at.getTime()) || !visibleAuditEvent(event, actor) || at < filters.from || at >= filters.to || event.type === "HEARTBEAT" || action === "DOCUMENT_TRANSFER_RESULT" || action === "DOCUMENT_MUTATION_REQUESTED" && filters.view !== "all") return false;
  if (filters.view === "work" && (event.actorRoles.length !== 1 || event.actorRoles[0] !== "COLEGIO")) return false;
  if (filters.actions && !filters.actions.includes(action) || filters.action && action !== filters.action) return false;
  if (filters.signal && (event.actorEmail !== filters.signal.account || at < filters.signal.from || at > filters.signal.to || !filters.signal.actions.includes(action))) return false;
  if (filters.schoolId && (event.meta?.schoolId || event.actorSchoolId) !== filters.schoolId || filters.cycleId && event.meta?.cycleId !== filters.cycleId) return false;
  const text = [event.actorName, event.actorEmail, event.meta?.fileName, event.meta?.documentId, event.meta?.targetEmail].join(" ").toLocaleLowerCase("es");
  return !filters.q || text.includes(filters.q.toLocaleLowerCase("es"));
}

// Señales descriptivas, sin inferir intención ni tomar decisiones sobre cuentas.
export function reviewSignals(events) {
  const signals = [];
  const actors = new Map();
  for (const event of events) {
    if (!actors.has(event.actorEmail)) actors.set(event.actorEmail, []);
    actors.get(event.actorEmail).push(event);
  }
  for (const [email, rows] of actors) {
    rows.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const rules = [
      { id: "downloads", actions: ["DOCUMENT_DOWNLOAD_REQUESTED"], threshold: 20, title: "Numerosos PDF solicitados para descarga" },
      { id: "deletions", actions: DELETE_ACTIONS, threshold: 5, title: "Varios documentos eliminados" },
      { id: "denials", actions: ["DOCUMENT_ACCESS_DENIED"], threshold: 5, title: "Accesos bloqueados por permisos repetidamente" },
    ];
    for (const rule of rules) {
      let window = [], latest = null;
      for (const event of rows.filter(row => rule.actions.includes(activityAction(row)))) {
        window = window.filter(row => Date.parse(row.at) > Date.parse(event.at) - 600000);
        window.push(event);
        const documents = new Set(window.map(row => row.meta?.documentId || row.id));
        const count = rule.id === "denials" ? window.length : documents.size;
        if (count < rule.threshold) continue;
        const data = { id: `${rule.id}:${email}:${window[0].id}`, rule: rule.id, title: rule.title, actorName: event.actorName, actorEmail: email, at: event.at, from: window[0].at, count, schools: [...new Set(window.map(row => row.meta?.schoolId).filter(Boolean))], action: rule.actions[0], threshold: rule.threshold, windowMinutes: 10 };
        if (latest && Date.parse(event.at) - Date.parse(latest.at) < 600000) Object.assign(latest, data, { id: latest.id });
        else { latest = data; signals.push(latest); }
      }
    }
  }
  return signals.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
