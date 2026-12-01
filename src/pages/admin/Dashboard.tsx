import { getAuditActionLabel as friendlyActionLabel } from "../../shared/admin/auditLabels";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ROUTES } from "../../app/routes/routeConfig";
import type {
  AdminAuditEventDto,
  AdminSessionDto,
  AdminUserDto,
  SchoolSummaryDto,
} from "../../shared/admin/apiContracts";
import { listAuditEvents, listSchools, listSessions, listUsers } from "../../shared/admin/client";
import { getManagementDashboard } from "../../shared/management/client";
import MetricCard from "../../shared/ui/MetricCard";
import type { ManagementDashboardDto } from "../../shared/management/apiContracts";
import { useCycleOptions } from "../../shared/useCycleOptions";

// Centro de control administrativo: usuarios, sesiones, auditoria y salud del ciclo.
type Tone = "blue" | "amber" | "green" | "rose" | "slate";

function surfaceTone(tone: Tone) {
  if (tone === "blue") return "border-blue-200 bg-blue-50";
  if (tone === "amber") return "border-amber-200 bg-amber-50";
  if (tone === "green") return "border-emerald-200 bg-emerald-50";
  if (tone === "rose") return "border-rose-200 bg-rose-50";
  return "border-slate-200 bg-slate-50";
}

