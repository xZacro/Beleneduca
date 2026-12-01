import { useEffect, useState } from "react";
import { listPermanentDocuments, permanentDocumentCategories } from "./documentClient";
import DocumentFileRow from "./DocumentFileRow";
import DocumentsPageHeader from "./DocumentsPageHeader";
import DocumentSelectionToolbar from "./DocumentSelectionToolbar";
import PermanentDocumentDeleteDialog from "./PermanentDocumentDeleteDialog";
import UploadPermanentDocumentDialog from "./UploadPermanentDocumentDialog";
import type { PermanentDocument } from "./types";
import { useDocumentSelection } from "./useDocumentSelection";
import type { DocumentViewControls } from "./SchoolDocumentViews";

const groups = [...new Set(permanentDocumentCategories.map((category) => category.group))];
const normalized = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-CL");
const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";

export default function PermanentDocuments({ schoolId, schoolLabel, canUpload, controls }: { schoolId: string; schoolLabel: string; canUpload: boolean; controls?: DocumentViewControls }) {
  const [documents, setDocuments] = useState<PermanentDocument[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [versions, setVersions] = useState("current");
  const [upload, setUpload] = useState<{ previous: PermanentDocument | null; category: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [deletionIds, setDeletionIds] = useState<string[] | null>(null);
  const query = normalized(search.trim());
  const visible = (documents ?? []).filter((document) => {
    const context = permanentDocumentCategories.find((entry) => entry.id === document.category);
    return (!category || document.category === category)
      && (versions === "all" || document.isCurrent === (versions === "current"))
      && (!query || normalized([document.name, context?.name, context?.group].join(" ")).includes(query));
  });
  const selection = useDocumentSelection(visible);
  const currentCount = documents?.filter((document) => document.isCurrent).length ?? 0;
  const previousCount = (documents?.length ?? 0) - currentCount;

  useEffect(() => {
    let active = true;
    void listPermanentDocuments(schoolId).then(
      (result) => { if (active) { setDocuments(result); setLoading(false); } },
      () => { if (active) { setLoadError("No se pudieron cargar los documentos. Comprueba tu conexión y vuelve a intentarlo."); setLoading(false); } }
    );
    return () => { active = false; };
  }, [schoolId, attempt]);

  function reload() {
    setLoading(true); setLoadError(""); setAttempt((value) => value + 1);
  }

  function showUpload(previous: PermanentDocument | null = null) {
    setNotice("");
    setUpload({ previous, category: previous?.category ?? category });
  }

  return <div className="fni-page-shell" data-evidence-focus-fallback tabIndex={-1}>
    <DocumentsPageHeader title="Documentos permanentes" schoolLabel={schoolLabel} description={canUpload ? "Abre el nombre de un PDF para verlo, o usa sus botones para descargarlo y eliminarlo." : "Abre el nombre de un PDF para verlo o descárgalo para consultarlo."}>
      <button type="button" disabled={loading || selection.busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={reload}>Actualizar lista</button>
      {controls?.backAction}
      {canUpload && <button type="button" disabled={loading || Boolean(loadError) || selection.busy} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50" onClick={() => showUpload()}>Subir documento</button>}
    </DocumentsPageHeader>
    {controls?.navigation}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {loading ? <p role="status" className="text-sm text-slate-600">Cargando documentos permanentes…</p> : loadError ? <div className="space-y-3 rounded-xl border border-slate-200 p-4"><p role="alert" className="text-sm text-rose-700">{loadError}</p><button type="button" className="fni-toolbar-button" onClick={reload}>Reintentar</button></div> : <>
      <div className={`grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 ${controls?.schoolFilter ? "xl:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"}`}>
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Buscar documento</span><input type="search" value={search} disabled={selection.busy} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Nombre del archivo o categoría" className={`min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm ${focusClass}`} /></label>
        {controls?.schoolFilter}
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Categoría</span><select aria-label="Categoría" value={category} disabled={selection.busy} onChange={(event) => setCategory(event.currentTarget.value)} className={`fni-toolbar-select min-h-11 w-full ${focusClass}`}><option value="">Todas las categorías</option>{groups.map((group) => <optgroup key={group} label={group}>{permanentDocumentCategories.filter((entry) => entry.group === group).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</optgroup>)}</select></label>
        <label className="min-w-0 space-y-1"><span className="fni-field-label">Versiones</span><select aria-label="Versiones" value={versions} disabled={selection.busy} onChange={(event) => setVersions(event.currentTarget.value)} className={`fni-toolbar-select min-h-11 w-full ${focusClass}`}><option value="current">Actuales</option><option value="all">Todas las versiones</option><option value="previous">Anteriores</option></select></label>
      </div>
      <section aria-label="Archivos permanentes" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold text-slate-900">Archivos</h2><p role="status" className="text-sm text-slate-600">{visible.length === 1 ? "1 PDF visible" : `${visible.length} PDF visibles`} · {currentCount} {currentCount === 1 ? "actual" : "actuales"} · {previousCount} {previousCount === 1 ? "anterior" : "anteriores"}</p></div>
        <DocumentSelectionToolbar selection={selection} kind="permanent" onRequestRemove={canUpload ? (files) => { setNotice(""); setDeletionIds(files.flatMap((file) => file.id ? [file.id] : [])); } : undefined} />
        {visible.length ? <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{visible.map((document) => {
          const context = permanentDocumentCategories.find((entry) => entry.id === document.category);
          return <DocumentFileRow key={document.id} file={document} selection={selection} detailLabel={document.isCurrent ? "Versión actual" : "Versión anterior"} contextLabel="Categoría" actionContext={context?.name ?? document.category} context={<><p className="text-sm text-slate-600">{context?.name ?? document.category}</p>{context && <p className="text-xs text-slate-500">{context.group}</p>}{canUpload && document.isCurrent && <button type="button" disabled={selection.busy} aria-label={`Subir nueva versión de ${document.name}`} className={`inline-flex min-h-11 items-center rounded text-sm text-slate-600 underline underline-offset-4 hover:text-slate-900 disabled:opacity-40 ${focusClass}`} onClick={() => showUpload(document)}>Subir nueva versión</button>}</>} canRemove={canUpload} onRemove={() => { setNotice(""); setDeletionIds([document.id]); }} />;
        })}</ul> : <div className="space-y-2 rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-600"><p>{!documents?.length ? "Este colegio todavía no tiene documentos permanentes." : !query && !category && versions === "current" ? "No hay versiones actuales. Puedes consultar las versiones anteriores." : "No hay PDF que coincidan con los filtros."}</p>{Boolean(documents?.length) && <button type="button" className={`min-h-11 rounded font-medium underline underline-offset-4 ${focusClass}`} onClick={() => { setSearch(""); setCategory(""); setVersions("all"); }}>Ver todos los documentos y versiones</button>}</div>}
      </section>
    </>}
    {upload && <UploadPermanentDocumentDialog schoolId={schoolId} schoolLabel={schoolLabel} initialCategory={upload.category} previous={upload.previous} onBusyChange={selection.setBusy} onDismiss={() => setUpload(null)} onSaved={(document) => {
      setDocuments((previous) => [document, ...(previous ?? []).filter((row) => row.id !== document.id).map((row) => row.id === document.supersedesId ? { ...row, isCurrent: false } : row)]);
      setUpload(null); setSearch(""); setCategory(""); setVersions("current"); selection.clear();
      setNotice(document.supersedesId ? "Nueva versión guardada. Los usos de la versión anterior se conservan." : "Documento permanente guardado.");
    }} />}
    {deletionIds && <PermanentDocumentDeleteDialog schoolId={schoolId} documentIds={deletionIds} onDismiss={(needsRefresh) => { setDeletionIds(null); if (needsRefresh) reload(); }} onDeleted={(result) => {
      setDocuments((previous) => previous?.filter((row) => !result.deletedIds.includes(row.id)) ?? []);
      selection.clear(); setDeletionIds(null);
      setNotice((result.deletedIds.length === 1 ? "Documento enviado a la papelera." : `${result.deletedIds.length} documentos enviados a la papelera.`) + (result.preservedUses ? " Las evidencias de ciclos cerrados se conservaron." : ""));
    }} />}
  </div>;
}
