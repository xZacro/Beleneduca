import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../api";
import { createUploadKey, pdfUploadValidation, uploadIndicatorDocument } from "./documentClient";
import { addPdfUploads, isPendingPdfUpload, pdfUploadRules, runPdfUploadQueue, type PdfUploadItem } from "./pdfUploadQueue.mjs";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";
import type { SchoolCycleRef, UploadedPdf } from "./types";

export type UploadIndicator = { id: string; label: string; areaId: string; areaLabel: string; notApplicable: boolean };
const fieldClass = "min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
function uploadError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Tu sesión terminó. Vuelve a ingresar para continuar.";
    if (error.status < 500 && !error.message.includes(error.path)) return error.message;
  }
  return "No se pudo confirmar la carga. Revisa tu conexión y reintenta: los PDF ya guardados no se duplicarán.";
}
const statusLabel = { pending: "Listo para subir", invalid: "Revisar archivo", uploading: "Subiendo…", uploaded: "Cargado", failed: "No se pudo cargar" };

export default function UploadCycleDocumentDialog({ context, schoolLabel, cycleLabel, indicators, initialIndicatorId, initialArea, disabled, onBusyChange, onUploaded, onDismiss }: {
  context: SchoolCycleRef;
  schoolLabel: string;
  cycleLabel: string;
  indicators: UploadIndicator[];
  initialIndicatorId: string;
  initialArea: string;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onUploaded: (indicatorId: string, files: UploadedPdf[], uploaded: UploadedPdf[]) => void;
  onDismiss: () => void;
}) {
  const initialIndicator = indicators.find((indicator) => indicator.id === initialIndicatorId);
  const [area, setArea] = useState(initialIndicator?.areaId ?? initialArea);
  const [indicatorId, setIndicatorId] = useState(initialIndicator?.id ?? "");
  const [items, setItems] = useState<PdfUploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const areaInput = useRef<HTMLSelectElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const { dialog, cancelButton } = useDocumentDialog(areaInput);
  const pending = useRef(false);
  const stop = useRef(false);
  const active = useRef(true);
  const result = useRef<{ files: UploadedPdf[]; uploaded: UploadedPdf[] }>({ files: [], uploaded: [] });
  const id = useId();
  useEffect(() => { active.current = true; return () => { active.current = false; stop.current = true; }; }, []);
  const selected = indicators.find((indicator) => indicator.id === indicatorId && indicator.areaId === area);
  const areas = [...new Map(indicators.map((indicator) => [indicator.areaId, indicator.areaLabel])).entries()];
  const waiting = items.filter(isPendingPdfUpload).length;
  const loaded = items.filter(item => item.status === "uploaded").length;
  const invalid = items.filter(item => item.status === "invalid").length;
  const failed = items.filter(item => item.status === "failed").length;
  const attempted = items.filter(item => ["uploaded", "failed"].includes(item.status)).length;
  const ready = Boolean(waiting && selected && !selected.notApplicable && !disabled && !busy);

  function close() {
    if (pending.current) return;
    if (result.current.uploaded.length) onUploaded(indicatorId, result.current.files, result.current.uploaded);
    else onDismiss();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !selected || pending.current) return;
    pending.current = true; stop.current = false;
    setBusy(true); setStarted(true); setStopping(false); setError(""); setNotice(""); onBusyChange(true);
    try {
      await runPdfUploadQueue(items, item => uploadIndicatorDocument(context, selected.id, item.file, item.uploadKey), {
        onProgress: next => { if (active.current) setItems(next); },
        onUploaded: (_item, { files, ...uploaded }) => { result.current = { files, uploaded: [...result.current.uploaded, uploaded] }; },
        shouldStop: () => stop.current || !active.current,
        stopOnError: cause => !(cause instanceof ApiError) || [401, 403, 409].includes(cause.status) || cause.status >= 500,
        formatError: uploadError,
      });
    } finally {
      pending.current = false; onBusyChange(false);
      if (active.current) { setBusy(false); setStopping(false); }
    }
  }

  return <dialog ref={dialog} aria-labelledby={`${id}-heading`} aria-describedby={`${id}-description`} onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); close(); }} className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <h2 id={`${id}-heading`} className="text-xl font-semibold">Subir documentos</h2>
      <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><p className="break-words font-medium">{schoolLabel}</p><p>{cycleLabel}</p></div>
      <p id={`${id}-description`} className="text-sm text-slate-600">Selecciona uno o varios PDF. Todos se agregarán al mismo indicador y conservarán sus nombres originales.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1"><label htmlFor={`${id}-area`} className="fni-field-label">Área</label><select ref={areaInput} id={`${id}-area`} required value={area} disabled={busy || started || disabled} className={fieldClass} onChange={(event) => { setArea(event.currentTarget.value); setIndicatorId(""); }}><option value="">Selecciona un área</option>{areas.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></div>
        <div className="min-w-0 space-y-1"><label htmlFor={`${id}-indicator`} className="fni-field-label">Indicador</label><select id={`${id}-indicator`} required value={indicatorId} disabled={!area || busy || started || disabled} className={fieldClass} onChange={(event) => setIndicatorId(event.currentTarget.value)}><option value="">{area ? "Selecciona un indicador" : "Elige primero un área"}</option>{indicators.filter((indicator) => indicator.areaId === area).map((indicator) => <option key={indicator.id} value={indicator.id} disabled={indicator.notApplicable}>{indicator.label}{indicator.notApplicable ? " · No aplica" : ""}</option>)}</select></div>
      </div>
      {selected && <p className="break-words text-xs text-slate-600">Indicador: {selected.label}</p>}
      {selected?.notApplicable && <p role="alert" className="text-sm text-amber-800">Este indicador está marcado No aplica. Vuelve a solicitar el PDF desde el indicador antes de subir archivos.</p>}
      {!started && <div className="space-y-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <label htmlFor={`${id}-files`} className="fni-field-label">Archivos PDF</label>
        <input ref={fileInput} id={`${id}-files`} type="file" multiple hidden accept=".pdf,application/pdf" disabled={busy || disabled} onChange={(event) => {
          const added = addPdfUploads(items, Array.from(event.currentTarget.files ?? []), createUploadKey, pdfUploadValidation);
          setItems(added.items); setError(added.error); setNotice(added.repeated ? `${added.repeated === 1 ? "Un archivo ya estaba seleccionado" : `${added.repeated} archivos ya estaban seleccionados`}; se conserva una sola copia.` : "");
          event.currentTarget.value = "";
        }} />
        <button ref={chooseButton} type="button" disabled={busy || disabled} aria-describedby={`${id}-file-help${error ? ` ${id}-file-error` : ""}`} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => fileInput.current?.click()}>Seleccionar archivos</button>
        <p id={`${id}-file-help`} className="text-xs leading-5 text-slate-600">Puedes elegir varios archivos y añadir más antes de subir. Hasta {pdfUploadRules.maxFiles} PDF, 10 MB por archivo y 100 MB en total.</p>
      </div>}
      {items.length > 0 && <section aria-label="Archivos seleccionados" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{items.length} {items.length === 1 ? "archivo seleccionado" : "archivos seleccionados"}</h3>{!started && <button type="button" className="min-h-11 rounded px-2 text-sm font-medium text-slate-600 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700" onClick={() => { setItems([]); setNotice(""); setError(""); chooseButton.current?.focus(); }}>Quitar todos</button>}</div>
        <ul className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-2" tabIndex={0} aria-label="Lista de PDF para cargar">{items.map(item => <li key={item.uploadKey} className={`flex flex-wrap items-start gap-2 rounded-lg p-2 ${["invalid", "failed"].includes(item.status) ? "bg-rose-50" : item.status === "uploaded" ? "bg-emerald-50" : "bg-slate-50"}`}>
          <div className="min-w-0 flex-1 basis-48"><p className="break-words text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">{item.file.name}</p><p className={`text-xs ${["invalid", "failed"].includes(item.status) ? "text-rose-800" : item.status === "uploaded" ? "text-emerald-800" : "text-slate-600"}`}>{(item.file.size / 1024).toLocaleString("es-CL", { maximumFractionDigits: 1 })} KB · {statusLabel[item.status]}</p>{item.error && <p className="mt-1 break-words text-sm text-rose-800">{item.error}</p>}</div>
          {!busy && item.status !== "uploaded" && <button type="button" aria-label={`Quitar ${item.file.name} de la selección`} className="min-h-11 rounded px-3 text-sm text-slate-600 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700" onClick={() => { setItems(current => current.filter(row => row.uploadKey !== item.uploadKey)); (chooseButton.current ?? cancelButton.current)?.focus(); }}>Quitar</button>}
        </li>)}</ul>
      </section>}
      {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
      {error && <p id={`${id}-file-error`} role="alert" className="text-sm text-rose-700">{error}</p>}
      {invalid > 0 && <p role="alert" className="text-sm text-rose-800">{invalid === 1 ? "Un archivo necesita revisión" : `${invalid} archivos necesitan revisión`}. Puedes quitarlo{invalid === 1 ? "" : "s"} de la selección. Solo se cargarán los PDF válidos.</p>}
      {started && <div className={`space-y-2 rounded-xl p-3 ${failed || invalid || waiting ? "bg-blue-50 text-blue-950" : "bg-emerald-50 text-emerald-950"}`}>
        <p role="status" aria-live="polite" className="text-sm font-medium">{stopping ? "Deteniendo después del archivo actual…" : busy ? `Cargando archivos · ${loaded} de ${items.length} PDF cargados` : `${loaded} de ${items.length} PDF ${items.length === 1 ? "cargado" : "cargados"}${waiting ? ` · ${waiting} por completar` : ""}${invalid ? ` · ${invalid} no válidos` : ""}.`}</p>
        <progress aria-label="Avance de la carga" value={attempted} max={items.length} className="h-2 w-full accent-slate-900" />
        {waiting > 0 && !busy && <p className="text-xs">Los PDF cargados ya están guardados. Puedes continuar con los pendientes sin volver a cargar los anteriores.</p>}
      </div>}
      {disabled && <p role="alert" className="text-sm text-amber-800">Este ciclo o formulario ya no admite cargas. Cierra la ventana y actualiza los documentos.</p>}
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white px-1 py-3">
        {busy ? <button type="button" disabled={stopping} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => { stop.current = true; setStopping(true); }}>Detener carga</button> : <button ref={cancelButton} type="button" onClick={close} className="fni-toolbar-button min-h-11">{loaded > 0 && !waiting && !invalid ? "Listo" : started ? "Cerrar" : "Cancelar"}</button>}
        {(!started || waiting > 0) && <button type="submit" disabled={!ready} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50">{busy ? "Subiendo…" : started ? `${failed ? "Reintentar pendientes" : "Continuar carga"} (${waiting})` : waiting ? `Subir ${waiting} PDF` : "Subir PDF"}</button>}
      </div>
    </form>
  </dialog>;
}
