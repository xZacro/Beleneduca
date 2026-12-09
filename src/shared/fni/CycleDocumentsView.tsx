import { useId, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../app/routes/routeConfig";
import { useCycleOptions } from "../useCycleOptions";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import { deleteIndicatorDocuments } from "./documentClient";
import DocumentRequirementControl from "./DocumentRequirementControl";
import DocumentSelectionToolbar from "./DocumentSelectionToolbar";
import DocumentFileRow from "./DocumentFileRow";
import DocumentsPageHeader from "./DocumentsPageHeader";
import { PdfName } from "./PdfActions";
import RemoveEvidenceDialog from "./RemoveEvidenceDialog";
import UploadCycleDocumentDialog from "./UploadCycleDocumentDialog";
import { AREAS_SCHEMA } from "./schema/evaluacionSchema";
import { getDocumentRequirement, getIndicatorFiles, type IndicatorResponse, type UploadedPdf } from "./types";
import { useDocumentSelection } from "./useDocumentSelection";
import { useFniWorkspace } from "./useFniWorkspace";
import { useResolvedSchoolCycleRef } from "./useResolvedSchoolCycleRef";
import type { DocumentViewControls } from "./SchoolDocumentViews";

type IndicatorEntry = { indicatorId: string; indicatorLabel: string; areaId: string; areaLabel: string; response: IndicatorResponse };
type FileEntry = IndicatorEntry & { file: UploadedPdf };
const normalized = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-CL");
const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";

export default function CycleDocumentsView({ schoolId: requestedSchoolId, foundation = false, controls }: { schoolId: string | null; foundation?: boolean; controls?: DocumentViewControls }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [origin, setOrigin] = useState("");
  const [toRemove, setToRemove] = useState<FileEntry | null>(null);
  const [notice, setNotice] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploaded, setUploaded] = useState<{ documents: UploadedPdf[]; indicatorLabel: string } | null>(null);
  const cycleInputId = useId();
  const { ref, loading: resolvingRef, error: contextError } = useResolvedSchoolCycleRef({ schoolId: requestedSchoolId, cycleId: params.get("cycleId"), allowStoredContextFallback: !foundation });
  const { workspace, loading, error, setEvidence, setDocumentRequirement } = useFniWorkspace(ref);
  const { cycles, loading: cyclesLoading } = useCycleOptions(ref?.cycleId);
  const { schoolLabel } = useSchoolDisplayName(ref?.schoolId);
  const cycle = cycles.find((entry) => entry.id === ref?.cycleId);
  const editableSubmission = workspace?.submission.status === "borrador" || workspace?.submission.status === "devuelto";
  const canEdit = !loading && !cyclesLoading && cycle?.status === "OPEN" && !cycle.isClosed && (foundation || editableSubmission);
  const selectedIndicatorId = params.get("indicatorId") ?? "";
  const query = normalized(search.trim());

  const indicators = useMemo<IndicatorEntry[]>(() => {
    if (!workspace) return [];
    return AREAS_SCHEMA.flatMap((group) => group.indicators.flatMap((indicator) => {
      const response = workspace.responses[indicator.id];
      if (!response) return [];
      const recorded = getIndicatorFiles(response).length || response.documentRef.trim() || response.comments.trim() || getDocumentRequirement(response).updatedAt;
      return recorded ? [{ indicatorId: indicator.id, indicatorLabel: indicator.name, areaId: group.id, areaLabel: group.name, response }] : [];
    }));
  }, [workspace]);
  const scoped = indicators.filter((entry) => (!area || entry.areaId === area) && (!selectedIndicatorId || entry.indicatorId === selectedIndicatorId));
  function matches(entry: IndicatorEntry, file?: UploadedPdf) {
    const value = [file?.name ?? "", entry.indicatorLabel, entry.areaLabel, entry.response.documentRef, entry.response.comments, getDocumentRequirement(entry.response).reason].join(" ");
    return !query || normalized(value).includes(query);
  }
  const allFiles = indicators.flatMap((entry) => getIndicatorFiles(entry.response).map((file) => ({ ...entry, file })));
  const files = scoped.flatMap((entry) => getIndicatorFiles(entry.response).map((file) => ({ ...entry, file }))).filter((entry) => (!origin || (entry.file.source ?? "cycle") === origin) && matches(entry, entry.file));
  const withoutPdf = scoped.filter((entry) => !getIndicatorFiles(entry.response).length && matches(entry));
  const selection = useDocumentSelection(files.map((entry) => entry.file));
  const fileContexts = Object.fromEntries(allFiles.filter((entry) => entry.file.id).map((entry) => [entry.file.id!, entry.indicatorLabel]));
  const activeIndicator = indicators.find((entry) => entry.indicatorId === selectedIndicatorId);
  const uploadIndicators = AREAS_SCHEMA.flatMap((group) => group.indicators.filter((indicator) => indicator.hasDocumentFields).map((indicator) => ({ id: indicator.id, label: indicator.name, areaId: group.id, areaLabel: group.name, notApplicable: getDocumentRequirement(workspace?.responses[indicator.id]).notApplicable })));

  if (resolvingRef || (loading && !workspace)) return <div className="fni-page-shell"><h1 className="fni-page-title">Documentos</h1><p role="status" className="text-sm text-slate-600">Cargando documentos del ciclo…</p></div>;
  if (!ref || !workspace) return <div className="fni-page-shell"><h1 className="fni-page-title">Documentos</h1><p role="alert" className="text-sm text-slate-700">No se pudieron abrir los documentos. Vuelve a elegir el colegio y el ciclo.</p>{(contextError || error) && <p className="text-sm text-rose-700">{contextError || error}</p>}<Link to={foundation ? ROUTES.foundation.documents : ROUTES.school.dashboard} className="fni-toolbar-button">{foundation ? "Elegir colegio" : "Volver a mi colegio"}</Link></div>;

  function indicatorHref(entry: IndicatorEntry) {
    const query = new URLSearchParams({ cycleId: ref!.cycleId, area: entry.areaId, indicator: entry.indicatorId });
    if (!foundation) query.set("schoolId", ref!.schoolId);
    const base = foundation ? ROUTES.foundation.schoolReview.replace(":schoolId", encodeURIComponent(ref!.schoolId)) : ROUTES.school.evaluation;
    return `${base}?${query}`;
  }
  function indicatorLink(entry: IndicatorEntry) {
    return <Link to={indicatorHref(entry)} className={`rounded-sm text-sm text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline ${focusClass}`} aria-label={`${foundation ? "Revisar" : "Abrir"} indicador ${entry.indicatorLabel}`}>{entry.indicatorLabel}</Link>;
  }
  async function remove(selected: UploadedPdf[]) {
    const result = await deleteIndicatorDocuments(ref!, selected);
    for (const [id, remaining] of Object.entries(result.indicators)) setEvidence(id, remaining);
  }

  return <div className="fni-page-shell" data-evidence-focus-fallback tabIndex={-1}>
    {controls?.backAction}
    <DocumentsPageHeader title={foundation ? "Documentos del colegio" : "Documentos"} schoolLabel={schoolLabel} description="Abre el nombre de un PDF para verlo, o usa sus botones para descargarlo y eliminarlo.">
        <div className="w-full min-w-0 space-y-1 sm:w-auto sm:max-w-xs"><label htmlFor={cycleInputId} className="fni-field-label">Ciclo</label><select id={cycleInputId} value={ref.cycleId} disabled={cyclesLoading || selection.busy} className={`fni-toolbar-select min-h-11 w-full min-w-0 ${focusClass}`} onChange={(event) => setParams((current) => { const next = new URLSearchParams(current); next.set("cycleId", event.currentTarget.value); return next; }, { state: location.state })}>{cycles.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isClosed ? " · Solo consulta" : ""}</option>)}</select></div>
        <button type="button" disabled={!canEdit || selection.busy} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50" onClick={() => { setUploaded(null); setNotice(""); setUploadOpen(true); }}>Subir documento</button>
    </DocumentsPageHeader>
    {controls?.navigation}
    {!cyclesLoading && cycle && (!canEdit || cycle.isClosed) && <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">{cycle.status !== "OPEN" || cycle.isClosed ? "Ciclo cerrado: puedes consultar y descargar los documentos." : "El formulario está enviado o aprobado. Puedes consultar y descargar sus documentos."}</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {uploaded && <div role="status" className="space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><p>{uploaded.documents.length === 1 ? "Documento subido correctamente." : `${uploaded.documents.length} PDF subidos correctamente.`}</p>{uploaded.documents.slice(0, 3).map(file => <PdfName key={file.id} file={file} />)}{uploaded.documents.length > 3 && <p>Y {uploaded.documents.length - 3} PDF más.</p>}<p className="break-words">Indicador: {uploaded.indicatorLabel}</p></div>}
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"><span className="font-semibold text-slate-900">{allFiles.length} PDF adjuntos</span><span>{allFiles.filter((entry) => entry.file.source === "permanent").length} permanentes</span><span>{indicators.filter((entry) => getDocumentRequirement(entry.response).notApplicable).length} No aplica</span></div>
    <div className={`grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 ${controls?.schoolFilter ? "xl:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"}`}>
      <label className="min-w-0 space-y-1"><span className="fni-field-label">Buscar documento</span><input type="search" value={search} disabled={selection.busy} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Nombre del archivo, indicador o área" className={`min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm ${focusClass}`} /></label>
      {controls?.schoolFilter}
      <label className="min-w-0 space-y-1"><span className="fni-field-label">Área</span><select aria-label="Área" value={area} disabled={selection.busy} onChange={(event) => setArea(event.currentTarget.value)} className={`fni-toolbar-select min-h-11 w-full ${focusClass}`}><option value="">Todas las áreas</option>{AREAS_SCHEMA.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
      <label className="min-w-0 space-y-1"><span className="fni-field-label">Tipo de documento</span><select aria-label="Tipo de documento" value={origin} disabled={selection.busy} onChange={(event) => setOrigin(event.currentTarget.value)} className={`fni-toolbar-select min-h-11 w-full ${focusClass}`}><option value="">Todos los tipos</option><option value="cycle">Del ciclo</option><option value="permanent">Permanentes</option></select></label>
    </div>
    {selectedIndicatorId && <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600"><span>Indicador: {activeIndicator?.indicatorLabel ?? selectedIndicatorId}</span><button type="button" disabled={selection.busy} className={`min-h-11 rounded px-2 font-medium underline underline-offset-4 ${focusClass}`} onClick={() => setParams((current) => { const next = new URLSearchParams(current); next.delete("indicatorId"); return next; }, { replace: true, state: location.state })}>Ver todos los indicadores</button></div>}
    <section aria-label="Archivos del ciclo" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold text-slate-900">Archivos</h2><p role="status" className="text-sm text-slate-600">{files.length === 1 ? "1 PDF visible" : `${files.length} PDF visibles`}</p></div>
      <DocumentSelectionToolbar selection={selection} context={ref} fileContexts={fileContexts} onRemove={canEdit ? remove : undefined} />
      {files.length ? <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{files.map((entry, index) => <DocumentFileRow key={entry.file.id ?? `${entry.indicatorId}:${index}`} file={entry.file} selection={selection} contextLabel="Indicador" actionContext={entry.indicatorLabel} context={<>{indicatorLink(entry)}<p className="text-xs text-slate-500">{entry.areaLabel}</p></>} canRemove={Boolean(canEdit)} onRemove={() => { setNotice(""); setToRemove(entry); }} />)}</ul> : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-600">{allFiles.length ? "No hay PDF que coincidan con los filtros." : "Este ciclo todavía no tiene PDF adjuntos."}</p>}
      {canEdit && files.some((entry) => entry.file.source === "permanent") && <p className="text-xs text-slate-500">Al eliminar un permanente de este indicador, el PDF sigue disponible en la biblioteca y en sus otros usos.</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    </section>
    {!origin && withoutPdf.length > 0 && <details className="rounded-xl border border-slate-200 bg-slate-50 p-4" open={Boolean(query || selectedIndicatorId)}><summary className={`cursor-pointer rounded text-sm font-medium text-slate-700 ${focusClass}`}>Indicadores sin PDF ({withoutPdf.length}) · Incluye No aplica</summary><ul className="mt-4 space-y-4">{withoutPdf.map((entry) => <li key={entry.indicatorId} className="space-y-2 border-t border-slate-200 pt-4"><div>{indicatorLink(entry)}<p className="text-xs text-slate-500">{entry.areaLabel}</p></div><DocumentRequirementControl context={ref} indicatorId={entry.indicatorId} indicatorLabel={entry.indicatorLabel} value={getDocumentRequirement(entry.response)} hasFiles={false} disabled={selection.busy} onChange={canEdit ? (value) => setDocumentRequirement(entry.indicatorId, value) : undefined} />{!getDocumentRequirement(entry.response).notApplicable && (entry.response.documentRef.trim() || entry.response.comments.trim()) && <p className="whitespace-pre-wrap break-words text-sm text-slate-600">{[entry.response.documentRef.trim(), entry.response.comments.trim()].filter(Boolean).join("\n")}</p>}</li>)}</ul></details>}
    {uploadOpen && <UploadCycleDocumentDialog context={ref} schoolLabel={schoolLabel} cycleLabel={cycle?.name ?? `Ciclo ${ref.cycleId}`} indicators={uploadIndicators} initialIndicatorId={selectedIndicatorId} initialArea={area} disabled={!canEdit} onBusyChange={selection.setBusy} onDismiss={() => setUploadOpen(false)} onUploaded={(indicatorId, files, documents) => {
      setEvidence(indicatorId, files);
      setUploaded({ documents, indicatorLabel: uploadIndicators.find((indicator) => indicator.id === indicatorId)?.label ?? indicatorId });
      setUploadOpen(false); setSearch(""); setArea(""); setOrigin(""); selection.clear();
      if (selectedIndicatorId && selectedIndicatorId !== indicatorId) setParams((current) => { const next = new URLSearchParams(current); next.delete("indicatorId"); return next; }, { replace: true, state: location.state });
    }} />}
    {toRemove && <RemoveEvidenceDialog files={[toRemove.file]} context={{ ...ref, indicatorLabel: toRemove.indicatorLabel }} disabled={!canEdit} onDismiss={() => setToRemove(null)} onConfirm={async () => {
      selection.setBusy(true);
      try { await remove([toRemove.file]); setNotice(toRemove.file.source === "permanent" ? "Documento retirado del indicador. Sigue disponible en la biblioteca permanente." : "Documento enviado a la papelera."); setToRemove(null); }
      finally { selection.setBusy(false); }
    }} />}
  </div>;
}
