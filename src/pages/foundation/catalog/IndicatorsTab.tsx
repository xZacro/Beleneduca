import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet } from "../../../shared/api";
import type { CatalogAreaDto, CatalogIndicatorDto } from "../../../shared/fni/apiContracts";

export default function IndicatorsTab() {
  const [areas, setAreas] = useState<CatalogAreaDto[]>([]);
  const [rows, setRows] = useState<CatalogIndicatorDto[]>([]);
  const [areaId, setAreaId] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (areaId) params.set("areaId", areaId);
    if (q.trim()) params.set("q", q.trim());
    if (status !== "all") params.set("status", status);
    async function loadIndicators() {
      setLoading(true);
      setError(null);
      try {
        const [nextAreas, nextRows] = await Promise.all([apiGet<CatalogAreaDto[]>("/areas"), apiGet<CatalogIndicatorDto[]>(`/indicators?${params}`)]);
        if (!cancelled) { setAreas(nextAreas); setRows(nextRows); }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los indicadores.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadIndicators();
    return () => { cancelled = true; };
  }, [areaId, q, status, refresh]);
  const areaNames = useMemo(() => new Map(areas.map(area => [area.id, area.name])), [areas]);
  return (
    <div className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label htmlFor="catalog-indicator-search" className="fni-field-label">Buscar indicador</label>
          <input id="catalog-indicator-search" type="search" value={q} onChange={event => setQ(event.target.value)} placeholder="Nombre o código" className="fni-toolbar-select mt-1 w-full" />
        </div>
        <div className="min-w-0">
          <label htmlFor="catalog-indicator-area" className="fni-field-label">Área</label>
          <select id="catalog-indicator-area" value={areaId} onChange={event => setAreaId(event.target.value)} className="fni-toolbar-select mt-1 w-full">
            <option value="">Todas las áreas</option>
            {areas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="catalog-indicator-status" className="fni-field-label">Estado</label>
          <select id="catalog-indicator-status" value={status} onChange={event => setStatus(event.target.value as "all" | "active" | "inactive")} className="fni-toolbar-select mt-1 w-full">
            <option value="all">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
          </select>
        </div>
      </div>
      {loading && <p role="status" className="text-sm text-slate-600">Cargando indicadores…</p>}
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" onClick={() => setRefresh(value => value + 1)} className="fni-toolbar-button ml-2">Reintentar</button></div>}
      {!loading && !error && <>
        <p role="status" className="text-sm text-slate-600">{rows.length} {rows.length === 1 ? "indicador" : "indicadores"}</p>
        <div className="fni-data-table-shell"><div className="fni-data-table-scroll" role="region" aria-label="Tabla de indicadores" tabIndex={0}>
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>
              <th scope="col" className="px-4 py-3 text-left font-semibold">Código</th><th scope="col" className="px-4 py-3 text-left font-semibold">Indicador</th><th scope="col" className="px-4 py-3 text-left font-semibold">Área</th><th scope="col" className="px-4 py-3 text-left font-semibold">Estado</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map(indicator => <tr key={indicator.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-600">{indicator.code}</td>
                <td className="px-4 py-1 font-semibold text-slate-900"><Link className="inline-flex min-h-11 items-center rounded-lg underline-offset-4 hover:underline" to={`/foundation/catalog/indicators/${encodeURIComponent(indicator.id)}`}>{indicator.name}</Link></td>
                <td className="px-4 py-3 text-slate-600">{areaNames.get(indicator.areaId) ?? "—"}</td>
                <td className="px-4 py-3 text-slate-600">{indicator.status === "active" ? "Activo" : "Inactivo"}</td>
              </tr>)}
              {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-600">No hay indicadores con esos filtros. Ajusta la búsqueda, el área o el estado.</td></tr>}
            </tbody>
          </table>
        </div></div>
      </>}
    </div>
  );
}
