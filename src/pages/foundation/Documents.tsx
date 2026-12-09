import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../app/routes/routeConfig";
import { listCycles, listSchools } from "../../shared/admin/client";
import type { CycleSummaryDto, SchoolSummaryDto } from "../../shared/admin/apiContracts";
import { formatSchoolDisplayName } from "../../shared/useSchoolDirectory";
import CatalogDocumentDeleteDialog from "../../shared/fni/CatalogDocumentDeleteDialog";
import CatalogUploadDialog, { type CatalogUploadChoice } from "../../shared/fni/CatalogUploadDialog";
import DocumentFileRow from "../../shared/fni/DocumentFileRow";
import DocumentsPageHeader from "../../shared/fni/DocumentsPageHeader";
import { DocumentContextLink, DocumentRefreshButton } from "../../shared/fni/DocumentNavigation";
import { documentTabClass } from "../../shared/fni/documentNavigationState";
import DocumentTrashAccess from "../../shared/fni/DocumentTrashAccess";
import DocumentSelectionToolbar from "../../shared/fni/DocumentSelectionToolbar";
import { downloadDocumentReferences, listDocumentCatalog, permanentDocumentCategories } from "../../shared/fni/documentClient";
import type { CatalogDocument, CatalogDocumentUse, DocumentCatalog, SelectedDocumentRef } from "../../shared/fni/documentContracts";
import { PdfName } from "../../shared/fni/PdfActions";
import UploadCycleDocumentDialog from "../../shared/fni/UploadCycleDocumentDialog";
import UploadPermanentDocumentDialog from "../../shared/fni/UploadPermanentDocumentDialog";
import type { UploadedPdf } from "../../shared/fni/types";
import { useDocumentSelection } from "../../shared/fni/useDocumentSelection";

const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
const fieldClass = `fni-toolbar-select min-h-11 w-full min-w-0 ${focusClass}`;
const categoryGroups = [...new Set(permanentDocumentCategories.map((row) => row.group))];

