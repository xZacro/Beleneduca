import { useId, type ReactNode } from "react";
import { trapDocumentDialogFocus, useDocumentDialog } from "../fni/useDocumentDialog";

export default function ConfirmActionDialog({ title, description, children, confirmLabel, destructive = true, busy = false, error, onConfirm, onCancel }: {
  title: string;
  description: string;
  children?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { dialog, cancelButton } = useDocumentDialog();
  const id = useId();
  return (
    <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={busy} onKeyDown={trapDocumentDialogFocus}
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/40 sm:p-6">
      <h2 id={`${id}-title`} className="text-xl font-semibold">{title}</h2>
      <p id={`${id}-description`} className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
      {children && <div className="mt-4">{children}</div>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button ref={cancelButton} type="button" onClick={onCancel} disabled={busy} className="fni-toolbar-button">Cancelar</button>
        <button type="button" onClick={onConfirm} disabled={busy} className={`fni-toolbar-button-primary ${destructive ? "bg-rose-700 hover:bg-rose-800" : ""}`}>{busy ? "Procesando…" : confirmLabel}</button>
      </div>
    </dialog>
  );
}
