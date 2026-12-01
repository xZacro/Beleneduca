import type { ReactNode } from "react";
import PdfActions, { PdfName } from "./PdfActions";
import type { UploadedPdf } from "./types";
import type { DocumentSelection } from "./useDocumentSelection";

const dateFormat = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" });

export function DocumentRowLayout({ document, context, actions }: { document: ReactNode; context: ReactNode; actions: ReactNode }) {
  return <li className="grid gap-3 p-4 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:items-center xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_auto]">
    <div className="min-w-0">{document}</div>
    <div className="min-w-0 space-y-1 break-words [overflow-wrap:anywhere]">{context}</div>
    <div className="flex min-w-0 flex-wrap items-center gap-1 md:col-span-2 md:justify-end xl:col-span-1">{actions}</div>
  </li>;
}

export default function DocumentFileRow({ file, contextLabel, context, actionContext, detailLabel, selection, canRemove, disabled, onRemove }: {
  file: UploadedPdf;
  contextLabel: string;
  context: ReactNode;
  actionContext: string;
  detailLabel?: string;
  selection: DocumentSelection;
  canRemove: boolean;
  disabled?: boolean;
  onRemove: () => void;
}) {
  const managed = selection.availableFiles.some((entry) => entry.id === file.id);
  const locked = Boolean(disabled || selection.busy);
  return <DocumentRowLayout document={
    <div className="flex min-w-0 items-start gap-2">
      {selection.availableFiles.length > 1 && <label className="flex min-h-11 min-w-11 shrink-0 items-center justify-center"><input type="checkbox" aria-label={`Seleccionar ${file.name} de ${actionContext}`} checked={Boolean(file.id && selection.selectedIds.has(file.id))} disabled={locked || !managed} onChange={() => { if (file.id) selection.toggle(file.id); }} className="h-4 w-4 rounded accent-slate-800" /></label>}
      <div className="min-w-0 space-y-1">
        <PdfName file={file} prominent />
        <p className="pl-7 text-xs text-slate-500">{detailLabel ?? (file.source === "permanent" ? "Permanente" : "Del ciclo")} · {(file.size / 1024).toLocaleString("es-CL", { maximumFractionDigits: 1 })} KB{Number.isFinite(Date.parse(file.uploadedAt)) ? ` · Agregado el ${dateFormat.format(new Date(file.uploadedAt))}` : ""}</p>
      </div>
    </div>
    } context={<>
      <p className="text-xs text-slate-500">{contextLabel}</p>
      {context}
    </>} actions={<>
      <PdfActions file={file} />
      <button type="button" disabled={!canRemove || locked || !managed} onClick={onRemove} aria-label={`Eliminar ${file.name} de ${actionContext}`} className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700">Eliminar</button>
    </>} />;
}