export default function Documents() {
  const [params, setParams] = useSearchParams();
  const [directory, setDirectory] = useState<{ schools: SchoolSummaryDto[]; cycles: CycleSummaryDto[] } | null>(null);
  const [directoryError, setDirectoryError] = useState(false);
  const [loaded, setLoaded] = useState<{ key: string; result: DocumentCatalog } | null>(null);
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<{ text: string; files?: UploadedPdf[] } | null>(null);
  const [toDelete, setToDelete] = useState<SelectedDocumentRef[] | null>(null);
  const [upload, setUpload] = useState<"choose" | CatalogUploadChoice | null>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const uploadWasOpen = useRef(false);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const focusNextPage = useRef(false);
  const query = new URLSearchParams(params); query.set("pageSize", "25");
  const requestQuery = query.toString();
  const requestKey = `${attempt}:${requestQuery}`;
  const data = loaded?.key === requestKey ? loaded.result : null;
  const error = loadError?.key === requestKey ? loadError.message : "";
  const items = data?.items ?? [];
  const selection = useDocumentSelection(items.map((entry) => ({ ...entry.file, id: entry.key })));
  const selected = items.filter((entry) => selection.selectedIds.has(entry.key));
  const readOnlySelected = selected.some((entry) => !entry.canDelete);
  const schoolId = params.get("schoolId") ?? "";
  const cycleId = params.get("cycleId") ?? "";
  const kind = params.get("kind") ?? "all";
  const categoryId = params.get("categoryId") ?? "";
  const versions = params.get("versions") ?? "all";
  const search = params.get("q") ?? "";
  const advanced = Boolean(categoryId) || versions !== "all";

  useEffect(() => {
    if (data && focusNextPage.current) {
      listHeading.current?.focus({ preventScroll: true });
      listHeading.current?.scrollIntoView({ block: "start" });
      focusNextPage.current = false;
    }
  }, [data]);
  useEffect(() => {
    if (upload) uploadWasOpen.current = true;
    else if (uploadWasOpen.current && !selection.busy) { uploadButton.current?.focus({ preventScroll: true }); uploadWasOpen.current = false; }
  }, [upload, selection.busy]);

  useEffect(() => {
    let active = true;
    void Promise.all([listSchools(), listCycles()]).then(([schools, cycles]) => {
      if (active) { setDirectory({ schools: [...schools].sort((a, b) => formatSchoolDisplayName(a).localeCompare(formatSchoolDisplayName(b), "es")), cycles: [...cycles].sort((a, b) => b.id.localeCompare(a.id)) }); setDirectoryError(false); }
    }, () => { if (active) setDirectoryError(true); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void listDocumentCatalog(new URLSearchParams(requestQuery)).then(
        (result) => { if (active) setLoaded({ key: requestKey, result }); },
        () => { if (active) setLoadError({ key: requestKey, message: "No se pudieron cargar los documentos. Revisa tu conexión y vuelve a intentarlo." }); }
      );
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [requestKey, requestQuery]);

  function refresh() { focusNextPage.current = false; selection.clear(); setAttempt((value) => value + 1); }
  function choose(key: string, value: string) {
    focusNextPage.current = false;
    setParams((current) => {
      const next = new URLSearchParams(current); next.delete("page");
      if (value && (!["kind", "versions"].includes(key) || value !== "all")) next.set(key, value); else next.delete(key);
      if (key === "kind" && value !== "permanent") { next.delete("categoryId"); next.delete("versions"); }
      if (key === "categoryId" && value) next.set("kind", "permanent");
      return next;
    }, { replace: true });
  }
  function goToPage(page: number) {
    focusNextPage.current = true;
    setParams((current) => { const next = new URLSearchParams(current); next.set("page", String(page)); return next; }, { replace: true });
  }
  function afterUpload(files: UploadedPdf[]) {
    setUpload(null); setParams({}, { replace: true }); refresh();
    setNotice({ text: files.length === 1 ? "Documento subido correctamente." : `${files.length} PDF subidos correctamente.`, files });
  }
  function schoolHref(entry: CatalogDocument) {
    const search = new URLSearchParams();
    if (entry.kind === "permanent" && entry.inLibrary) search.set("vista", "permanentes");
    const cycle = entry.uses.find((use) => use.cycleId === cycleId) ?? entry.uses[0];
    if (cycle) search.set("cycleId", cycle.cycleId);
    return `${ROUTES.foundation.schoolDocuments.replace(":schoolId", encodeURIComponent(entry.schoolId))}?${search}`;
  }
  function usageLink(entry: CatalogDocument, use: CatalogDocumentUse) {
    const query = new URLSearchParams({ cycleId: use.cycleId, area: use.areaId, indicator: use.indicatorId });
    return <Link to={`${ROUTES.foundation.schoolReview.replace(":schoolId", encodeURIComponent(entry.schoolId))}?${query}`} className={`block rounded text-sm text-slate-600 underline underline-offset-4 hover:text-slate-900 ${focusClass}`}>{use.cycleName} · {use.indicatorLabel}{use.closed ? " · Solo consulta" : ""}</Link>;
  }
  function location(entry: CatalogDocument) {
    return <>
      <DocumentContextLink to={schoolHref(entry)} className={`block rounded text-sm font-medium text-slate-700 underline-offset-4 hover:underline ${focusClass}`}>{entry.schoolCode} - {entry.schoolName}</DocumentContextLink>
      {entry.categoryLabel && <p className="text-sm text-slate-600">{entry.categoryLabel}</p>}
      {entry.kind === "evidence" ? usageLink(entry, entry.uses[0]) : entry.uses.length ? <details className="text-sm text-slate-600"><summary className={`min-h-11 cursor-pointer rounded py-3 ${focusClass}`}>Usos en ciclos ({entry.uses.length})</summary><ul className="space-y-2 pb-2">{entry.uses.map((use) => <li key={use.evidenceId}>{usageLink(entry, use)}</li>)}</ul></details> : <p className="text-xs text-slate-500">Disponible en biblioteca · Sin usos en ciclos</p>}
      {entry.blockedReason && <p className="text-xs text-slate-500">{entry.blockedReason}</p>}
    </>;
  }

  return <div className="fni-page-shell" data-evidence-focus-fallback tabIndex={-1}>
    <DocumentsPageHeader title="Documentos" description="Consulta los PDF de todos los colegios. Los permanentes aparecen una vez y muestran sus ciclos de uso.">
      <DocumentRefreshButton disabled={selection.busy} onClick={refresh} />
      <button ref={uploadButton} type="button" disabled={!directory || directoryError || selection.busy} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50" onClick={() => { setNotice(null); setUpload("choose"); }}>Subir documento</button>
    </DocumentsPageHeader>
    <nav aria-label="Tipos de documentos" className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-slate-200">
      {([{ id: "all", label: "Todos" }, { id: "evidence", label: "Del ciclo" }, { id: "permanent", label: "Permanentes" }] as const).map(view => <button key={view.id} type="button" aria-pressed={kind === view.id} disabled={selection.busy} className={`${documentTabClass(kind === view.id)} disabled:opacity-50`} onClick={() => choose("kind", view.id)}>{view.label}</button>)}
      <div className="ml-auto"><DocumentTrashAccess schools={directory?.schools ?? []} schoolId={schoolId} disabled={!directory || directoryError || selection.busy} /></div>
    </nav>
    {kind === "permanent" && <p className="text-sm text-slate-600">Solo documentos permanentes. Elige Todos los ciclos para incluir también los PDF que todavía no se han usado en un ciclo.</p>}
    {notice && <div role="status" className="space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><p>{notice.text}</p>{notice.files?.slice(0, 3).map(file => <PdfName key={file.id} file={file} />)}{notice.files && notice.files.length > 3 && <p>Y {notice.files.length - 3} PDF más.</p>}</div>}
    {directoryError && <p role="alert" className="text-sm text-rose-700">No se pudieron cargar los filtros de colegio y ciclo. Pulsa Actualizar lista para volver a intentarlo.</p>}
    <div className="space-y-3 rounded-xl bg-slate-50 p-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Buscar documento</span><input type="search" value={search} disabled={selection.busy} placeholder="Archivo, colegio, indicador o categoría" className={`min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm ${focusClass}`} onChange={(event) => choose("q", event.currentTarget.value)} /></label>
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Colegio</span><select aria-label="Colegio" value={schoolId} disabled={!directory || selection.busy} className={fieldClass} onChange={(event) => choose("schoolId", event.currentTarget.value)}><option value="">Todos los colegios</option>{schoolId && !directory?.schools.some((row) => row.id === schoolId) && <option value={schoolId}>Colegio no disponible</option>}{directory?.schools.map((school) => <option key={school.id} value={school.id}>{formatSchoolDisplayName(school)}</option>)}</select></label>
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Ciclo de uso</span><select aria-label="Ciclo de uso" value={cycleId} disabled={!directory || selection.busy} className={fieldClass} onChange={(event) => choose("cycleId", event.currentTarget.value)}><option value="">Todos los ciclos</option>{cycleId && !directory?.cycles.some((row) => row.id === cycleId) && <option value={cycleId}>Ciclo no disponible</option>}{directory?.cycles.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name}{cycle.isClosed || cycle.status !== "OPEN" ? " · Solo consulta" : ""}</option>)}</select></label>
      </div>
      <details open={advanced}><summary className={`w-fit min-h-11 cursor-pointer rounded py-3 text-sm font-medium text-slate-700 ${focusClass}`}>Categoría y versiones{advanced ? " · Filtros activos" : ""}</summary><div className="grid gap-3 pt-2 sm:grid-cols-2">
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Categoría permanente</span><select aria-label="Categoría permanente" value={categoryId} disabled={selection.busy || kind === "evidence"} className={fieldClass} onChange={(event) => choose("categoryId", event.currentTarget.value)}><option value="">Todas las categorías</option>{categoryGroups.map((group) => <optgroup key={group} label={group}>{permanentDocumentCategories.filter((row) => row.group === group).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</optgroup>)}</select></label>
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Versiones permanentes</span><select aria-label="Versiones permanentes" value={versions} disabled={selection.busy || kind !== "permanent"} className={fieldClass} onChange={(event) => choose("versions", event.currentTarget.value)}><option value="all">Todas las versiones</option><option value="current">Actuales</option><option value="previous">Anteriores</option></select></label>
      </div></details>
      {(schoolId || cycleId || search || kind !== "all" || advanced) && <button type="button" disabled={selection.busy} className={`min-h-11 rounded px-1 text-sm font-medium text-slate-600 underline underline-offset-4 ${focusClass}`} onClick={() => setParams({}, { replace: true })}>Limpiar filtros</button>}
    </div>
    <section aria-label="Lista de documentos" className="space-y-3" aria-busy={!data && !error}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 ref={listHeading} tabIndex={-1} className="scroll-mt-32 text-base font-semibold text-slate-900 focus:outline-none">Archivos</h2>{data && <p role="status" className="text-sm text-slate-600">{data.total} PDF · {data.schoolCount} {data.schoolCount === 1 ? "colegio" : "colegios"} · {data.permanentCount} {data.permanentCount === 1 ? "permanente" : "permanentes"}</p>}</div>
      {error ? <div className="space-y-2 rounded-xl border border-slate-200 p-4"><p role="alert" className="text-sm text-rose-700">{error}</p><button type="button" className="fni-toolbar-button" onClick={refresh}>Reintentar</button></div> : !data ? <p role="status" className="text-sm text-slate-600">Buscando documentos…</p> : <>
        <DocumentSelectionToolbar selection={selection} selectAllLabel="Seleccionar esta página" removeDisabled={readOnlySelected} onRequestRemove={() => { setNotice(null); setToDelete(selected.map((entry) => ({ id: entry.file.id!, kind: entry.kind }))); }} onDownload={async () => { await downloadDocumentReferences(selected.map((entry) => ({ file: entry.file, reference: entry.download }))); }} />
        {readOnlySelected && <p className="text-sm text-slate-600">La selección incluye documentos de solo consulta. Puedes descargarlos; desmárcalos para eliminar los demás.</p>}
        {items.length ? <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{items.map((entry) => <DocumentFileRow key={entry.key} file={{ ...entry.file, id: entry.key }} selection={selection} contextLabel="Colegio y ubicación" actionContext={`${entry.schoolCode} - ${entry.schoolName}`} context={location(entry)} detailLabel={entry.kind === "permanent" ? `Permanente · ${entry.inLibrary ? entry.isCurrent ? "Versión actual" : "Versión anterior" : "Retirado de biblioteca"}` : "Del ciclo"} canRemove={entry.canDelete} onRemove={() => { setNotice(null); setToDelete([{ id: entry.file.id!, kind: entry.kind }]); }} />)}</ul> : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-600">{schoolId || cycleId || search || kind !== "all" || advanced ? "No hay PDF que coincidan con los filtros." : "Todavía no hay documentos disponibles."}</p>}
        {data.pageCount > 1 && <nav aria-label="Páginas de documentos" className="flex flex-wrap items-center justify-between gap-2"><button type="button" disabled={data.page === 1 || selection.busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => goToPage(data.page - 1)}>Anterior</button><p className="text-sm text-slate-600">Página {data.page} de {data.pageCount}</p><button type="button" disabled={data.page === data.pageCount || selection.busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => goToPage(data.page + 1)}>Siguiente</button></nav>}
      </>}
    </section>
    {toDelete && <CatalogDocumentDeleteDialog documents={toDelete} onDismiss={(needsRefresh) => { setToDelete(null); if (needsRefresh) refresh(); }} onDeleted={(result) => { setToDelete(null); refresh(); setNotice({ text: `${result.deleted.length === 1 ? "Documento enviado" : `${result.deleted.length} documentos enviados`} a la papelera.${result.preservedUses ? " Las evidencias de ciclos cerrados siguen disponibles en solo consulta." : ""}` }); }} />}
    {upload === "choose" && directory && <CatalogUploadDialog schools={directory.schools} cycles={directory.cycles} initialSchoolId={schoolId} initialCycleId={cycleId} onDismiss={() => setUpload(null)} onContinue={setUpload} />}
    {upload && upload !== "choose" && (upload.kind === "permanent" ? <UploadPermanentDocumentDialog schoolId={upload.schoolId} schoolLabel={upload.schoolLabel} initialCategory={categoryId} previous={null} onBusyChange={selection.setBusy} onDismiss={() => setUpload(null)} onSaved={file => afterUpload([file])} /> : <UploadCycleDocumentDialog context={{ schoolId: upload.schoolId, cycleId: upload.cycleId }} schoolLabel={upload.schoolLabel} cycleLabel={upload.cycleLabel} indicators={upload.indicators} initialIndicatorId="" initialArea="" disabled={false} onBusyChange={selection.setBusy} onDismiss={() => setUpload(null)} onUploaded={(_indicatorId, _files, files) => afterUpload(files)} />)}
  </div>;
}
