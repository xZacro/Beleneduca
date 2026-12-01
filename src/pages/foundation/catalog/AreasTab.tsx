import { useEffect, useMemo, useState } from "react";
import { apiGet } from "../../../shared/api";
import type { CatalogAreaDto } from "../../../shared/fni/apiContracts";

export default function AreasTab() {
  const [areas, setAreas] = useState<CatalogAreaDto[]>([]);
  const [q, setQ] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function loadAreas() {
      setLoading(true);
      setError(null);
      try {
        const rows = await apiGet<CatalogAreaDto[]>("/areas");
        if (!cancelled) setAreas(rows);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las áreas.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAreas();
    return () => { cancelled = true; };
  }, [refresh]);
  const filtered = useMemo(() => {
    const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const term = normalize(q.trim());
    return areas.filter(area => normalize(`${area.name} ${area.code}`).includes(term));
  }, [areas, q]);
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="catalog-area-search" className="fni-field-label">Buscar área</label>
          <input id="catalog-area-search" type="search" value={q} onChange={event => setQ(event.target.value)} placeholder="Nombre o código" className="fni-toolbar-select mt-1 w-full" />
        </div>
        <button type="button" disabled={loading} onClick={() => setRefresh(value => value + 1)} className="fni-toolbar-button">Actualizar</button>
      </div>
      {loading && <p role="status" className="text-sm text-slate-600">Cargando áreas…</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error} Usa Actualizar para volver a intentarlo.</p>}
      {!loading && !error && <>
        <p role="status" className="text-sm text-slate-600">{filtered.length} {filtered.length === 1 ? "área" : "áreas"}</p>
        <div className="fni-data-table-shell">
          <div className="fni-data-table-scroll" role="region" aria-label="Tabla de áreas" tabIndex={0}>
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr>
                <th scope="col" className="px-4 py-3 text-left font-semibold">Código</th>
                <th scope="col" className="px-4 py-3 text-left font-semibold">Área</th>
                <th scope="col" className="px-4 py-3 text-left font-semibold">Estado</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map(area => <tr key={area.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{area.code}</td>
                  <td className="px-4 py-3 text-slate-900">{area.name}</td>
                  <td className="px-4 py-3 text-slate-600">{area.status === "active" ? "Activa" : "Inactiva"}</td>
                </tr>)}
                {filtered.length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-slate-600">No hay áreas con esa búsqueda. Prueba otro nombre o código.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </>}
    </div>
  );
}
