import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ActivityReport, AdminAuditEventDto, CycleSummaryDto, SchoolSummaryDto } from "../../shared/admin/apiContracts";
import { listActivity, listCycles, listSchools } from "../../shared/admin/client";
import { getAuditActionLabel } from "../../shared/admin/auditLabels";
import { getRoleLabel, getUser, hasRole } from "../../shared/auth";
import { formatSchoolDisplayName } from "../../shared/useSchoolDirectory";
import MetricCard from "../../shared/ui/MetricCard";
import { AREAS_SCHEMA } from "../../shared/fni/schema/evaluacionSchema";

type View = "work" | "documents" | "alerts" | "all";
const dateFormat = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", dateStyle: "medium", timeStyle: "short" });
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" });
const dateLabel = (value: string | null | undefined) => value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : "Sin fecha registrada";
function pastDay(day: string, days: number) { return new Date(Date.parse(day + "T12:00:00Z") - days * 86400000).toISOString().slice(0, 10); }
const actionOptions = ["DOCUMENT_VIEW_REQUESTED", "DOCUMENT_DOWNLOAD_REQUESTED", "DOCUMENT_ACCESS_DENIED", "DOCUMENT_NOT_AVAILABLE", "DOCUMENT_UPLOADED", "DOCUMENT_REPLACED", "DOCUMENT_DELETED", "DOCUMENT_RESTORED", "PERMANENT_DOCUMENT_UPLOADED", "PERMANENT_DOCUMENT_SUPERSEDED", "PERMANENT_DOCUMENT_LINKED", "PERMANENT_DOCUMENT_UNLINKED", "PERMANENT_DOCUMENT_DELETED", "DOCUMENT_REQUIREMENT_CHANGED", "DOCUMENT_RECOVERY_EXPIRED"];
const fieldClass = "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const textMeta = (event: AdminAuditEventDto, key: string) => typeof event.meta?.[key] === "string" ? event.meta[key] as string : "";
const indicatorNames = new Map(AREAS_SCHEMA.flatMap(area => area.indicators.map(indicator => [indicator.id, indicator.name] as const)));
const historyViews: Record<string, string> = { work: "la actividad de colegios", documents: "el historial de documentos", alerts: "las señales para revisar", all: "la auditoría general" };
const signalFields = ["signalRule", "signalAccount", "signalFrom", "signalTo"];
const dayLabel = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeZone: "America/Santiago" }).format(new Date(value + "T12:00:00Z")) : "Sin fecha registrada";
function clearSignal(params: URLSearchParams) { signalFields.forEach(key => params.delete(key)); }

function ResultBadge({ event }: { event: AdminAuditEventDto }) {
  const result = textMeta(event, "result");
  const label = result === "DELIVERED" ? "Entregado por el servidor" : result === "INTERRUPTED" ? "Entrega interrumpida" : result === "AUTHORIZED" ? "Entrega sin confirmar" : result === "DENIED" ? "Sin permiso" : result === "NOT_FOUND" ? "Archivo no disponible" : result === "REQUESTED" ? "Solicitud registrada" : "Registrado";
  return <span className={`inline-flex rounded-lg px-2 py-1 text-xs font-medium ${result === "DENIED" ? "bg-rose-50 text-rose-800" : ["AUTHORIZED", "INTERRUPTED"].includes(result) ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-700"}`}>{label}</span>;
}

