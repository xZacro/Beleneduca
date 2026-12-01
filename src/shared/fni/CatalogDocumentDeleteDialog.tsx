import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "../api";
import { deleteCatalogDocuments, previewCatalogDeletion } from "./documentClient";
import type { CatalogDeletionPlan, CatalogDeletionResult, SelectedDocumentRef } from "./documentContracts";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";

function message(cause: unknown, fallback: string) {
  if (cause instanceof ApiError && cause.status === 401) return "Tu sesión terminó. Vuelve a ingresar para continuar.";
  return cause instanceof ApiError && cause.status < 500 && !cause.message.includes(cause.path) ? cause.message : fallback;
}

export default function CatalogDocumentDeleteDialog({ documents, onDismiss, onDeleted }: {
  documents: SelectedDocumentRef[];
  onDismiss: (refresh?: boolean) => void;
  onDeleted: (result: CatalogDeletionResult) => void;
}) {
  const { dialog, cancelButton } = useDocumentDialog();
  const titleId = useId();
  const descriptionId = useId();
  const pending = useRef(false);
  const needsRefresh = useRef(false);
  const [plan, setPlan] = useState<CatalogDeletionPlan | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void previewCatalogDeletion(documents).then(
      (result) => { if (active) setPlan(result); },
      (cause: unknown) => { if (active) { needsRefresh.current = true; setError(message(cause, "No se pudieron consultar los usos. Comprueba tu conexión y actualiza la confirmación.")); } }
    );
    return () => { active = false; };
  }, [documents, attempt]);

  async function confirm() {
    if (!plan || pending.current) return;
    pending.current = true; needsRefresh.current = true; setBusy(true); setError("");
    try { onDeleted(await deleteCatalogDocuments(documents, plan.token)); }
    catch (cause) {
      setPlan(null);
      setError(message(cause, "No se pudo comprobar el resultado de la eliminación. Cierra esta ventana y actualiza la lista antes de volver a intentarlo."));
    } finally { pending.current = false; setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); if (!pending.current) onDismiss(needsRefresh.current); }} className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <h2 id={titleId} className="text-xl font-semibold">{documents.length === 1 ? "¿Eliminar este documento?" : `¿Eliminar estos ${documents.length} documentos?`}</h2>
    {!plan && !error && <p role="status" className="mt-4 text-sm text-slate-600">Consultando los documentos y sus usos…</p>}
    {plan && <>
      <div tabIndex={0} role="region" aria-label="Documentos y sus usos" className="mt-4 max-h-72 space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
        {plan.documents.map((document) => <div key={`${document.kind}:${document.id}`} className="space-y-1 break-words [overflow-wrap:anywhere]">
          <p className="font-semibold">{document.name}</p><p className="text-sm text-slate-700">{document.schoolLabel}</p>
          <p className="text-xs text-slate-500">{document.kind === "permanent" ? `Permanente · Versión ${document.isCurrent ? "actual" : "anterior"}` : "Documento del ciclo"}</p>
          {document.uses.length ? <ul className="space-y-2 pt-1 text-sm">{document.uses.map((use) => <li key={use.evidenceId}><p>{use.cycleName} · {use.indicatorLabel}</p>{document.kind === "permanent" && <p className={`text-xs ${use.closed ? "text-emerald-800" : "text-rose-700"}`}>{use.closed ? "Se conserva como evidencia de un ciclo cerrado" : "Se retirará de este ciclo abierto"}</p>}</li>)}</ul> : <p className="text-sm text-slate-600">Sin usos en ciclos.</p>}
        </div>)}
      </div>
      {plan.preservedUses > 0 && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{plan.preservedUses === 1 ? "Se conservará la evidencia del ciclo cerrado para su consulta." : `Se conservarán las ${plan.preservedUses} evidencias de ciclos cerrados para su consulta.`}</p>}
    </>}
    <p id={descriptionId} className="mt-4 text-sm text-slate-700">{documents.length === 1 ? "El PDF pasará a la papelera de su colegio y podrás recuperarlo" : "Los PDF pasarán a la papelera de cada colegio y podrás recuperarlos"} hasta la fecha indicada allí. Los permanentes se retirarán de la biblioteca y de sus usos en ciclos abiertos.</p>
    {error && <div className="mt-4 space-y-2"><p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p><button type="button" disabled={busy} className="fni-toolbar-button" onClick={() => { setPlan(null); setError(""); setAttempt((value) => value + 1); }}>Actualizar confirmación</button></div>}
    <div className="mt-5 flex flex-wrap justify-end gap-2"><button ref={cancelButton} type="button" disabled={busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => onDismiss(needsRefresh.current)}>Cancelar</button><button type="button" disabled={!plan || busy} className="min-h-11 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700" onClick={() => void confirm()}>{busy ? "Eliminando…" : documents.length === 1 ? "Eliminar documento" : `Eliminar ${documents.length} documentos`}</button></div>
    {busy && <p role="status" className="mt-3 text-sm text-slate-600">Enviando los documentos a la papelera…</p>}
  </dialog>;
}
