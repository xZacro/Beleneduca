import { useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "../../app/routes/routeConfig";
import type { SchoolSummaryDto } from "../admin/apiContracts";
import { formatSchoolDisplayName } from "../useSchoolDirectory";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";

const trashHref = (schoolId: string) => `${ROUTES.foundation.schoolDocuments.replace(":schoolId", encodeURIComponent(schoolId))}?vista=papelera`;

function TrashIcon() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" /></svg>;
}

function ChooseTrashSchool({ schools, onDismiss }: { schools: SchoolSummaryDto[]; onDismiss: () => void }) {
  const [schoolId, setSchoolId] = useState("");
  const input = useRef<HTMLSelectElement>(null);
  const { dialog, cancelButton } = useDocumentDialog(input);
  const id = useId();
  const navigate = useNavigate();
  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-help`} onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); onDismiss(); }} className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (schools.some(school => school.id === schoolId)) navigate(trashHref(schoolId)); }}>
      <h2 id={`${id}-title`} className="text-xl font-semibold">Papelera de documentos</h2>
      <p id={`${id}-help`} className="text-sm text-slate-600">Los documentos eliminados se organizan por colegio. Elige cuál quieres revisar.</p>
      <div className="space-y-1"><label htmlFor={`${id}-school`} className="fni-field-label">Colegio</label><select ref={input} id={`${id}-school`} required value={schoolId} onChange={event => setSchoolId(event.currentTarget.value)} className="fni-toolbar-select min-h-11 w-full min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"><option value="">Selecciona un colegio</option>{schools.map(school => <option key={school.id} value={school.id}>{formatSchoolDisplayName(school)}</option>)}</select></div>
      <div className="flex flex-wrap justify-end gap-2"><button ref={cancelButton} type="button" className="fni-toolbar-button min-h-11" onClick={onDismiss}>Cancelar</button><button type="submit" disabled={!schoolId} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50">Abrir papelera</button></div>
    </form>
  </dialog>;
}

export default function DocumentTrashAccess({ schools, schoolId, disabled }: { schools: SchoolSummaryDto[]; schoolId: string; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const school = schools.find(row => row.id === schoolId);
  const className = "fni-toolbar-button inline-flex min-h-11 items-center justify-center gap-2 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
  return <>
    {school && !disabled ? <Link to={trashHref(school.id)} className={className} title={`Ver documentos eliminados de ${formatSchoolDisplayName(school)}`}><TrashIcon />Papelera</Link> : <button type="button" className={className} disabled={disabled || !schools.length} onClick={() => setOpen(true)}><TrashIcon />Papelera</button>}
    {open && <ChooseTrashSchool schools={schools} onDismiss={() => setOpen(false)} />}
  </>;
}
