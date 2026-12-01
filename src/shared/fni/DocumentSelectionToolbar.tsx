import { useEffect, useRef, useState } from "react";
import { documentBatchRules, downloadSelectedDocuments } from "./documentClient";
import type { DocumentResource } from "./documentContracts";
import RemoveEvidenceDialog, { type EvidenceContext } from "./RemoveEvidenceDialog";
import type { UploadedPdf } from "./types";
import type { DocumentSelection } from "./useDocumentSelection";

export default function DocumentSelectionToolbar({ selection, context, fileContexts, disabled, removeDisabled, onDownload, onRemove, onRequestRemove, kind = "evidence", selectAllLabel = "Seleccionar todos" }: {
  selection: DocumentSelection;
  context?: EvidenceContext;
  fileContexts?: Record<string, string>;
  disabled?: boolean;
  removeDisabled?: boolean;
  onDownload?: (files: UploadedPdf[]) => Promise<void>;
  onRemove?: (files: UploadedPdf[]) => Promise<void>;
  onRequestRemove?: (files: UploadedPdf[]) => void;
  kind?: DocumentResource;
  selectAllLabel?: string;
}) {
  const all = useRef<HTMLInputElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const downloading = useRef(false);
  const [toRemove, setToRemove] = useState<UploadedPdf[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [wide, setWide] = useState(false);
  const count = selection.selectedFiles.length;
  const overLimit = count > documentBatchRules.maxFiles;
  const locked = disabled || selection.busy;
  const showTools = selection.availableFiles.length > 1 || count > 0;

  useEffect(() => {
    const element = toolbar.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 560));
    observer.observe(element);
    return () => observer.disconnect();
  }, [showTools]);

  useEffect(() => {
    if (all.current) all.current.indeterminate = selection.partiallySelected;
  }, [selection.partiallySelected]);

  async function download() {
    if (locked || overLimit || downloading.current || !count) return;
    downloading.current = true;
    selection.setBusy(true);
    setError("");
    setNotice("");
    try {
      if (onDownload) await onDownload(selection.selectedFiles);
      else await downloadSelectedDocuments(selection.selectedFiles, kind);
      setNotice(count === 1 ? "Descarga preparada." : `Descarga preparada con ${count} documentos.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo preparar la descarga. Inténtalo nuevamente.");
    } finally {
      downloading.current = false;
      selection.setBusy(false);
    }
  }

  if (!showTools && !notice && !error && !toRemove) return null;

  return (
    <div ref={toolbar} className={count && wide ? "sticky top-[var(--fni-header-height,4.5rem)] z-20 space-y-2 rounded-xl bg-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.12)]" : "space-y-2"}>
      {showTools && <div className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-sm ${count ? "border border-slate-400 bg-slate-100" : "bg-slate-100/60"}`}>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-slate-700">
          <input ref={all} type="checkbox" checked={selection.allSelected} aria-checked={selection.partiallySelected ? "mixed" : selection.allSelected} disabled={locked} onChange={() => { selection.toggleAll(); setNotice(""); setError(""); }} className="h-4 w-4 rounded accent-slate-800" />
          {selectAllLabel}
        </label>
        <span role="status" className={count ? "inline-flex min-h-8 items-center rounded-lg bg-white px-3 py-1 font-semibold text-slate-900 ring-1 ring-inset ring-slate-300" : "text-slate-600"}>{count === 1 ? "1 documento seleccionado" : count ? `${count} documentos seleccionados` : `${selection.availableFiles.length} PDF`}</span>
        {count > 0 && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" disabled={locked || overLimit} className="fni-toolbar-button-primary min-h-11 max-w-full gap-2 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700" onClick={() => void download()}>
              <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" />
              </svg>
              <span>{selection.busy ? "Preparando descarga…" : "Descargar seleccionados"}</span>
            </button>
            {(onRemove || onRequestRemove) && <button type="button" disabled={locked || overLimit || removeDisabled} className="min-h-11 rounded-lg px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700" onClick={() => { setError(""); setNotice(""); if (onRequestRemove) onRequestRemove([...selection.selectedFiles]); else setToRemove([...selection.selectedFiles]); }}>Eliminar seleccionados</button>}
            <button type="button" disabled={locked} className="min-h-11 rounded-lg px-2 py-2 text-sm text-slate-600 underline-offset-4 hover:underline disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700" onClick={() => { selection.clear(); setNotice(""); setError(""); }}>Cancelar selección</button>
          </div>
        )}
      </div>}
      {overLimit && <p role="alert" className="text-sm text-amber-800">Puedes trabajar con hasta {documentBatchRules.maxFiles} documentos por operación. Reduce la selección.</p>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <p role="status" className="text-sm text-emerald-800">{notice}</p>
      {toRemove && onRemove && (
        <RemoveEvidenceDialog files={toRemove} context={context} fileContexts={fileContexts} disabled={disabled} onDismiss={() => setToRemove(null)} onConfirm={async () => {
          await onRemove(toRemove);
          selection.clear();
          setToRemove(null);
          const permanent = toRemove.filter((file) => file.source === "permanent").length;
          setNotice(permanent === toRemove.length ? (permanent === 1 ? "Documento desvinculado. Sigue disponible en la biblioteca permanente." : "Documentos desvinculados. Siguen disponibles en la biblioteca permanente.") : permanent ? "PDF del ciclo enviados a la papelera y permanentes desvinculados. Los permanentes siguen en la biblioteca." : toRemove.length === 1 ? "Documento enviado a la papelera." : `${toRemove.length} documentos enviados a la papelera.`);
        }} />
      )}
    </div>
  );
}
