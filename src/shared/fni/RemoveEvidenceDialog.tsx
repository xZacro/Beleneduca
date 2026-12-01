import { useId, useRef, useState } from "react";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import type { SchoolCycleRef, UploadedPdf } from "./types";

export type EvidenceContext = SchoolCycleRef & { indicatorLabel?: string };

export default function RemoveEvidenceDialog({ files, context, fileContexts, disabled, onConfirm, onDismiss }: {
  files: UploadedPdf[];
  context?: EvidenceContext;
  fileContexts?: Record<string, string>;
  disabled?: boolean;
  onConfirm: () => Promise<void>;
  onDismiss: () => void;
}) {
  const titleId = useId();
  const fileId = useId();
  const descriptionId = useId();
  const { dialog, cancelButton } = useDocumentDialog();
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { schoolLabel } = useSchoolDisplayName(context?.schoolId);
  const permanentCount = files.filter((file) => file.source === "permanent").length;
  const cycleCount = files.length - permanentCount;
  const permanent = permanentCount === files.length;
  const mixed = permanentCount > 0 && cycleCount > 0;
  const single = files.length === 1;
  const title = single ? (permanent ? "¿Desvincular este documento?" : "¿Eliminar este documento?")
    : mixed ? `¿Eliminar y desvincular ${files.length} documentos?`
    : permanent ? `¿Desvincular estos ${files.length} documentos?` : `¿Eliminar estos ${files.length} documentos?`;

  async function confirm() {
    if (disabled || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await onConfirm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo completar la acción. Inténtalo nuevamente.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={`${fileId} ${descriptionId}`}
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting.current) onDismiss();
      }}
      onKeyDown={trapDocumentDialogFocus}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6"
    >
      <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
      <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <ul id={fileId} tabIndex={files.length > 4 ? 0 : undefined} aria-label="Documentos seleccionados" className="max-h-48 space-y-2 overflow-y-auto rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-600">
          {files.map((file, index) => <li key={file.id ?? index} className="break-words [overflow-wrap:anywhere]">
            <p className="font-semibold">{file.name}</p>
            {file.id && fileContexts?.[file.id] && <p className="text-xs text-slate-600">Indicador: {fileContexts[file.id]}</p>}
            <p className="text-xs text-slate-600">{file.source === "permanent" ? "Permanente · Se desvinculará del ciclo" : "Del ciclo · Irá a la papelera"}</p>
          </li>)}
        </ul>
        {context && (
          <dl className="space-y-2 text-sm">
            <div><dt className="font-medium text-slate-600">Colegio</dt><dd className="break-words">{schoolLabel}</dd></div>
            <div><dt className="font-medium text-slate-600">Ciclo</dt><dd>{context.cycleId}</dd></div>
            {context.indicatorLabel && <div><dt className="font-medium text-slate-600">Indicador</dt><dd className="break-words">{context.indicatorLabel}</dd></div>}
          </dl>
        )}
      </div>
      <p id={descriptionId} className="mt-4 text-sm text-slate-700">
        {cycleCount > 0 && <span className="block">{cycleCount === 1 ? "El PDF del ciclo irá a la papelera. Podrás recuperarlo" : `Los ${cycleCount} PDF del ciclo irán a la papelera. Podrás recuperarlos`} desde Documentos → Papelera mientras el ciclo permita cambios y no venza su plazo de recuperación.</span>}
        {permanentCount > 0 && <span className={cycleCount ? "mt-2 block" : "block"}>{permanentCount === 1 ? "El documento permanente se desvinculará de este ciclo. Seguirá disponible en Documentos permanentes y conservará sus otros usos." : `Los ${permanentCount} documentos permanentes se desvincularán de este ciclo. Seguirán disponibles en Documentos permanentes y conservarán sus otros usos.`}</span>}
      </p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button ref={cancelButton} type="button" disabled={saving} className="fni-toolbar-button disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700" onClick={onDismiss}>
          Cancelar
        </button>
        <button type="button" disabled={disabled || saving} onClick={() => void confirm()} className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">
          {saving ? "Aplicando cambios…" : mixed ? "Eliminar y desvincular" : permanent ? "Desvincular del ciclo" : single ? "Eliminar documento" : `Eliminar ${files.length} documentos`}
        </button>
      </div>
      <p role="status" className="sr-only">{saving ? "Procesando la solicitud. Espera un momento." : ""}</p>
    </dialog>
  );
}
