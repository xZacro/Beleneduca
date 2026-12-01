import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../api";
import { createUploadKey, pdfUploadValidation, permanentDocumentCategories, uploadPermanentDocument } from "./documentClient";
import { PdfName } from "./PdfActions";
import type { PermanentDocument } from "./types";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";

const fieldClass = "min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
const groups = [...new Set(permanentDocumentCategories.map((category) => category.group))];

export default function UploadPermanentDocumentDialog({ schoolId, schoolLabel, initialCategory, previous, onSaved, onDismiss, onBusyChange }: {
  schoolId: string;
  schoolLabel: string;
  initialCategory: string;
  previous: PermanentDocument | null;
  onSaved: (document: PermanentDocument) => void;
  onDismiss: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [category, setCategory] = useState(previous?.category ?? initialCategory);
  const [file, setFile] = useState<File | null>(null);
  const [uploadKey, setUploadKey] = useState(createUploadKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const active = useRef(true);
  const firstInput = useRef<HTMLInputElement>(null);
  const categoryInput = useRef<HTMLSelectElement>(null);
  const { dialog, cancelButton } = useDocumentDialog(previous ? firstInput : categoryInput);
  const titleId = useId();
  const descriptionId = useId();
  const categoryId = useId();
  const fileId = useId();
  const fileHelpId = useId();
  const fileErrorId = useId();
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const validationError = pdfUploadValidation(file);
  const selectedCategory = permanentDocumentCategories.find((entry) => entry.id === category);
  const ready = Boolean(selectedCategory && file && !validationError && !busy);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !file || pending.current) return;
    pending.current = true; setBusy(true); setError(""); onBusyChange(true);
    try {
      const document = await uploadPermanentDocument(schoolId, category, file, uploadKey, previous?.id);
      if (active.current) onSaved(document);
    } catch (cause) {
      if (active.current) setError(cause instanceof ApiError && cause.status < 500 && !cause.message.includes(cause.path) ? cause.message : "No se pudo subir el PDF. Revisa tu conexión y vuelve a intentarlo con el mismo archivo.");
    } finally { pending.current = false; onBusyChange(false); if (active.current) setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); if (!pending.current) onDismiss(); }} className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <h2 id={titleId} className="text-xl font-semibold">{previous ? "Subir nueva versión" : "Subir documento permanente"}</h2>
      <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><p className="break-words font-medium">{schoolLabel}</p>{previous && <PdfName file={previous} />}</div>
      <p id={descriptionId} className="text-sm text-slate-600">{previous ? "La nueva versión quedará disponible en la biblioteca. Se conservarán las versiones anteriores y las evidencias que ya las utilizan." : "El PDF se guardará en la biblioteca de este colegio para usarlo en distintos ciclos. Conservará su nombre original."}</p>
      <div className="space-y-1"><label htmlFor={categoryId} className="fni-field-label">Categoría</label><select ref={categoryInput} id={categoryId} required value={category} disabled={busy || Boolean(previous)} className={fieldClass} onChange={(event) => { setCategory(event.currentTarget.value); setError(""); setUploadKey(createUploadKey()); }}><option value="">Selecciona una categoría</option>{groups.map((group) => <optgroup key={group} label={group}>{permanentDocumentCategories.filter((entry) => entry.group === group).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</optgroup>)}</select>{selectedCategory && <p className="break-words text-xs text-slate-600">{selectedCategory.name}</p>}</div>
      <div className="space-y-2"><label htmlFor={fileId} className="fni-field-label">Archivo PDF</label><input ref={firstInput} id={fileId} type="file" required accept=".pdf,application/pdf" aria-describedby={validationError ? `${fileHelpId} ${fileErrorId}` : fileHelpId} aria-invalid={Boolean(validationError) || undefined} disabled={busy} className="block min-h-11 w-full min-w-0 rounded text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700" onChange={(event) => { setFile(event.currentTarget.files?.[0] ?? null); setError(""); setUploadKey(createUploadKey()); }} /><p id={fileHelpId} className="text-xs text-slate-500">Un PDF de hasta 10 MB.</p>{file && <p className="break-words text-sm text-slate-700 [overflow-wrap:anywhere]">{file.name} · {(file.size / 1024).toLocaleString("es-CL", { maximumFractionDigits: 1 })} KB</p>}</div>
      {validationError && <p id={fileErrorId} role="alert" className="text-sm text-rose-700">{validationError}</p>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2"><button ref={cancelButton} type="button" disabled={busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => { if (!pending.current) onDismiss(); }}>Cancelar</button><button type="submit" disabled={!ready} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50">{busy ? "Subiendo…" : previous ? "Guardar nueva versión" : "Subir PDF"}</button></div>
      {busy && <p role="status" className="text-sm text-slate-600">Subiendo el documento. Espera un momento.</p>}
    </form>
  </dialog>;
}
