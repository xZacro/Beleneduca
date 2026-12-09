import MetricCard from "../../shared/ui/MetricCard";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getFniRepository } from "../../shared/fni/repository";
import type { FoundationReviewStatus, FoundationSchoolRow } from "../../shared/fni/schools";
import { normalizeSchoolCode, normalizeSchoolName } from "../../shared/fni/schools";
import SchoolLogo from "../../shared/fni/SchoolLogo";
import { DocumentContextLink } from "../../shared/fni/DocumentNavigation";
import { useCycleOptions } from "../../shared/useCycleOptions";

type ReviewStatus = FoundationReviewStatus;
type SortKey = "completionAsc" | "completionDesc" | "lastActivityDesc" | "blockingDesc";
type SchoolRow = FoundationSchoolRow;

const STATUS_LABEL: Record<ReviewStatus, string> = {
  PENDING: "Pendiente",
  IN_REVIEW: "En revisión",
  OBSERVED: "Observado",
  APPROVED: "Aprobado",
  BLOCKED: "Bloqueado",
};

const STATUS_BADGE: Record<ReviewStatus, string> = {
  PENDING: "bg-slate-100 text-slate-700",
  IN_REVIEW: "bg-blue-50 text-blue-700",
  OBSERVED: "bg-amber-50 text-amber-800",
  APPROVED: "bg-emerald-50 text-emerald-700",
  BLOCKED: "bg-rose-50 text-rose-700",
};

