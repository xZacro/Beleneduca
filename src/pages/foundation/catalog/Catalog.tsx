import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AreasTab from "./AreasTab";
import IndicatorsTab from "./IndicatorsTab";
import { apiGet, apiPost } from "../../../shared/api";
import { getUser, isAdmin as hasAdminAccess } from "../../../shared/auth";
import type { CatalogAreaDto, CatalogIndicatorDto, CatalogSeedResponse } from "../../../shared/fni/apiContracts";
import MetricCard from "../../../shared/ui/MetricCard";
import ConfirmActionDialog from "../../../shared/ui/ConfirmActionDialog";

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("vista") === "indicadores" ? "indicators" : "areas";
  const [counts, setCounts] = useState<{ areas: number; indicators: number } | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [confirmSeed, setConfirmSeed] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const isAdmin = hasAdminAccess(getUser());

  useEffect(() => {
    let cancelled = false;
    async function loadCounts() {
      setError(null);
      try {
        const [areas, indicators] = await Promise.all([apiGet<CatalogAreaDto[]>("/areas"), apiGet<CatalogIndicatorDto[]>("/indicators")]);
        if (!cancelled) setCounts({ areas: areas.length, indicators: indicators.length });
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el catálogo.");
      }
    }
    void loadCounts();
    return () => { cancelled = true; };
  }, [refreshVersion]);

  const restoreCatalog = async () => {
    setSeeding(true);
    setSeedError(null);
    try {
      await apiPost<CatalogSeedResponse>("/catalog/seed");
      setConfirmSeed(false);
      setRefreshVersion(version => version + 1);
    } catch (restoreError) {
      setSeedError(restoreError instanceof Error ? restoreError.message : "No se pudo restablecer el catálogo.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="fni-page-shell">
      <div>
        <div className="fni-page-kicker">FNI / Catálogo</div>
        <h1 className="fni-page-title">Catálogo FNI</h1>
        <p className="fni-page-subtitle">Consulta las áreas e indicadores que organizan la evaluación de los colegios.</p>
      </div>
      {error && <div role="alert" className="fni-data-panel text-sm text-rose-800">{error} <button type="button" className="fni-toolbar-button ml-2" onClick={() => setRefreshVersion(version => version + 1)}>Reintentar</button></div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <MetricCard title="Áreas" value={counts?.areas ?? "—"} subtitle="Áreas del catálogo" tone="blue" />
        <MetricCard title="Indicadores" value={counts?.indicators ?? "—"} subtitle="Indicadores del catálogo" tone="green" />
      </div>
      <section className="fni-data-panel" aria-label="Contenido del catálogo">
        <div role="group" aria-label="Secciones del catálogo" className="mb-5 flex flex-wrap gap-2">
          {([['areas', 'Áreas'], ['indicators', 'Indicadores']] as const).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={tab === key} className={tab === key ? "fni-toolbar-button-primary" : "fni-toolbar-button"}
              onClick={() => { const next = new URLSearchParams(params); next.set("vista", key === "indicators" ? "indicadores" : "areas"); setParams(next); }}>{label}</button>
          ))}
        </div>
        {tab === "areas" ? <AreasTab key={`areas-${refreshVersion}`} /> : <IndicatorsTab key={`indicators-${refreshVersion}`} />}
      </section>
      {isAdmin && <details className="fni-data-panel">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">Administración del catálogo</summary>
        <p className="mt-3 text-sm leading-6 text-slate-600">Restablecer el catálogo vuelve a cargar la configuración base. Revisa los cambios existentes antes de usar esta opción.</p>
        <button type="button" className="fni-toolbar-button mt-4" onClick={() => { setSeedError(null); setConfirmSeed(true); }}>Restablecer catálogo base</button>
      </details>}
      {confirmSeed && <ConfirmActionDialog title="¿Restablecer el catálogo base?" description="Se volverán a cargar las áreas, indicadores y datos base de la plataforma. Esta operación puede restablecer cambios del catálogo y crear los formularios base que falten."
        confirmLabel="Restablecer catálogo" busy={seeding} error={seedError} onCancel={() => setConfirmSeed(false)} onConfirm={() => void restoreCatalog()} />}
    </div>
  );
}
