import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "../api";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import { loadDocumentRequirement, saveDocumentRequirement } from "./documentClient";
import rules from "./schema/documentRequirementRules.json";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";
import type { DocumentRequirement, SchoolCycleRef } from "./types";

function errorMessage(cause: unknown) {
  if (cause instanceof ApiError && cause.status < 500 && !cause.message.includes(cause.path)) return cause.message;
  return "No se pudo guardar el estado documental. Revisa tu conexión y vuelve a intentarlo.";
}

type Props = {
  context: SchoolCycleRef;
  indicatorId: string;
  indicatorLabel: string;
  value: DocumentRequirement;
  hasFiles: boolean;
  onChange?: (value: DocumentRequirement) => void;
  disabled?: boolean;
};

export default function DocumentRequirementControl(props: Props) {
  const { context, indicatorId, indicatorLabel, value, hasFiles, onChange, disabled } = props;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);

  async function changeToRequired(refresh = false) {
    if (pending.current || disabled || !onChange) return;
    pending.current = true;
    setBusy(true); setError(""); setNotice("");
    try {
      const next = refresh ? await loadDocumentRequirement(context, indicatorId) : (await saveDocumentRequirement(context, indicatorId, value, false, "")).documentRequirement;
      if (active.current) { onChange(next); setNotice(refresh ? "Estado documental actualizado." : "Se volvió a solicitar PDF para este indicador."); root.current?.focus({ preventScroll: true }); }
    } catch (cause) { if (active.current) setError(errorMessage(cause)); }
    finally { pending.current = false; if (active.current) setBusy(false); }
  }

  return <div ref={root} tabIndex={-1} data-evidence-focus-fallback className="space-y-2">
    {value.notApplicable ? <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
      <p className="font-semibold">Documento: No aplica</p>
      <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{value.reason}</p>
      {value.updatedByName && <p className="text-xs text-sky-800">Registrado por {value.updatedByName}{value.updatedAt ? ` · ${new Date(value.updatedAt).toLocaleString("es-CL")}` : ""}</p>}
      {onChange && <div className="flex flex-wrap gap-3">
        <button type="button" disabled={disabled || busy} className="py-1 font-semibold underline underline-offset-4 disabled:opacity-50" onClick={() => { setError(""); setNotice(""); setEditing(true); }}>Editar motivo</button>
        <button type="button" disabled={disabled || busy} className="py-1 font-semibold underline underline-offset-4 disabled:opacity-50" onClick={() => void changeToRequired()}>Volver a solicitar PDF</button>
      </div>}
    </div> : onChange && <div className="text-sm">
      <button type="button" aria-label={`Marcar No aplica para ${indicatorLabel}`} disabled={disabled || busy || hasFiles} className="py-1 font-medium text-slate-700 underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50" onClick={() => { setError(""); setNotice(""); setEditing(true); }}>Marcar No aplica</button>
      {hasFiles && <p className="text-xs text-slate-500">Para marcar No aplica, retira primero los PDF de este indicador.</p>}
    </div>}
    {busy && <p role="status" className="text-sm text-slate-600">Actualizando estado documental…</p>}
    {error && <div className="space-y-2"><p role="alert" className="text-sm text-rose-700">{error}</p><button type="button" className="fni-toolbar-button" disabled={busy || disabled} onClick={() => void changeToRequired(true)}>Actualizar estado</button></div>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {editing && onChange && <RequirementDialog {...props} onSaved={(next, refreshed) => {
      if (!active.current) return;
      onChange(next); setEditing(false); setNotice(refreshed ? "Estado documental actualizado. Revisa el motivo antes de editarlo." : "Documento marcado No aplica. El motivo quedó guardado.");
    }} onDismiss={() => setEditing(false)} />}
  </div>;
}

function RequirementDialog({ context, indicatorId, indicatorLabel, value, onSaved, onDismiss }: Props & { onSaved: (value: DocumentRequirement, refreshed?: boolean) => void; onDismiss: () => void }) {
  const headingId = useId();
  const reasonId = useId();
  const descriptionId = useId();
  const { dialog, cancelButton } = useDocumentDialog();
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = useRef(false);
  const active = useRef(true);
  const [reason, setReason] = useState(value.reason);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { schoolLabel } = useSchoolDisplayName(context.schoolId);
  useEffect(() => { active.current = true; input.current?.focus(); return () => { active.current = false; }; }, []);

  async function save(refresh = false) {
    if (pending.current || (!refresh && !reason.trim())) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const next = refresh ? await loadDocumentRequirement(context, indicatorId) : (await saveDocumentRequirement(context, indicatorId, value, true, reason)).documentRequirement;
      if (active.current) onSaved(next, refresh);
    } catch (cause) { if (active.current) setError(errorMessage(cause)); }
    finally { pending.current = false; if (active.current) setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby={headingId} aria-describedby={descriptionId} onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); if (!pending.current) onDismiss(); }} className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="space-y-4">
      <h2 id={headingId} className="text-xl font-semibold">{value.notApplicable ? "Editar motivo de No aplica" : "Marcar documento No aplica"}</h2>
      <div className="space-y-1 text-sm text-slate-600"><p>{schoolLabel} · Ciclo {context.cycleId}</p><p className="font-medium text-slate-800">{indicatorLabel}</p></div>
      <p id={descriptionId} className="text-sm text-slate-700">No se exigirá un PDF para este indicador. Las respuestas del cuestionario y la revisión de Fundación se mantienen.</p>
      <div className="space-y-1"><label htmlFor={reasonId} className="block text-sm font-semibold">Motivo (obligatorio)</label><textarea ref={input} id={reasonId} required maxLength={rules.maxReasonLength} disabled={busy} value={reason} onChange={(event) => setReason(event.currentTarget.value)} rows={4} className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700" placeholder="Explica por qué no corresponde presentar este documento." /><p className="text-xs text-slate-500">Hasta {rules.maxReasonLength} caracteres. El motivo será visible para la revisión.</p></div>
      {error && <div className="space-y-2"><p role="alert" className="text-sm text-rose-700">{error}</p><button type="button" className="fni-toolbar-button" disabled={busy} onClick={() => void save(true)}>Actualizar estado</button></div>}
      <div className="flex flex-wrap justify-end gap-2"><button ref={cancelButton} type="button" className="fni-toolbar-button" disabled={busy} onClick={onDismiss}>Cancelar</button><button type="submit" className="fni-toolbar-button-primary disabled:opacity-50" disabled={busy || !reason.trim()}>{busy ? "Guardando…" : value.notApplicable ? "Guardar motivo" : "Guardar No aplica"}</button></div>
      {busy && <p role="status" className="sr-only">Guardando estado documental.</p>}
    </form>
  </dialog>;
}