function clampPct(n: number) {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function fmtAgo(iso?: string) {
  if (!iso) return "-";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "-";
  const diffMs = Date.now() - t;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "recién";
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `hace ${days} d`;
}

function pctBucket(p: number): "0-25" | "26-50" | "51-75" | "76-100" {
  const x = clampPct(p);
  if (x <= 25) return "0-25";
  if (x <= 50) return "26-50";
  if (x <= 75) return "51-75";
  return "76-100";
}

function ProgressBar({ value }: { value: number }) {
  const v = clampPct(value);
  return (
    <div className="w-full">
      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full bg-slate-900" style={{ width: `${v}%` }} />
      </div>
      <div className="mt-1 text-xs text-slate-600">{v}%</div>
    </div>
  );
}

function Chip({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "danger" | "warn" }) {
  const cls =
    tone === "danger"
      ? "bg-rose-50 text-rose-700"
      : tone === "warn"
      ? "bg-amber-50 text-amber-800"
      : "bg-slate-100 text-slate-700";
  return <span className={`px-2 py-0.5 rounded-full text-xs ${cls}`}>{children}</span>;
}

type StatTone = "blue" | "amber" | "rose" | "emerald" | "indigo";


function StatCard({ label, value, hint, tone = "blue" }: { label: string; value: string; hint?: string; tone?: StatTone }) {
  return <MetricCard title={label} value={value} subtitle={hint} tone={tone} />;
}

export default function FoundationSchoolsPage() {
  const repository = getFniRepository();
  const [searchParams, setSearchParams] = useSearchParams();
  const cycleId = searchParams.get("cycleId") ?? "2026";
  const { cycles, loading: cyclesLoading } = useCycleOptions(cycleId);

  const view = searchParams.get("vista") === "tabla" ? "table" : "cards";
  const q = searchParams.get("q") ?? "";
  const statusParam = searchParams.get("estado") ?? "ALL";
  const status: ReviewStatus | "ALL" = Object.keys(STATUS_LABEL).includes(statusParam) ? statusParam as ReviewStatus : "ALL";
  const bucketParam = searchParams.get("avance") ?? "ALL";
  const bucket = ["0-25", "26-50", "51-75", "76-100"].includes(bucketParam) ? bucketParam : "ALL";
  const onlyBlocked = searchParams.get("bloqueados") === "1";
  const sortParam = searchParams.get("orden") ?? "completionAsc";
  const sort: SortKey = ["completionAsc", "completionDesc", "lastActivityDesc", "blockingDesc"].includes(sortParam) ? sortParam as SortKey : "completionAsc";

  function changeFilter(key: string, value: string, defaultValue = "") {
    setSearchParams(current => {
      const next = new URLSearchParams(current);
      if (value && value !== defaultValue) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
  }
  const setView = (value: "cards" | "table") => changeFilter("vista", value === "table" ? "tabla" : "");
  const setQ = (value: string) => changeFilter("q", value);
  const setStatus = (value: ReviewStatus | "ALL") => changeFilter("estado", value, "ALL");
  const setBucket = (value: string) => changeFilter("avance", value, "ALL");
  const setOnlyBlocked = (value: boolean) => changeFilter("bloqueados", value ? "1" : "");
  const setSort = (value: SortKey) => changeFilter("orden", value, "completionAsc");

  const [items, setItems] = useState<SchoolRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cycleQuery = `?cycleId=${encodeURIComponent(cycleId)}`;

  function buildSchoolLabel(school: SchoolRow) {
    const code = normalizeSchoolCode(school.code);
    return `${code} - ${normalizeSchoolName(code, school.name)}`;
  }

  function buildSchoolDisplayName(school: SchoolRow) {
    return normalizeSchoolName(normalizeSchoolCode(school.code), school.name);
  }

  const load = async () => {
    setLoading(true);
    setErr(null);
    try {
      const data = await repository.listFoundationSchools(cycleId);
      setItems(data);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "No se pudieron cargar los colegios.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycleId, repository]);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    let out = [...items];

    if (qq) {
      out = out.filter((s) => {
        const hay = `${normalizeSchoolCode(s.code)} ${buildSchoolDisplayName(s)} ${s.managerName ?? ""} ${s.managerEmail ?? ""}`.toLowerCase();
        return hay.includes(qq);
      });
    }
    if (status !== "ALL") out = out.filter((s) => s.status === status);
    if (bucket !== "ALL") out = out.filter((s) => pctBucket(s.completionPct) === bucket);
    if (onlyBlocked) out = out.filter((s) => (s.blockingCount ?? 0) > 0 || s.status === "BLOCKED");

    out.sort((a, b) => {
      const ap = clampPct(a.completionPct);
      const bp = clampPct(b.completionPct);
      const ad = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0;
      const bd = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0;
      const ab = a.blockingCount ?? 0;
      const bb = b.blockingCount ?? 0;

      switch (sort) {
        case "completionAsc":
          return ap - bp;
        case "completionDesc":
          return bp - ap;
        case "lastActivityDesc":
          return bd - ad;
        case "blockingDesc":
          return bb - ab;
        default:
          return 0;
      }
    });

    return out;
  }, [items, q, status, bucket, onlyBlocked, sort]);

  const kpis = useMemo(() => {
    const total = items.length || 0;
    const avg = total ? Math.round(items.reduce((acc, s) => acc + clampPct(s.completionPct), 0) / total) : 0;
    const pending = items.reduce((acc, s) => acc + (s.pendingCount ?? 0), 0);
    const blocked = items.filter((s) => (s.blockingCount ?? 0) > 0 || s.status === "BLOCKED").length;
    const observed = items.filter((s) => s.status === "OBSERVED").length;
    return { total, avg, pending, blocked, observed };
  }, [items]);

  return (
    <div className="fni-page-shell">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="fni-page-title">Colegios</h1>
          <p className="fni-page-subtitle">Seguimiento por ciclo actual: completitud, estado y revisión.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={cycleId}
            onChange={(e) => {
              const nextCycleId = e.target.value;
              const nextSearchParams = new URLSearchParams(searchParams);
              nextSearchParams.set("cycleId", nextCycleId);
              setSearchParams(nextSearchParams, { replace: true });
            }}
            disabled={cyclesLoading}
            className="fni-cycle-select"
            title="Ciclo"
          >
            {cycles.map((cycle) => (
              <option key={cycle.id} value={cycle.id}>
                {cycle.name}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              className={`fni-tab-button ${view === "cards" ? "fni-tab-button-active" : ""}`}
              onClick={() => setView("cards")}
            >
              Cards
            </button>
            <button
              className={`fni-tab-button ${view === "table" ? "fni-tab-button-active" : ""}`}
              onClick={() => setView("table")}
            >
              Tabla
            </button>
          </div>

          <button
            onClick={load}
            className="fni-toolbar-button"
          >
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Colegios" value={`${kpis.total}`} hint="Activos en el ciclo" tone="blue" />
        <StatCard label="Completitud promedio" value={`${kpis.avg}%`} hint="Promedio real del ciclo" tone="emerald" />
        <StatCard label="Pendientes" value={`${kpis.pending}`} hint="Indicadores por completar" tone="amber" />
        <StatCard label="Bloqueados" value={`${kpis.blocked}`} hint="Con bloqueantes críticos" tone="rose" />
        <StatCard label="Observados" value={`${kpis.observed}`} hint="Requieren ajustes" tone="indigo" />
      </div>

      {/* Filters */}
    <div className="fni-data-panel p-4">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label htmlFor="ui-schools-field-1" className="fni-field-label">Buscar</label>
            <input id="ui-schools-field-1"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Código, nombre, encargado..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="ui-schools-field-2" className="fni-field-label">Estado</label>
            <select id="ui-schools-field-2"
              value={status}
              onChange={(e) => setStatus(e.target.value as ReviewStatus | "ALL")}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="ALL">Todos</option>
              <option value="PENDING">Pendiente</option>
              <option value="IN_REVIEW">En revisión</option>
              <option value="OBSERVED">Observado</option>
              <option value="APPROVED">Aprobado</option>
              <option value="BLOCKED">Bloqueado</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="ui-schools-field-3" className="fni-field-label">Completitud</label>
            <select id="ui-schools-field-3"
              value={bucket}
              onChange={(e) =>
                setBucket(e.target.value as "ALL" | "0-25" | "26-50" | "51-75" | "76-100")
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="ALL">Todos</option>
              <option value="0-25">0-25%</option>
              <option value="26-50">26-50%</option>
              <option value="51-75">51-75%</option>
              <option value="76-100">76-100%</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="ui-schools-field-4" className="fni-field-label">Orden</label>
            <select id="ui-schools-field-4"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="completionAsc">Completitud (menor a mayor)</option>
              <option value="completionDesc">Completitud (mayor a menor)</option>
              <option value="lastActivityDesc">Última actividad (reciente)</option>
              <option value="blockingDesc">Más bloqueantes</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <div className="fni-field-label">Opciones</div>
            <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={onlyBlocked}
                onChange={(e) => setOnlyBlocked(e.target.checked)}
                className="h-4 w-4"
              />
              Solo con bloqueantes
            </label>
          </div>
        </div>

        <div className="mt-3 text-xs text-slate-500">
          Tip: ordena por <span className="font-medium">"Completitud (menor a mayor)"</span> para atacar primero lo crítico.
        </div>
      </div>

      {/* Body */}
      {loading && (
        <div className="fni-data-panel p-6 text-sm text-slate-600">
          Cargando colegios...
        </div>
      )}

      {!loading && err && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {err}
        </div>
      )}

      {!loading && !err && view === "cards" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => (
                <div
                  key={s.id}
                  className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
              <div className="grid grid-cols-[56px_minmax(0,1fr)] items-start gap-x-3 gap-y-2">
                <SchoolLogo code={s.code} className="sm:row-span-2" />
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <div className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">{normalizeSchoolCode(s.code)}</div>
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_BADGE[s.status]}`}>
                      {STATUS_LABEL[s.status]}
                    </span>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-slate-500">Ciclo</div>
                    <div className="mt-1 text-lg font-semibold text-slate-900">{s.cycleId}</div>
                  </div>
                </div>

                <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
                  <div className="break-words text-lg font-semibold leading-tight text-slate-900">{buildSchoolDisplayName(s)}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Última actividad: {fmtAgo(s.lastActivityAt)}
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <ProgressBar value={s.completionPct} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {(s.blockingCount ?? 0) > 0 && <Chip tone="danger">Bloqueantes: {s.blockingCount}</Chip>}
                {(s.observedCount ?? 0) > 0 && <Chip tone="warn">Observaciones: {s.observedCount}</Chip>}
                {(s.missingEvidenceCount ?? 0) > 0 && <Chip>Sin evidencia: {s.missingEvidenceCount}</Chip>}
                {(s.pendingCount ?? 0) > 0 && <Chip>Pendientes: {s.pendingCount}</Chip>}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-2">
                <DocumentContextLink
                  to={`/foundation/schools/${encodeURIComponent(s.id)}/documents${cycleQuery}&schoolLabel=${encodeURIComponent(buildSchoolLabel(s))}`}
                  className="fni-toolbar-button min-h-11 w-full text-center"
                >
                  Documentos
                </DocumentContextLink>
                <Link
                  to={`/foundation/schools/${encodeURIComponent(s.id)}/review${cycleQuery}&schoolLabel=${encodeURIComponent(buildSchoolLabel(s))}`}
                  className="fni-toolbar-button-primary min-h-11 w-full text-center"
                >
                  Revisión
                </Link>
              </div>

              {s.managerEmail && (
                <div className="mt-auto border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="font-medium text-slate-700">Correo del colegio</div>
                  <div className="break-all text-slate-900">{s.managerEmail}</div>
                  {s.managerName && s.managerName.trim().toLowerCase() !== "encargado/a" && (
                    <div className="mt-1 text-slate-500">Encargado/a: {s.managerName}</div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && !err && view === "table" && (
        <div className="fni-data-table-shell">
          <div role="region" aria-label="Tabla: colegios" tabIndex={0} className="fni-data-table-scroll">
            <table className="fni-data-table">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left font-medium">Colegio</th>
                  <th scope="col" className="px-4 py-3 text-left font-medium">Estado</th>
                  <th scope="col" className="px-4 py-3 text-left font-medium">Completitud</th>
                  <th scope="col" className="px-4 py-3 text-left font-medium">Pendientes</th>
                  <th scope="col" className="px-4 py-3 text-left font-medium">Riesgos</th>
                  <th scope="col" className="px-4 py-3 text-left font-medium">Última actividad</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{normalizeSchoolCode(s.code)}</div>
                      <div className="text-slate-600">{buildSchoolDisplayName(s)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_BADGE[s.status]}`}>
                        {STATUS_LABEL[s.status]}
                      </span>
                      <div className="mt-1 text-xs text-slate-500">Ciclo {s.cycleId}</div>
                    </td>
                    <td className="px-4 py-3 w-[220px]">
                      <ProgressBar value={s.completionPct} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-900">{s.pendingCount ?? 0}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {(s.blockingCount ?? 0) > 0 && <Chip tone="danger">Bloq {s.blockingCount}</Chip>}
                        {(s.observedCount ?? 0) > 0 && <Chip tone="warn">Obs {s.observedCount}</Chip>}
                        {(s.missingEvidenceCount ?? 0) > 0 && <Chip>Sin evid {s.missingEvidenceCount}</Chip>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{fmtAgo(s.lastActivityAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="grid grid-cols-2 gap-2">
                        <DocumentContextLink
                          to={`/foundation/schools/${encodeURIComponent(s.id)}/documents${cycleQuery}&schoolLabel=${encodeURIComponent(buildSchoolLabel(s))}`}
                          className="fni-toolbar-button min-h-11 w-full text-center text-xs"
                        >
                          Documentos
                        </DocumentContextLink>
                        <Link
                          to={`/foundation/schools/${encodeURIComponent(s.id)}/review${cycleQuery}&schoolLabel=${encodeURIComponent(buildSchoolLabel(s))}`}
                          className="fni-toolbar-button-primary min-h-11 w-full text-center text-xs"
                        >
                          Revisión
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-600">
                      No hay resultados con los filtros actuales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