function EventRow({ event, schoolLabel, platformAdmin }: { event: AdminAuditEventDto; schoolLabel: string; platformAdmin: boolean }) {
  const action = textMeta(event, "action") || event.type;
  const fileName = textMeta(event, "fileName");
  const history = action === "AUDIT_HISTORY_VIEWED";
  const target = history ? `${event.actorName} consultó ${historyViews[textMeta(event, "view")] || "el historial de actividad"}${textMeta(event, "schoolId") ? ` con filtro de ${schoolLabel}` : ""}` : fileName || indicatorNames.get(textMeta(event, "indicatorId")) || (action === "DOCUMENT_NOT_AVAILABLE" ? "El archivo solicitado no está disponible" : textMeta(event, "documentId") ? "Documento sin nombre en este registro" : action.startsWith("USER_") ? textMeta(event, "targetEmail") || "Cuenta de usuario" : ["LOGIN", "LOGOUT"].includes(event.type) ? "Cuenta de acceso" : action.startsWith("PROFILE_PREVIEW") ? "Vista de otro perfil" : "Cambios del colegio");
  return <li className="space-y-3 p-4 sm:p-5">
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-1 break-words [overflow-wrap:anywhere]"><p className="text-sm font-medium text-slate-600">{getAuditActionLabel(action)}</p><p className="font-semibold text-slate-900">{target}</p>{Number(event.meta?.fileCount) > 1 && <p className="text-xs text-slate-500">Parte de una operación de {Number(event.meta?.fileCount)} PDF</p>}</div>
      <div className="min-w-0 space-y-1 break-words text-sm [overflow-wrap:anywhere]"><p className="font-medium text-slate-900">{event.actorName}</p><p className="text-slate-600">{event.actorEmail}</p><p className="text-xs text-slate-500">{event.actorRoles.map(getRoleLabel).join(" · ")}</p><p className="pt-1 text-slate-700">{history ? `Colegio filtrado: ${textMeta(event, "schoolId") ? schoolLabel : "Todos los colegios"}` : schoolLabel}</p>{textMeta(event, "cycleId") && <p className="text-xs text-slate-500">Ciclo {textMeta(event, "cycleId")}</p>}</div>
      <div className="min-w-0 space-y-2 text-sm lg:text-right"><p className="text-slate-600">{dateLabel(event.at)}</p><ResultBadge event={event} /></div>
    </div>
    <details className="min-w-0 text-sm text-slate-600"><summary className="min-h-11 w-fit cursor-pointer rounded-lg py-3 font-medium text-slate-700">Ver detalle</summary><div className="space-y-3 rounded-xl bg-slate-50 p-3"><dl className="grid min-w-0 gap-3 sm:grid-cols-2">
      <div><dt>Acción</dt><dd className="mt-1 text-slate-800">{getAuditActionLabel(action)}</dd></div>
      <div><dt>Fecha y hora</dt><dd className="mt-1 text-slate-800">{dateLabel(event.at)}</dd></div>
      {history && <>
        <div><dt>Vista consultada</dt><dd className="mt-1 text-slate-800">{historyViews[textMeta(event, "view")] || "Historial de actividad"}</dd></div>
        <div><dt>Período consultado</dt><dd className="mt-1 text-slate-800">{textMeta(event, "from") && textMeta(event, "to") ? `${dayLabel(textMeta(event, "from"))} al ${dayLabel(textMeta(event, "to"))}` : "No quedó registrado en este evento"}</dd></div>
        <div><dt>Acción filtrada</dt><dd className="mt-1 text-slate-800">{textMeta(event, "filterAction") ? getAuditActionLabel(textMeta(event, "filterAction")) : event.meta && "filterAction" in event.meta ? "Todas las acciones" : "No quedó registrada en este evento"}</dd></div>
        {typeof event.meta?.searchApplied === "boolean" && <div><dt>Búsqueda de cuenta o archivo</dt><dd className="mt-1 text-slate-800">{event.meta.searchApplied ? "Se aplicó una búsqueda" : "Sin búsqueda adicional"}</dd></div>}
        {Number(event.meta?.page) > 0 && <div><dt>Página consultada</dt><dd className="mt-1 text-slate-800">{Number(event.meta?.page)}</dd></div>}
      </>}
      {fileName && <div className="break-words [overflow-wrap:anywhere]"><dt>Archivo</dt><dd className="mt-1 text-slate-800">{fileName}</dd></div>}
      {textMeta(event, "indicatorId") && <div className="min-w-0 break-words [overflow-wrap:anywhere]"><dt>Indicador</dt><dd className="mt-1 text-slate-800">{indicatorNames.get(textMeta(event, "indicatorId")) || textMeta(event, "indicatorId")}</dd></div>}
      {Number(event.meta?.sizeBytes) > 0 && <div><dt>Tamaño del archivo</dt><dd className="mt-1 text-slate-800">{(Number(event.meta?.sizeBytes) / 1024).toLocaleString("es-CL", { maximumFractionDigits: 1 })} KB</dd></div>}
      {textMeta(event, "submissionStatus") && <div><dt>Estado del envío</dt><dd className="mt-1 text-slate-800">{textMeta(event, "submissionStatus")}</dd></div>}
    </dl>
      {platformAdmin && <details className="min-w-0 border-t border-slate-200 pt-1"><summary className="min-h-11 w-fit cursor-pointer rounded-lg py-3 font-medium">Datos técnicos</summary><dl className="grid min-w-0 gap-3 sm:grid-cols-2">
        <div className="break-words [overflow-wrap:anywhere]"><dt>Identificador del registro</dt><dd className="mt-1">{event.id}</dd></div>
        {textMeta(event, "documentId") && <div className="break-words [overflow-wrap:anywhere]"><dt>Identificador del documento</dt><dd className="mt-1">{textMeta(event, "documentId")}</dd></div>}
        {textMeta(event, "operationId") && <div className="break-words [overflow-wrap:anywhere]"><dt>Identificador de operación</dt><dd className="mt-1">{textMeta(event, "operationId")}</dd></div>}
        {textMeta(event, "ipAddress") && <div className="break-words [overflow-wrap:anywhere]"><dt>Dirección de conexión</dt><dd className="mt-1">{textMeta(event, "ipAddress")}</dd></div>}
      </dl></details>}
    </div></details>
  </li>;
}

