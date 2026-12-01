import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ROUTES } from "../../app/routes/routeConfig";
import type {
  AdminAuditEventDto,
  AdminSessionDto,
  AdminUserDto,
  CycleSummaryDto,
} from "../../shared/admin/apiContracts";
import { listAuditEvents, listCycles, listSessions, listUsers } from "../../shared/admin/client";
import { getRoleLabel, getUser, type Role } from "../../shared/auth";
import { reopenManagementCycle } from "../../shared/management/client";
import { ProfilePreviewForm } from "../../shared/ProfilePreviewControls";

const PERMISSION_ROWS = [
  { name: "Documentos y seguimiento", values: ["Todos los colegios", "Todos los colegios", "Todos los colegios", "Su colegio"] },
  { name: "Gestionar cuentas de colegio", values: ["Sí", "Sí", "—", "—"] },
  { name: "Gestionar administradores y perfiles", values: ["Sí", "—", "—", "—"] },
  { name: "Reabrir ciclos con un motivo", values: ["Sí", "—", "—", "—"] },
  { name: "Ver la actividad de todos los administradores", values: ["Sí", "—", "—", "—"] },
];

const COMPARED_ROLES: Role[] = ["PLATFORM_ADMIN", "ADMIN", "FUNDACION", "COLEGIO"];

