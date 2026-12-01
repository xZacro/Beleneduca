import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "../api";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import { deletePermanentDocuments, previewPermanentDeletion } from "./documentClient";
import type { PermanentDeletionPlan, PermanentDeletionResult } from "./documentContracts";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";

function deletionErrorMessage(cause: unknown, fallback: string) {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return "Tu sesión terminó. Vuelve a ingresar para continuar.";
    if (cause.status < 500 && !cause.message.includes(cause.path)) return cause.message;
  }
  return fallback;
}

export default function PermanentDocumentDeleteDialog({ schoolId, documentIds, onDismiss, onDeleted }: {
  schoolId: string;
  documentIds: string[];
  onDismiss: (refresh?: boolean) => void;
  onDeleted: (result: PermanentDeletionResult) => void;
}) {
  const headingId = useId();
  const descriptionId = useId();
  const { dialog, cancelButton } = useDocumentDialog();
  const submitting = useRef(false);
  const needsRefresh = useRef(false);
  const [plan, setPlan] = useState<PermanentDeletionPlan | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { schoolLabel } = useSchoolDisplayName(schoolId);

  useEffect(() => {
    let active = true;
    void previewPermanentDeletion(schoolId, documentIds).then(
      (result) => { if (active) setPlan(result); },
      (cause: unknown) => { if (active) { needsRefresh.current = true; setError(deletionErrorMessage(cause, "No se pudieron consultar los usos de los documentos. Comprueba tu conexión y pulsa Actualizar confirmación.")); } }
    );
    return () => { active = false; };
  }, [schoolId, documentIds, attempt]);

  async function confirm() {
    if (!plan || submitting.current) return;
    submitting.current = true;
    needsRefresh.current = true;
    setSaving(true);
    setError("");
    try {
      onDeleted(await deletePermanentDocuments(schoolId, plan));
    } catch (cause) {
      setError(deletionErrorMessage(cause, "No se pudo confirmar la eliminación. Actualiza la confirmación para comprobar el estado de los documentos antes de volver a intentarlo."));
      setPlan(null);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={headingId} aria-describedby={descriptionId}
      onKeyDown={trapDocumentDialogFocus}
      onCancel={(event) => { event.preventDefault(); if (!submitting.current) onDismiss(needsRefresh.current); }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
      <h2 id={headingId} className="text-xl font-semibold">{documentIds.length === 1 ? "¿Eliminar este documento permanente?" : `¿Eliminar estos ${documentIds.length} documentos permanentes?`}</h2>
      <p className="mt-2 break-words text-sm text-slate-600">{schoolLabel}</p>
      {!plan && !error && <p role="status" className="mt-4 text-sm text-slate-600">Consultando dónde se utilizan los documentos…</p>}
      {plan && (
        <>
          <div tabIndex={0} role="region" aria-label="Documentos y sus usos" className="mt-4 max-h-64 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
            {plan.documents.map((item) => <div key={item.id} className="space-y-1.5">
              <p className="break-words font-semibold [overflow-wrap:anywhere]">{item.name}</p>
              <p className="text-xs text-slate-500">{item.isCurrent ? "Versión actual" : "Versión anterior"}</p>
              {item.uses.length ? <ul className="space-y-2 pl-3 text-sm">
                {item.uses.map((use) => <li key={use.evidenceId} className="break-words">
                  <p>{use.cycleName} · {use.indicatorLabel}</p>
                  <p className={use.preserved ? "text-xs text-emerald-800" : "text-xs text-rose-700"}>{use.preserved ? "Se conserva como evidencia de un ciclo cerrado" : "Se retirará de este ciclo abierto"}</p>
                </li>)}
              </ul> : <p className="text-sm text-slate-600">Sin usos en ciclos.</p>}
            </div>)}
          </div>
          <div className="mt-4 space-y-2 text-sm text-slate-700">
            {plan.removedUses > 0 && <p>{plan.removedUses === 1 ? "Se retirará el uso indicado en un ciclo abierto." : `Se retirarán los ${plan.removedUses} usos indicados en ciclos abiertos.`}</p>}
            {plan.preservedUses > 0 && <p className="rounded-lg bg-emerald-50 p-3 text-emerald-900">{plan.preservedUses === 1 ? "Se conservará la evidencia del ciclo cerrado para su consulta." : `Se conservarán las ${plan.preservedUses} evidencias de ciclos cerrados para su consulta.`}</p>}
          </div>
        </>
      )}
      <p id={descriptionId} className="mt-4 text-sm text-slate-700">{documentIds.length === 1 ? "El documento se retirará de la biblioteca y pasará a la papelera. Podrás recuperarlo" : "Los documentos se retirarán de la biblioteca y pasarán a la papelera. Podrás recuperarlos"} desde Documentos → Papelera hasta la fecha indicada allí. Al restaurar, los vínculos retirados de ciclos abiertos se agregan nuevamente desde cada indicador.</p>
      {error && <div className="mt-3 space-y-2"><p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>
        <button type="button" disabled={saving} className="fni-toolbar-button" onClick={() => { setPlan(null); setError(""); setAttempt((value) => value + 1); }}>Actualizar confirmación</button>
      </div>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button ref={cancelButton} type="button" disabled={saving} className="fni-toolbar-button disabled:opacity-50" onClick={() => onDismiss(needsRefresh.current)}>Cancelar</button>
        <button type="button" disabled={!plan || saving} className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700" onClick={() => void confirm()}>{saving ? "Eliminando…" : documentIds.length === 1 ? "Eliminar documento" : `Eliminar ${documentIds.length} documentos`}</button>
      </div>
      <p role="status" className="sr-only">{saving ? "Aplicando la eliminación y conservando las evidencias históricas." : ""}</p>
    </dialog>
  );
}