function badgeTone(tone: Tone) {
  if (tone === "blue") return "border-blue-200 bg-blue-50 text-blue-800";
  if (tone === "amber") return "border-amber-200 bg-amber-50 text-amber-800";
  if (tone === "green") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (tone === "rose") return "border-rose-200 bg-rose-50 text-rose-800";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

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

function isSameDay(value: string | null) {
  if (!value) return false;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function getMetaAction(event: AdminAuditEventDto) {
  const action = event.meta?.action;
  return typeof action === "string" ? action : null;
}

function eventLabel(type: AdminAuditEventDto["type"]) {
  if (type === "LOGIN") return "Ingreso";
  if (type === "LOGOUT") return "Salida";
  if (type === "HEARTBEAT") return "Actividad";
  if (type === "ROLE_SWITCH") return "Vista de perfil";
  return "Cambio";
}


function summarizeAuditEvent(event: AdminAuditEventDto) {
  const action = getMetaAction(event);

  if (action === "USER_CREATED") {
    return `Creó el usuario ${String(event.meta?.targetEmail ?? "nuevo")}.`;
  }

  if (action === "USER_UPDATED") {
    return `Actualizó el usuario ${String(event.meta?.targetEmail ?? "seleccionado")}.`;
  }

  if (action === "USER_PASSWORD_RESET") {
    return `Restableció la contraseña de ${String(event.meta?.targetEmail ?? "un usuario")}.`;
  }

  if (action === "PASSWORD_RECOVERY_REQUESTED") {
    return `Solicitó recuperación de contraseña para ${String(event.meta?.requesterEmail ?? event.actorEmail ?? "un usuario")}.`;
  }

  if (action === "PASSWORD_RECOVERY_RESOLVED") {
    return `Marcó como resuelta la solicitud de recuperación de ${String(
      event.meta?.requesterEmail ?? event.actorEmail ?? "un usuario"
    )}.`;
  }

  if (action === "CYCLE_CREATED") {
    return `Abrió ${String(event.meta?.cycleName ?? "un nuevo ciclo")}.`;
  }

  if (action === "CYCLE_UPDATED") {
    return `Actualizó la configuración de ${String(event.meta?.cycleName ?? "un ciclo")}.`;
  }

  if (action === "CYCLE_REOPENED") {
    return `Reabrió ${String(event.meta?.cycleName ?? "el ciclo seleccionado")}.`;
  }

  if (action === "CYCLE_CLOSED") {
    return `Cerró ${String(event.meta?.cycleName ?? "el ciclo seleccionado")}.`;
  }

  if (event.type === "ROLE_SWITCH") {
    return getMetaAction(event) === "PROFILE_PREVIEW_STARTED" ? "Abrió una vista de perfil en modo consulta." : "Volvió a su perfil de plataforma.";
  }

  if (event.type === "LOGIN") {
    return "Inició sesión.";
  }

  if (event.type === "LOGOUT") {
    return "Cerró sesión.";
  }

  return "Realizó un cambio administrativo.";
}

function eventTone(event: AdminAuditEventDto): Tone {
  const action = getMetaAction(event);

  if (action === "PASSWORD_RECOVERY_REQUESTED") return "amber";
  if (action === "PASSWORD_RECOVERY_RESOLVED") return "green";
  if (action === "CYCLE_CREATED") return "green";
  if (action === "CYCLE_REOPENED") return "green";
  if (action === "CYCLE_CLOSED") return "blue";
  if (action === "USER_PASSWORD_RESET") return "rose";
  if (event.type === "ROLE_SWITCH") return "amber";
  if (event.type === "CHANGE") return "blue";
  if (event.type === "LOGIN") return "green";
  return "slate";
}

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const cycleId = searchParams.get("cycleId") ?? "2026";
  const [refreshVersion, setRefreshVersion] = useState(0);
  const { cycles, loading: cyclesLoading } = useCycleOptions(cycleId, refreshVersion);

  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [sessions, setSessions] = useState<AdminSessionDto[]>([]);
  const [audit, setAudit] = useState<AdminAuditEventDto[]>([]);
  const [schools, setSchools] = useState<SchoolSummaryDto[]>([]);
  const [dashboard, setDashboard] = useState<ManagementDashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPanel() {
      // Este panel consolida varias fuentes para dar contexto rapido al equipo admin.
      setLoading(true);
      setError(null);

      try {
        const [nextUsers, nextSessions, nextAudit, nextSchools, nextDashboard] = await Promise.all([
          listUsers(),
          listSessions(),
          listAuditEvents(),
          listSchools(),
          getManagementDashboard(cycleId),
        ]);

        if (!cancelled) {
          setUsers(nextUsers);
          setSessions(nextSessions);
          setAudit(nextAudit);
          setSchools(nextSchools);
          setDashboard(nextDashboard);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : "No se pudo cargar el centro de control."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPanel();

    return () => {
      cancelled = true;
    };
  }, [cycleId, refreshVersion]);

  const cycle = dashboard?.cycle ?? null;
  const cycleSchools = useMemo(() => dashboard?.schools ?? [], [dashboard?.schools]);
  const cycleIssues = useMemo(() => dashboard?.issues ?? [], [dashboard?.issues]);
  const cycleOptions = useMemo(
    () =>
      cycles.length > 0
        ? cycles
        : [
            {
              id: cycleId,
              name: cycle ? cycle.name : `Ciclo ${cycleId}`,
              status: cycle?.status ?? "OPEN",
              startsAt: cycle?.startsAt ?? null,
              endsAt: cycle?.endsAt ?? null,
              closedAt: cycle?.closedAt ?? null,
              isClosed: cycle?.isClosed ?? false,
            },
          ],
    [cycle, cycleId, cycles]
  );
  const usersSummary = useMemo(() => {
    const active = users.filter((user) => user.status === "ACTIVE").length;
    const invited = users.filter((user) => user.status === "INVITED").length;
    const disabled = users.filter((user) => user.status === "DISABLED").length;

    return { active, invited, disabled };
  }, [users]);

  const sessionsSummary = useMemo(() => {
    const online = sessions.filter((session) => session.status === "ONLINE").length;
    const idle = sessions.filter((session) => session.status === "IDLE").length;
    const revoked = sessions.filter((session) => session.status === "REVOKED").length;

    return { online, idle, revoked };
  }, [sessions]);

  const governanceSummary = useMemo(() => {
    const submittedCount = cycleSchools.filter((school) => school.submitted).length;
    const noSubmissionCount = cycleSchools.length - submittedCount;
    const blockedSchools = cycleSchools.filter((school) => school.blockingCount > 0).length;
    const schoolsWithMissingEvidence = cycleSchools.filter(
      (school) => (school.missingEvidenceCount ?? 0) > 0
    );
    const missingEvidenceTotal = schoolsWithMissingEvidence.reduce(
      (accumulator, school) => accumulator + (school.missingEvidenceCount ?? 0),
      0
    );
    const schoolsWithoutManager = schools.filter(
      (school) => !school.managerName || !school.managerEmail
    ).length;
    const schoolUsersWithoutSchool = users.filter(
      (user) => user.roles.includes("COLEGIO") && !user.schoolId
    ).length;

    return {
      submittedCount,
      noSubmissionCount,
      blockedSchools,
      schoolsWithMissingEvidence,
      missingEvidenceTotal,
      schoolsWithoutManager,
      schoolUsersWithoutSchool,
    };
  }, [cycleSchools, schools, users]);

  const auditSummary = useMemo(() => {
    const sensitiveEvents = audit.filter(
      (event) => event.type === "CHANGE" || event.type === "ROLE_SWITCH"
    );
    const todaySensitive = sensitiveEvents.filter((event) => isSameDay(event.at)).length;

    return {
      sensitiveEvents,
      todaySensitive,
    };
  }, [audit]);

  const adminQueue = useMemo(() => {
    const items = [
      {
        key: "issues",
        title: `${cycleIssues.length} temas del ciclo requieren seguimiento`,
        description: "Observaciones y bloqueos abiertos que deben revisarse desde el panel.",
        href: `${ROUTES.foundation.dashboard}?cycleId=${encodeURIComponent(cycleId)}`,
        action: "Abrir panel del ciclo",
        tone: cycleIssues.length > 0 ? ("amber" as const) : ("slate" as const),
        visible: cycleIssues.length > 0,
      },
      {
        key: "submissions",
        title: `${governanceSummary.noSubmissionCount} colegios siguen sin envío`,
        description: "Aún no enviaron formulario en el ciclo seleccionado.",
        href: `${ROUTES.foundation.schools}?cycleId=${encodeURIComponent(cycleId)}`,
        action: "Ver colegios",
        tone: governanceSummary.noSubmissionCount > 0 ? ("rose" as const) : ("slate" as const),
        visible: governanceSummary.noSubmissionCount > 0,
      },
      {
        key: "invites",
        title: `${usersSummary.invited} usuarios invitados pendientes`,
        description: "Invitaciones activas que todavía no completan acceso.",
        href: ROUTES.admin.users,
        action: "Gestionar usuarios",
        tone: usersSummary.invited > 0 ? ("amber" as const) : ("slate" as const),
        visible: usersSummary.invited > 0,
      },
      {
        key: "manager",
        title: `${governanceSummary.schoolsWithoutManager} colegios sin encargado completo`,
        description: "Falta nombre o correo de contacto para dar seguimiento.",
        href: `${ROUTES.foundation.schools}?cycleId=${encodeURIComponent(cycleId)}`,
        action: "Revisar colegios",
        tone:
          governanceSummary.schoolsWithoutManager > 0 ? ("amber" as const) : ("slate" as const),
        visible: governanceSummary.schoolsWithoutManager > 0,
      },
      {
        key: "sessions",
        title: `${sessionsSummary.revoked} accesos revocados requieren revisión`,
        description: "Cambios de acceso o reinicios recientes pueden necesitar seguimiento.",
        href: ROUTES.admin.sessions,
        action: "Ver accesos",
        tone: sessionsSummary.revoked > 0 ? ("blue" as const) : ("slate" as const),
        visible: sessionsSummary.revoked > 0,
      },
      {
        key: "mapping",
        title: `${governanceSummary.schoolUsersWithoutSchool} usuarios de colegio sin asignar`,
        description: "Hay usuarios de colegio que conviene corregir antes de seguir.",
        href: ROUTES.admin.users,
        action: "Corregir usuarios",
        tone:
          governanceSummary.schoolUsersWithoutSchool > 0 ? ("rose" as const) : ("slate" as const),
        visible: governanceSummary.schoolUsersWithoutSchool > 0,
      },
      {
        key: "documents",
        title: `${governanceSummary.schoolsWithMissingEvidence.length} colegios con evidencia pendiente`,
        description: `${governanceSummary.missingEvidenceTotal} indicadores sin evidencia documental.`,
        href: `${ROUTES.foundation.schools}?cycleId=${encodeURIComponent(cycleId)}`,
        action: "Abrir colegios",
        tone:
          governanceSummary.schoolsWithMissingEvidence.length > 0
            ? ("amber" as const)
            : ("slate" as const),
        visible: governanceSummary.schoolsWithMissingEvidence.length > 0,
      },
    ];

    return items.filter((item) => item.visible);
  }, [
    cycleId,
    cycleIssues.length,
    governanceSummary.noSubmissionCount,
    governanceSummary.missingEvidenceTotal,
    governanceSummary.schoolsWithoutManager,
    governanceSummary.schoolsWithMissingEvidence.length,
    governanceSummary.schoolUsersWithoutSchool,
    sessionsSummary.revoked,
    usersSummary.invited,
  ]);

  const quickActions = useMemo(() => [
    { title: "Usuarios", description: "Gestiona las cuentas y los perfiles permitidos.", href: ROUTES.admin.users, action: "Gestionar usuarios" },
    { title: "Accesos", description: "Consulta las sesiones y el último acceso de cada usuario.", href: ROUTES.admin.sessions, action: "Ver accesos" },
    { title: "Actividad", description: "Revisa los cambios y sus responsables.", href: ROUTES.admin.audit, action: "Ver actividad" },
    { title: "Documentos", description: "Consulta los archivos y filtra por colegio, ciclo o tipo.", href: ROUTES.foundation.documents, action: "Ver documentos" },
  ], []);

  const recentSensitiveEvents = useMemo(() => {
    return auditSummary.sensitiveEvents.slice(0, 5);
  }, [auditSummary.sensitiveEvents]);

  const onCycleChange = (nextCycle: string) => {
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.set("cycleId", nextCycle);
    setSearchParams(nextSearchParams);
  };

  const onRefresh = () => {
    setRefreshVersion((current) => current + 1);
  };

  return (
    <div className="fni-page-shell">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <div className="fni-page-kicker">
            Administración <span className="mx-2">/</span> Panel administrativo
          </div>
          <h1 className="fni-page-title">Panel administrativo</h1>
          <p className="fni-page-subtitle">Vista general para administrar usuarios, ciclos y accesos.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={cycleId}
            onChange={(event) => onCycleChange(event.target.value)}
            disabled={cyclesLoading}
            className="fni-cycle-select"
            aria-label="Ciclo"
            title="Ciclo"
          >
            {cycleOptions.map((cycleOption) => (
              <option key={cycleOption.id} value={cycleOption.id}>
                {cycleOption.name}
              </option>
            ))}
          </select>

          <button type="button" onClick={onRefresh} className="fni-toolbar-button">
            Actualizar
          </button>



        </div>
      </div>

      {loading && (
        <div className="fni-data-panel p-6 text-sm text-slate-600">Cargando panel administrativo...</div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {!loading && !error && !cycle && (
        <div className="fni-empty-state-panel">No encontramos información para el ciclo seleccionado.</div>
      )}

      {!loading && cycle && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Ciclos configurados"
              value={cycles.length}
              subtitle={cycle.isClosed ? `${cycle.name} está cerrado` : `${cycle.name} sigue abierto`}
              tone="blue"
            />
            <MetricCard
              title="Usuarios activos"
              value={usersSummary.active}
              subtitle={`${usersSummary.invited} invitados / ${usersSummary.disabled} deshabilitados`}
              tone="green"
            />
            <MetricCard
              title="Accesos con actividad"
              value={sessionsSummary.online + sessionsSummary.idle}
              subtitle={`${sessionsSummary.online} activos / ${sessionsSummary.idle} en pausa`}
              tone="amber"
            />
            <MetricCard
              title="Cambios importantes hoy"
              value={auditSummary.todaySensitive}
              subtitle="Cambios en usuarios, documentos y ciclos"
              tone="rose"
            />

          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Pendientes administrativos</h2>
                  <p className="mt-1 text-sm text-slate-600">Pendientes que requieren atención.</p>
                </div>

                <span
                  className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badgeTone(
                    adminQueue.length > 0 ? "amber" : "green"
                  )}`}
                >
                  {adminQueue.length > 0 ? `${adminQueue.length} focos activos` : "Sin focos urgentes"}
                </span>
              </div>

              {adminQueue.length === 0 ? (
                <div className="fni-empty-state-panel mt-4">
                  No hay pendientes relevantes. El sistema está listo para el ciclo seleccionado.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {adminQueue.map((item) => (
                    <div key={item.key} className={`rounded-2xl border p-4 ${surfaceTone(item.tone)}`}>
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                          <div className="mt-1 text-sm text-slate-600">{item.description}</div>
                        </div>

                        <Link to={item.href} className="fni-toolbar-button whitespace-nowrap">
                          {item.action}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <section className="fni-data-panel" aria-labelledby="admin-cycle-heading">
              <h2 id="admin-cycle-heading" className="text-lg font-semibold text-slate-900">Ciclo seleccionado</h2>
              <p className="mt-2 text-base font-semibold text-slate-900">{cycle.name}</p>
              <span className="mt-2 inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm text-slate-700">{cycle.isClosed ? "Cerrado" : "Activo"}</span>
              <p className="mt-4 text-sm leading-6 text-slate-600">Consulta el avance y administra las fechas y el cierre desde el panel del ciclo.</p>
              <Link to={ROUTES.foundation.dashboard + "?cycleId=" + encodeURIComponent(cycleId)} className="fni-toolbar-button mt-4">Abrir panel del ciclo</Link>
            </section>
          </div>



          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Acciones rápidas</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Atajos hacia las pantallas especializadas para ejecutar cambios.
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3">
                {quickActions.map((action) => (
                  <Link
                    key={action.title}
                    to={action.href}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:border-slate-300 hover:bg-white"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{action.title}</div>
                        <div className="mt-1 text-sm text-slate-600">{action.description}</div>
                      </div>

                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                        {action.action}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Actividad reciente</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Resumen breve de cambios importantes para revisarlos con más detalle.
                  </p>
                </div>

                <Link to={ROUTES.admin.audit} className="fni-toolbar-button">
                  Ver actividad
                </Link>
              </div>

              {recentSensitiveEvents.length === 0 ? (
                <div className="fni-empty-state-panel mt-4">
                  No hay cambios recientes para mostrar.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {recentSensitiveEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-sm font-semibold text-slate-900">{event.actorName}</div>
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badgeTone(
                                eventTone(event)
                              )}`}
                            >
                              {(() => {
                                const action = getMetaAction(event);
                                return action ? friendlyActionLabel(action) : eventLabel(event.type);
                              })()}
                            </span>
                          </div>

                          <div className="mt-1 text-sm text-slate-600">{summarizeAuditEvent(event)}</div>
                          <div className="mt-2 text-xs text-slate-500">
                            {event.actorEmail} / {formatDate(event.at)}
                          </div>
                        </div>

                        <div className="text-xs font-medium text-slate-500">
                          {formatRelative(event.at)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

