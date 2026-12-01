import { useEffect, useRef, useState } from "react";
import { ApiError } from "../api";
import { listDocumentTrash, restoreDocument } from "./documentClient";
import type { DocumentTrash as TrashData, TrashedDocument } from "./documentContracts";
import DocumentsPageHeader from "./DocumentsPageHeader";
import { DocumentRowLayout } from "./DocumentFileRow";
import { PdfName } from "./PdfActions";
import type { DocumentViewControls } from "./SchoolDocumentViews";

const dateFormat = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short" });
function errorMessage(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return "Tu sesión terminó. Vuelve a ingresar para continuar.";
    if (cause.status < 500 && !cause.message.includes(cause.path)) return cause.message;
  }
  return "No se pudo completar la solicitud. Revisa tu conexión y vuelve a intentarlo.";
}

export default function DocumentTrash({ schoolId, schoolLabel, includePermanents, controls }: { schoolId: string; schoolLabel: string; includePermanents: boolean; controls?: DocumentViewControls }) {
  const [data, setData] = useState<TrashData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [origin, setOrigin] = useState("all");
  const [restoring, setRestoring] = useState("");
  const pending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    void listDocumentTrash(schoolId).then((result) => { if (active) { setData(result); setLoading(false); } }, (cause: unknown) => { if (active) { setError(errorMessage(cause)); setLoading(false); } });
    return () => { active = false; };
  }, [schoolId, attempt]);

  async function restore(document: TrashedDocument) {
    if (pending.current || loading) return;
    pending.current = true;
    setRestoring(`${document.kind}:${document.id}`);
    setError("");
    setNotice("");
    try {
      await restoreDocument(document);
      if (!mounted.current) return;
      setData((previous) => previous ? { ...previous, items: previous.items.filter((row) => row.id !== document.id || row.kind !== document.kind) } : previous);
      setNotice(document.kind === "permanent" ? `${document.name} volvió a la biblioteca${document.isCurrent ? ". Puedes vincularlo nuevamente desde el indicador." : ", en Versiones anteriores."}` : `${document.name} volvió a su indicador del ${document.cycleName ?? document.cycleId}.`);
      heading.current?.focus({ preventScroll: true });
    } catch (cause) {
      if (mounted.current) { setError(errorMessage(cause)); setAttempt((value) => value + 1); heading.current?.focus({ preventScroll: true }); }
    } finally {
      pending.current = false;
      if (mounted.current) setRestoring("");
    }
  }

  const query = search.trim().toLocaleLowerCase("es-CL");
  const visible = (data?.items ?? []).filter((item) => (origin === "all" || item.kind === origin) && `${item.name} ${item.cycleName ?? ""} ${item.indicatorName ?? ""}`.toLocaleLowerCase("es-CL").includes(query));
  return <div className="fni-page-shell">
    <DocumentsPageHeader title="Papelera" schoolLabel={schoolLabel} description="Consulta los documentos eliminados y recupéralos dentro del plazo indicado.">
      <button type="button" disabled={loading || Boolean(restoring)} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => { setError(""); setAttempt(value => value + 1); }}>Actualizar lista</button>
      {controls?.backAction}
    </DocumentsPageHeader>
    {controls?.navigation}
    <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
      <label className="min-w-0 space-y-1"><span className="fni-field-label">Buscar en papelera</span><input type="search" value={search} disabled={Boolean(restoring)} onChange={event => setSearch(event.currentTarget.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700" placeholder="Nombre, ciclo o indicador" /></label>
      {controls?.schoolFilter}
      {includePermanents && <label className="min-w-0 space-y-1"><span className="fni-field-label">Tipo de documento</span><select aria-label="Tipo de documento" value={origin} disabled={Boolean(restoring)} onChange={event => setOrigin(event.currentTarget.value)} className="fni-toolbar-select min-h-11 w-full min-w-0"><option value="all">Todos los tipos</option><option value="evidence">Del ciclo</option><option value="permanent">Permanentes</option></select></label>}
    </div>
    <details className="rounded-xl border border-slate-200 px-4 text-sm text-slate-600">
      <summary className="min-h-11 cursor-pointer rounded py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">{data ? `Dispones de ${data.retentionDays} días para recuperar un documento` : "Plazo y destino de recuperación"}</summary>
      <div className="space-y-2 pb-4"><p>La fecha límite aparece en cada archivo. Los documentos del ciclo vuelven a su indicador si todavía permite cambios. Las evidencias de ciclos cerrados se conservan.</p>{includePermanents && <p>Los permanentes vuelven a la biblioteca. Sus vínculos retirados de ciclos abiertos se agregan nuevamente desde cada indicador.</p>}</div>
    </details>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <p role="status" className={notice ? "rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900" : "sr-only"}>{notice}</p>
    <section aria-label="Documentos eliminados" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900">Archivos eliminados</h2>{!loading && data && <p role="status" className="text-sm text-slate-600">{visible.length === 1 ? "1 PDF" : `${visible.length} PDF`}</p>}</div>
      {loading ? <p role="status" className="text-sm text-slate-600">Consultando papelera…</p> : data && <>
        {visible.length ? <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{visible.map(item => <DocumentRowLayout key={`${item.kind}:${item.id}`}
          document={<div className="space-y-1"><PdfName file={{ name: item.name, type: "application/pdf", size: 0, uploadedAt: item.deletedAt }} prominent /><p className="break-words pl-7 text-xs text-slate-500">Eliminado el {dateFormat.format(new Date(item.deletedAt))} por {item.deletedByName}</p></div>}
          context={<><p className="text-xs text-slate-500">{item.kind === "permanent" ? "Biblioteca permanente" : item.cycleName ?? item.cycleId}</p><p className="text-sm text-slate-600">{item.kind === "permanent" ? item.isCurrent ? "Versión actual" : "Versión anterior" : item.indicatorName}</p><p className="text-xs text-slate-500">Recuperable hasta el {dateFormat.format(new Date(item.restoreUntil))}</p>{item.blockedReason && <p className="text-sm text-amber-800">{item.blockedReason}</p>}</>}
          actions={<button type="button" disabled={Boolean(restoring) || !item.canRestore} aria-label={`Restaurar ${item.name}`} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => void restore(item)}>{restoring === `${item.kind}:${item.id}` ? "Restaurando…" : "Restaurar"}</button>}
        />)}</ul> : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-600">{data.items.length ? "No hay documentos que coincidan con estos filtros." : "La papelera está vacía."}</p>}
      </>}
    </section>
  </div>;
}
