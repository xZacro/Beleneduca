import { useEffect, useMemo, useState } from "react";

import type { AdminSessionDto, AdminSessionStatus } from "../../shared/admin/apiContracts";
import { listSessions } from "../../shared/admin/client";
import AccessRecoveryRequests from "./AccessRecoveryRequests";
import MetricCard from "../../shared/ui/MetricCard";

// Monitor de sesiones: vista de observabilidad para accesos, agentes y actividad reciente.
function formatDate(value: string | null) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatRelative(value: string | null) {
  if (!value) return "-";

  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return value;

  const diffMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));

  if (diffMinutes < 1) return "Recién";
  if (diffMinutes < 60) return `Hace ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  return `Hace ${diffDays} d`;
}

function statusLabel(status: AdminSessionStatus) {
  if (status === "ONLINE") return "Activo";
  if (status === "IDLE") return "En pausa";
  if (status === "REVOKED") return "Revocada";
  return "Desconectado";
}

function statusTone(status: AdminSessionStatus) {
  if (status === "ONLINE") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "IDLE") return "border-amber-200 bg-amber-50 text-amber-800";
  if (status === "REVOKED") return "border-rose-200 bg-rose-50 text-rose-800";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function roleLabel(role: string) {
  if (role === "PLATFORM_ADMIN") return "Administrador de plataforma";
  if (role === "ADMIN") return "Administrador";
  if (role === "FUNDACION") return "Fundación";
  return "Colegio";
}

export default function AdminSessions() {
  const [sessions, setSessions] = useState<AdminSessionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AdminSessionStatus>("ALL");
  const [recoveryRefresh, setRecoveryRefresh] = useState(0);

  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      // Las sesiones cambian a menudo, por eso siempre recargamos desde la API.
      const rows = await listSessions();
      setSessions(rows);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los accesos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const visibleSessions = useMemo(() => {
    const term = search.trim().toLowerCase();

    return [...sessions]
      .filter((session) => {
        // Busqueda por metadatos de acceso, no solo por nombre.
        const haystack =
          `${session.userName} ${session.userEmail} ${session.userAgent ?? ""} ${session.ipAddress ?? ""}`.toLowerCase();
        const matchesSearch = !term || haystack.includes(term);
        const matchesStatus = statusFilter === "ALL" || session.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((left, right) => {
        const leftDate = left.lastSeenAt ? new Date(left.lastSeenAt).getTime() : 0;
        const rightDate = right.lastSeenAt ? new Date(right.lastSeenAt).getTime() : 0;
        return rightDate - leftDate;
      });
  }, [search, sessions, statusFilter]);

  const metrics = useMemo(() => {
    const total = sessions.length;
    const online = sessions.filter((session) => session.status === "ONLINE").length;
    const idle = sessions.filter((session) => session.status === "IDLE").length;
    const revoked = sessions.filter((session) => session.status === "REVOKED").length;

    return { total, online, idle, revoked };
  }, [sessions]);

  return (
    <div className="fni-page-shell">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="fni-page-title">Accesos</h1>
          <p className="fni-page-subtitle">
            Estado actual de accesos, últimos ingresos y revocaciones.
          </p>
        </div>

        <button type="button" onClick={() => { void load(); setRecoveryRefresh(value => value + 1); }} className="fni-toolbar-button">
          Actualizar
        </button>
      </div>

      <AccessRecoveryRequests refreshKey={recoveryRefresh} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Total" value={metrics.total} />
        <MetricCard title="Activos" value={metrics.online} tone="green" />
        <MetricCard title="En pausa" value={metrics.idle} tone="amber" />
        <MetricCard title="Revocadas" value={metrics.revoked} tone="rose" />
      </div>
      <div className="fni-data-panel p-4">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <label htmlFor="ui-sessions-field-1" className="fni-field-label">Buscar</label>
            <input id="ui-sessions-field-1"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Usuario, email, IP o navegador"
              className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="ui-sessions-field-2" className="fni-field-label">Estado</label>
            <select id="ui-sessions-field-2"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "ALL" | AdminSessionStatus)}
              className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
            >
              <option value="ALL">Todos</option>
              <option value="ONLINE">Activo</option>
              <option value="IDLE">En pausa</option>
              <option value="OFFLINE">Desconectado</option>
              <option value="REVOKED">Revocadas</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section aria-label="Sesiones registradas" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Sesiones registradas</h2>
          <p role="status" className="text-sm text-slate-600">
            {visibleSessions.length} {visibleSessions.length === 1 ? "acceso" : "accesos"}
          </p>
        </div>
        {loading ? (
          <p role="status" className="text-sm text-slate-600">Cargando accesos…</p>
        ) : !visibleSessions.length ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-600">
            No hay accesos para los filtros actuales.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {visibleSessions.map(session => (
              <li key={session.id} className="grid min-w-0 gap-4 p-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-1">
                  <p className="break-words font-semibold text-slate-900">{session.userName}</p>
                  <p className="break-all text-sm text-slate-600">{session.userEmail}</p>
                  <p className="text-xs text-slate-500">{session.roles.map(roleLabel).join(", ")}</p>
                </div>
                <div className="min-w-0 space-y-2">
                  <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusTone(session.status)}`}>
                    {statusLabel(session.status)}
                  </span>
                  <p className="text-xs text-slate-500">Última actividad</p>
                  <p className="text-sm text-slate-700">{formatRelative(session.lastSeenAt)} · {formatDate(session.lastSeenAt)}</p>
                </div>
                <details className="min-w-0 text-sm">
                  <summary className="min-h-11 cursor-pointer rounded py-3 font-medium text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700">
                    Detalle del acceso
                  </summary>
                  <dl className="space-y-3 rounded-xl bg-slate-50 p-3">
                    <div>
                      <dt className="text-xs text-slate-500">Ingreso</dt>
                      <dd className="mt-1 text-slate-700">{formatDate(session.lastLoginAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Salida</dt>
                      <dd className="mt-1 text-slate-700">{formatDate(session.lastLogoutAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Dirección de conexión</dt>
                      <dd className="mt-1 break-all text-slate-700">{session.ipAddress ?? "Sin registro"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Navegador</dt>
                      <dd className="mt-1 break-words text-slate-700 [overflow-wrap:anywhere]">{session.userAgent ?? "Sin registro"}</dd>
                    </div>
                  </dl>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