function SchoolWorkRow({ label, group, onFilter }: { label: string; group?: ActivityReport["schoolActivity"][number]; onFilter: () => void }) {
  return <li className="grid min-w-0 gap-3 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_auto] lg:items-center">
    <div className="min-w-0 break-words"><h2 className="font-semibold text-slate-900">{label}</h2></div>
    <div className="min-w-0 break-words text-sm [overflow-wrap:anywhere]">{group ? <><p className="font-medium text-slate-800">{getAuditActionLabel(textMeta(group.lastAction, "action"))}</p><p className="mt-1 text-slate-600">{group.lastAction.actorName} · {dateLabel(group.lastAction.at)}</p><p className="mt-1 text-xs text-slate-500">{group.actionCount} acciones guardadas en el período</p></> : <p className="text-slate-500">Sin cambios de cuentas del colegio registrados en este período.</p>}</div>
    <button type="button" onClick={onFilter} className="fni-toolbar-button">Ver actividad</button>
  </li>;
}

export default function AdminAudit() {
  const [params, setParams] = useSearchParams();
  const [directory, setDirectory] = useState<{ schools: SchoolSummaryDto[]; cycles: CycleSummaryDto[] } | null>(null);
  const [directoryError, setDirectoryError] = useState("");
  const [loaded, setLoaded] = useState<{ key: string; data: ActivityReport } | null>(null);
  const [failure, setFailure] = useState<{ key: string; text: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const recordsHeading = useRef<HTMLHeadingElement>(null);
  const focusRecords = useRef(false);
  const today = dayFormat.format(new Date());
  const view: View = ["work", "documents", "alerts", "all"].includes(params.get("view") || "") ? params.get("view") as View : "work";
  const from = params.get("from") || pastDay(today, 6), to = params.get("to") || today;
  const schoolId = params.get("schoolId") || "", search = params.get("q") || "", action = params.get("action") || "";
  const cycleId = params.get("cycleId") || (view === "work" ? directory?.cycles.find(cycle => cycle.status === "OPEN" && !cycle.isClosed)?.id || directory?.cycles[0]?.id || "" : "");
  const page = params.get("page") || "1";
  const query = new URLSearchParams({ view, from, to, schoolId, cycleId, q: search, action, page, pageSize: "25" });
  if (view === "documents") signalFields.forEach(key => { const value = params.get(key); if (value) query.set(key, value); });
  const queryString = query.toString();
  const requestKey = `${refresh}:${queryString}`;
  const data = loaded?.key === requestKey ? loaded.data : null;
  const signalAccount = view === "documents" ? params.get("signalAccount") : null;
  const error = failure?.key === requestKey ? failure.text : "";
  const platformAdmin = hasRole(getUser(), "PLATFORM_ADMIN");
  const schoolNames = useMemo(() => new Map(directory?.schools.map(school => [school.id, formatSchoolDisplayName(school)])), [directory]);
  const schoolLabel = (event: AdminAuditEventDto) => schoolNames.get(textMeta(event, "schoolId") || event.actorSchoolId || "") || "Sin colegio indicado en el registro";

  useEffect(() => {
    let active = true;
    void Promise.all([listSchools(), listCycles()]).then(([schools, cycles]) => { if (active) { setDirectory({ schools: [...schools].sort((a, b) => a.name.localeCompare(b.name, "es")), cycles }); setDirectoryError(""); } }, () => { if (active) setDirectoryError("No se pudieron cargar los colegios y ciclos. Actualiza para volver a intentarlo."); });
    return () => { active = false; };
  }, [refresh]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void listActivity(new URLSearchParams(queryString)).then(report => { if (active) { setLoaded({ key: requestKey, data: report }); setFailure(null); } }, cause => { if (active) setFailure({ key: requestKey, text: cause instanceof Error ? cause.message : "No se pudo consultar la actividad. Inténtalo nuevamente." }); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [queryString, requestKey]);

  useEffect(() => {
    if (data && focusRecords.current && recordsHeading.current) {
      focusRecords.current = false;
      recordsHeading.current.focus();
      recordsHeading.current.scrollIntoView({ block: "start" });
    }
  }, [data]);

  function choose(key: string, value: string) {
    setParams(current => { const next = new URLSearchParams(current); next.delete("page"); clearSignal(next); if (value) next.set(key, value); else next.delete(key); if (key === "view") next.delete("action"); return next; }, { replace: true });
  }
  function goPage(nextPage: number) { setParams(current => { const next = new URLSearchParams(current); next.set("page", String(nextPage)); return next; }, { replace: true }); }
  const schoolActivity = new Map(data?.schoolActivity.map(group => [group.schoolId, group]));
  const followedSchools = directory?.schools.filter(school => (!schoolId || school.id === schoolId) && (!search || schoolActivity.has(school.id))) || [];
  function showSchoolActivity(id: string) {
    if (schoolId === id) { recordsHeading.current?.focus(); recordsHeading.current?.scrollIntoView({ block: "start" }); }
    else { focusRecords.current = true; choose("schoolId", id); }
  }

  return <div className="fni-page-shell">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h1 className="fni-page-title">Actividad y seguridad</h1><p className="fni-page-subtitle">Revisa los cambios de los colegios y el acceso a sus documentos.</p></div><button type="button" onClick={() => setRefresh(value => value + 1)} className="fni-toolbar-button">Actualizar</button></div>
    <nav aria-label="Vistas de actividad" className="flex flex-wrap gap-2">{([{ id: "work", label: "Actividad de colegios" }, { id: "documents", label: "Historial de documentos" }, { id: "alerts", label: "Señales para revisar" }, ...(platformAdmin ? [{ id: "all", label: "Auditoría general" }] : [])]).map(tab => <button key={tab.id} type="button" aria-pressed={view === tab.id} onClick={() => choose("view", tab.id)} className={view === tab.id ? "fni-toolbar-button-primary" : "fni-toolbar-button"}>{tab.label}</button>)}</nav>
    <div className="fni-data-panel space-y-3"><div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="min-w-0 lg:col-span-2"><label htmlFor="activity-search" className="fni-field-label">Buscar cuenta o archivo</label><input id="activity-search" type="search" value={search} onChange={event => choose("q", event.target.value)} placeholder="Nombre, correo o documento" className={fieldClass} /></div>
      <div className="min-w-0"><label htmlFor="activity-school" className="fni-field-label">Colegio</label><select id="activity-school" value={schoolId} disabled={!directory} onChange={event => choose("schoolId", event.target.value)} className={fieldClass}><option value="">Todos los colegios</option>{directory?.schools.map(school => <option key={school.id} value={school.id}>{formatSchoolDisplayName(school)}</option>)}</select></div>
      <div className="min-w-0"><label htmlFor="activity-cycle" className="fni-field-label">Ciclo</label><select id="activity-cycle" value={cycleId} disabled={!directory} onChange={event => choose("cycleId", event.target.value)} className={fieldClass}>{view !== "work" && <option value="">Todos los ciclos</option>}{directory?.cycles.map(cycle => <option key={cycle.id} value={cycle.id}>{cycle.name}</option>)}</select></div>
      <div className="min-w-0"><label htmlFor="activity-from" className="fni-field-label">Desde</label><input id="activity-from" type="date" value={from} onChange={event => choose("from", event.target.value)} className={fieldClass} /></div>
      <div className="min-w-0"><label htmlFor="activity-to" className="fni-field-label">Hasta</label><input id="activity-to" type="date" value={to} onChange={event => choose("to", event.target.value)} className={fieldClass} /></div>
      {view === "documents" || view === "all" ? <div className="min-w-0 sm:col-span-2"><label htmlFor="activity-action" className="fni-field-label">Acción</label><select id="activity-action" value={action} onChange={event => choose("action", event.target.value)} className={fieldClass}><option value="">Todas las acciones</option>{[...actionOptions, ...(view === "all" ? ["DOCUMENT_MUTATION_REQUESTED", "AUDIT_HISTORY_VIEWED", "LOGIN", "LOGOUT", "USER_CREATED", "USER_UPDATED", "USER_PASSWORD_RESET"] : [])].map(value => <option key={value} value={value}>{getAuditActionLabel(value)}</option>)}</select></div> : <p className="self-end py-2 text-sm text-slate-500 sm:col-span-2">Fechas y horas de Chile continental. Puedes consultar períodos anteriores.</p>}
    </div><div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"><span>Los resúmenes usan el mismo período y los mismos filtros que los registros.</span><button type="button" onClick={() => setParams({ view }, { replace: true })} className="min-h-11 rounded-lg px-2 font-medium underline underline-offset-4">Restablecer filtros</button></div></div>
    {directoryError && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{directoryError}</p>}
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><p>{error}</p><button type="button" onClick={() => setRefresh(value => value + 1)} className="fni-toolbar-button">Reintentar</button></div>}
    {!data && !error && <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Consultando el período seleccionado…</p>}
    {data && <>
      {data.demonstration && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">Demostración local: estos registros corresponden a pruebas, no al trabajo real de los colegios.</p>}
      {(!data.health.storageHealthy || !data.health.localIntegrity) && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">El registro de seguridad requiere revisión del administrador de plataforma. Algunas operaciones pueden quedar temporalmente bloqueadas.</p>}
      {data.health.storageHealthy && data.health.lastFailureAt && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">El registro se recuperó de una incidencia el {dateLabel(data.health.lastFailureAt)}. El administrador de plataforma debe revisar la cobertura de ese momento.</p>}
      {signalAccount && <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950"><p className="min-w-0 flex-1 basis-60 break-words [overflow-wrap:anywhere]">Registros que originaron la señal para {signalAccount}, entre {dateLabel(params.get("signalFrom"))} y {dateLabel(params.get("signalTo"))}. Se muestran solo las acciones de esa señal.</p><button type="button" onClick={() => choose("view", "alerts")} className="fni-toolbar-button">Volver a señales</button></div>}
      {view === "documents" && <><div className="grid gap-3 sm:grid-cols-3 sm:[&>div>div:first-child]:min-h-10"><MetricCard title="PDF solicitados para ver" value={data.summary.views} /><MetricCard title="PDF solicitados para descargar" value={data.summary.downloads} tone="blue" /><MetricCard title="Documentos eliminados" value={data.summary.deletions} tone="rose" /></div><div className="grid gap-3 sm:grid-cols-2 sm:[&>div>div:first-child]:min-h-10"><MetricCard title="Accesos bloqueados por permisos" value={data.summary.denied} tone="amber" subtitle="Se impidió el acceso al documento." /><MetricCard title="Archivos no disponibles" value={data.summary.unavailable} subtitle="El archivo no se encontró o ya no está disponible. No cuenta como bloqueo por permisos." /></div></>}
      {view === "all" && <div className="grid gap-3 sm:grid-cols-3 sm:[&>div>div:first-child]:min-h-10"><MetricCard title="Eventos registrados" value={data.total} /><MetricCard title="PDF solicitados para descargar" value={data.summary.downloads} tone="blue" /><MetricCard title="Documentos eliminados" value={data.summary.deletions} tone="rose" /></div>}
      {view === "work" && <>
        <div className="grid gap-3 sm:grid-cols-3 sm:[&>div>div:first-child]:min-h-10"><MetricCard title="Colegios con cambios guardados" value={data.schoolActivity.length} /><MetricCard title="Acciones guardadas" value={data.summary.total} tone="blue" /><MetricCard title="PDF cargados o reemplazados" value={data.summary.uploads} tone="emerald" /></div>
        <p className="text-sm leading-6 text-slate-600">Muestra quién guardó respuestas, cargó documentos o registró otros cambios, y cuándo. Solo cuenta la actividad de cuentas Colegio con los filtros elegidos; no mide tiempo conectado.</p>
        {followedSchools.length ? <ul aria-label="Actividad por colegio" className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{followedSchools.map(school => <SchoolWorkRow key={school.id} label={schoolNames.get(school.id) || school.name} group={schoolActivity.get(school.id)} onFilter={() => showSchoolActivity(school.id)} />)}</ul> : <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600">No hay actividad de cuentas Colegio que coincida con la búsqueda.</p>}
      </>}
      {view === "alerts" && <>
        <div className="grid gap-3 sm:grid-cols-3 sm:[&>div>div:first-child]:min-h-10"><MetricCard title="Señales para revisar" value={data.signals.length} tone="amber" /><MetricCard title="Cuentas involucradas" value={new Set(data.signals.map(signal => signal.actorEmail)).size} /><MetricCard title="Accesos bloqueados por permisos" value={data.summary.denied} tone="rose" /></div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><p>Estas señales requieren revisión humana. No confirman un robo de información ni bloquean cuentas automáticamente.</p><details className="mt-1"><summary className="min-h-11 w-fit cursor-pointer rounded py-3 font-medium">Criterios utilizados</summary><p>En una ventana de 10 minutos: solicitudes de descarga de 20 PDF distintos, eliminación de 5 documentos distintos o 5 accesos bloqueados por permisos. Los archivos no disponibles no activan esta última señal. Son criterios iniciales que debemos validar con TI y el uso real.</p></details></div>
        {data.signals.length ? <ul className="space-y-3" aria-label="Señales detectadas">{data.signals.map(signal => <li key={signal.id} className="fni-data-panel"><div className="flex min-w-0 flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1 basis-60 break-words [overflow-wrap:anywhere]"><h2 className="font-semibold text-slate-900">{signal.title}</h2><p className="mt-2 text-sm text-slate-700">{signal.actorName} · {signal.actorEmail}</p><p className="mt-1 text-sm text-slate-600">{signal.count} {signal.rule === "denials" ? "intentos" : "documentos distintos"} en {signal.windowMinutes} minutos · {dateLabel(signal.at)}</p><p className="mt-1 text-sm text-slate-600">{signal.schools.map(id => schoolNames.get(id) || id).join(" · ") || "Sin colegio identificado"}</p></div><button type="button" className="fni-toolbar-button" onClick={() => setParams(current => { const next = new URLSearchParams(current); next.set("view", "documents"); next.delete("q"); next.set("signalRule", signal.rule); next.set("signalAccount", signal.actorEmail); next.set("signalFrom", signal.from); next.set("signalTo", signal.at); next.delete("action"); next.delete("page"); return next; }, { replace: true })}>Ver registros</button></div></li>)}</ul> : <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600">No se detectaron señales para estos filtros.</p>}
      </>}
      {view !== "alerts" && <section aria-label={view === "work" ? "Cambios de cuentas de colegio" : view === "all" ? "Auditoría general" : "Historial de documentos"} className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 ref={recordsHeading} tabIndex={-1} className="scroll-mt-52 rounded text-base font-semibold">{view === "work" ? "Cambios guardados" : view === "all" ? "Registros de auditoría" : "Registros de documentos"}</h2><p role="status" className="text-sm text-slate-600">{data.total} {data.total === 1 ? "registro" : "registros"} · página {data.page} de {data.pageCount}</p></div>{view === "documents" && <p className="text-sm leading-6 text-slate-600">Las aperturas y descargas se registran desde esta actualización. Una entrega del servidor no demuestra lectura ni uso posterior del archivo.</p>}{data.items.length ? <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">{data.items.map(event => <EventRow key={event.id} event={event} schoolLabel={schoolLabel(event)} platformAdmin={platformAdmin} />)}</ul> : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">No hay registros que coincidan con estos filtros.</p>}{data.pageCount > 1 && <nav aria-label="Páginas de actividad" className="flex flex-wrap items-center justify-between gap-2"><button type="button" disabled={data.page === 1} onClick={() => goPage(data.page - 1)} className="fni-toolbar-button disabled:opacity-40">Anterior</button><p className="text-sm text-slate-600">{data.page} de {data.pageCount}</p><button type="button" disabled={data.page === data.pageCount} onClick={() => goPage(data.page + 1)} className="fni-toolbar-button disabled:opacity-40">Siguiente</button></nav>}</section>}
      {platformAdmin && <details className="fni-data-panel text-sm leading-6 text-slate-600"><summary className="min-h-11 w-fit cursor-pointer rounded py-3 font-medium text-slate-800">Alcance y protección del registro</summary><p>Los nuevos registros de acceso a documentos se copian a un historial local con verificación de integridad. Las cuentas de la plataforma no pueden editarlo ni borrarlo desde el portal. Los registros anteriores pueden tener información incompleta.</p><p className="mt-2">La protección frente a alguien con control del servidor requiere una copia externa y permisos de infraestructura. Ese respaldo y el plazo de conservación deben coordinarse con TI.</p></details>}
    </>}
  </div>;
}