function dateLabel(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function PlatformDashboard() {
  const user = getUser();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [cycles, setCycles] = useState<CycleSummaryDto[]>([]);
  const [sessions, setSessions] = useState<AdminSessionDto[]>([]);
  const [audit, setAudit] = useState<AdminAuditEventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [cycleToReopen, setCycleToReopen] = useState<CycleSummaryDto | null>(null);
  const [reason, setReason] = useState("");
  const [reopening, setReopening] = useState(false);
  const [reopenError, setReopenError] = useState<string | null>(null);
  const reopenDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function load() {
      try {
        const [nextUsers, nextCycles, nextSessions, nextAudit] = await Promise.all([
          listUsers(), listCycles(), listSessions(), listAuditEvents(),
        ]);
        if (cancelled) return;
        setUsers(nextUsers);
        setCycles(nextCycles);
        setSessions(nextSessions);
        setAudit(nextAudit);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar tu panel.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [refresh]);

  useEffect(() => {
    if (cycleToReopen) reopenDialog.current?.showModal();
  }, [cycleToReopen]);

  const team = users.filter((person) =>
    person.roles.some((role) => role === "ADMIN" || role === "PLATFORM_ADMIN")
  );
  const activeTeam = team.filter((person) => person.status === "ACTIVE").length;
  const activeSessions = sessions.filter((session) => session.status === "ONLINE").length;
  const highlightedCycle = searchParams.get("cycleId");

  const beginReopen = (cycle: CycleSummaryDto) => {
    setCycleToReopen(cycle);
    setReason("");
    setReopenError(null);
  };

  const confirmReopen = async () => {
    if (!cycleToReopen || !reason.trim() || reopening) return;
    setReopening(true);
    setReopenError(null);
    try {
      const reopened = await reopenManagementCycle(cycleToReopen.id, reason.trim());
      setCycles((current) => current.map((cycle) => cycle.id === reopened.id ? reopened : cycle));
      setNotice("Se reabrió " + reopened.name + ". El motivo quedó registrado en Actividad.");
      reopenDialog.current?.close();
      setRefresh((current) => current + 1);
    } catch (reopenFailure) {
      setReopenError(reopenFailure instanceof Error ? reopenFailure.message : "No se pudo reabrir el ciclo.");
    } finally {
      setReopening(false);
    }
  };

  return (
    <div className="fni-page-shell">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">Hola, {user?.name.split(" ")[0]}</p>
          <h1 className="fni-page-title mt-1">Administración de plataforma</h1>
        </div>
        <button type="button" className="fni-toolbar-button" onClick={() => setRefresh((current) => current + 1)} disabled={loading}>
          {loading ? "Actualizando…" : "Actualizar"}
        </button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

      <section className="fni-data-panel space-y-4 p-4 sm:p-5" aria-labelledby="platform-previews-heading">
        <div>
          <h2 id="platform-previews-heading" className="text-lg font-semibold text-slate-900">Revisar otros perfiles</h2>
          <p className="mt-1 text-sm text-slate-600">Elige un perfil para recorrer sus pantallas. La vista comienza en modo de solo lectura.</p>
        </div>
        <ProfilePreviewForm />
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <Link to={ROUTES.admin.users} className="fni-data-panel block p-5 transition hover:border-slate-400">
          <h2 className="font-semibold text-slate-900">Usuarios y permisos</h2>
          <p className="mt-2 text-sm text-slate-600">Crea cuentas y asigna el perfil de cada persona.</p>
          <p className="mt-4 text-sm font-semibold text-slate-900">{loading ? "Cargando…" : activeTeam + " administradores activos"}</p>
        </Link>
        <Link to={ROUTES.admin.sessions} className="fni-data-panel block p-5 transition hover:border-slate-400">
          <h2 className="font-semibold text-slate-900">Accesos</h2>
          <p className="mt-2 text-sm text-slate-600">Consulta las sesiones y el último acceso de cada usuario.</p>
          <p className="mt-4 text-sm font-semibold text-slate-900">{loading ? "Cargando…" : activeSessions + " sesiones activas"}</p>
        </Link>
        <Link to={ROUTES.admin.audit} className="fni-data-panel block p-5 transition hover:border-slate-400">
          <h2 className="font-semibold text-slate-900">Actividad completa</h2>
          <p className="mt-2 text-sm text-slate-600">Revisa los cambios de todos los perfiles y sus responsables.</p>
          <p className="mt-4 text-sm font-semibold text-slate-900">{loading ? "Cargando…" : audit.filter((event) => event.type === "CHANGE").length + " cambios en el historial reciente"}</p>
        </Link>
      </div>

      <section className="fni-data-panel p-4 sm:p-5" aria-labelledby="platform-team-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="platform-team-heading" className="text-lg font-semibold text-slate-900">Equipo administrador</h2>
          <Link to={ROUTES.admin.users} className="text-sm font-semibold text-slate-700 underline underline-offset-4">Gestionar usuarios</Link>
        </div>
        {loading ? <p className="text-sm text-slate-600">Cargando equipo…</p> : (
          <ul className="divide-y divide-slate-100">
            {team.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{person.name}</span>
                    {person.email === user?.email && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-800">Tú</span>}
                    <span className={"text-xs " + (person.status === "ACTIVE" ? "text-emerald-700" : "text-slate-500")}>
                      {person.status === "ACTIVE" ? "Activo" : person.status === "INVITED" ? "Invitado" : "Deshabilitado"}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-sm text-slate-600">
                    {person.roles.map(getRoleLabel).join(" · ")}
                  </p>
                </div>
                <Link className="fni-toolbar-button" to={ROUTES.admin.users + "?userId=" + encodeURIComponent(person.id)} aria-label={"Editar perfil de " + person.name}>Editar perfil</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="fni-data-panel p-4 sm:p-5" aria-labelledby="platform-cycles-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="platform-cycles-heading" className="text-lg font-semibold text-slate-900">Ciclos</h2>
          <Link to={ROUTES.foundation.dashboard} className="text-sm font-semibold text-slate-700 underline underline-offset-4">Gestionar ciclos</Link>
        </div>
        {loading ? <p className="text-sm text-slate-600">Cargando ciclos…</p> : (
          <ul className="divide-y divide-slate-100">
            {cycles.map((cycle) => (
              <li key={cycle.id} className={"flex flex-wrap items-center justify-between gap-3 py-3 " + (highlightedCycle === cycle.id ? "rounded-lg bg-slate-50 px-3" : "")}>
                <div>
                  <p className="font-semibold text-slate-900">{cycle.name}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{cycle.isClosed ? "Cerrado" : cycle.status === "ARCHIVED" ? "Archivado" : "Abierto"}</p>
                </div>
                {cycle.isClosed ? (
                  <button type="button" className="fni-toolbar-button" onClick={() => beginReopen(cycle)}>Reabrir ciclo</button>
                ) : (
                  <Link className="fni-toolbar-button" to={ROUTES.foundation.dashboard + "?cycleId=" + encodeURIComponent(cycle.id)}>Ver ciclo</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="fni-data-panel p-4 sm:p-5">
        <summary className="cursor-pointer font-semibold text-slate-900">Ver permisos por perfil</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th scope="col" className="py-3 pr-4 font-semibold">Acción</th>
                {COMPARED_ROLES.map((role) => <th key={role} scope="col" className="px-3 py-3 font-semibold">{getRoleLabel(role)}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_ROWS.map((permission) => (
                <tr key={permission.name} className="border-b border-slate-100">
                  <th scope="row" className="py-3 pr-4 font-medium">{permission.name}</th>
                  {permission.values.map((value, index) => <td key={index} className="px-3 py-3 text-slate-600">{value}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {audit.length > 0 && (
        <p className="text-xs text-slate-500">Última actividad registrada el {dateLabel(audit[0].at)}.</p>
      )}

      <dialog
        ref={reopenDialog}
        onClose={() => setCycleToReopen(null)}
        onCancel={(event) => { if (reopening) event.preventDefault(); }}
        className="w-[calc(100%_-_2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/40"
        aria-labelledby="platform-reopen-title"
      >
        <h2 id="platform-reopen-title" className="text-xl font-semibold">¿Reabrir {cycleToReopen?.name}?</h2>
        <p className="mt-2 text-sm text-slate-600">Los usuarios podrán volver a editar este ciclo. El motivo quedará en el historial.</p>
        <label htmlFor="platform-reopen-reason" className="mt-4 block text-sm font-semibold">Motivo de la reapertura</label>
        <textarea id="platform-reopen-reason" value={reason} onChange={(event) => setReason(event.target.value)} rows={3} disabled={reopening} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" autoFocus />
        {reopenError && <p role="alert" className="mt-3 text-sm text-rose-700">{reopenError}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className="fni-toolbar-button" disabled={reopening} onClick={() => reopenDialog.current?.close()}>Cancelar</button>
          <button type="button" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={!reason.trim() || reopening} onClick={() => void confirmReopen()}>
            {reopening ? "Reabriendo…" : "Reabrir ciclo"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
