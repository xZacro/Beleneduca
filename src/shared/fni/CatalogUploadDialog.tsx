import { useId, useRef, useState, type FormEvent } from "react";
import { apiGet } from "../api";
import { listCycles } from "../admin/client";
import type { CycleSummaryDto, SchoolSummaryDto } from "../admin/apiContracts";
import { formatSchoolDisplayName } from "../useSchoolDirectory";
import type { FniWorkspaceDto } from "./apiContracts";
import type { DocumentResource } from "./documentContracts";
import { AREAS_SCHEMA } from "./schema/evaluacionSchema";
import { getDocumentRequirement } from "./types";
import type { UploadIndicator } from "./UploadCycleDocumentDialog";
import { trapDocumentDialogFocus, useDocumentDialog } from "./useDocumentDialog";

export type CatalogUploadChoice = { schoolId: string; schoolLabel: string; cycleId: string; cycleLabel: string; kind: DocumentResource; indicators: UploadIndicator[] };
const fieldClass = "min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";

export default function CatalogUploadDialog({ schools, cycles, initialSchoolId, initialCycleId, onContinue, onDismiss }: {
  schools: SchoolSummaryDto[]; cycles: CycleSummaryDto[]; initialSchoolId: string; initialCycleId: string;
  onContinue: (choice: CatalogUploadChoice) => void; onDismiss: () => void;
}) {
  const schoolInput = useRef<HTMLSelectElement>(null);
  const { dialog, cancelButton } = useDocumentDialog(schoolInput);
  const titleId = useId(); const descriptionId = useId(); const schoolInputId = useId(); const kindInputId = useId(); const cycleInputId = useId();
  const [schoolId, setSchoolId] = useState(initialSchoolId);
  const [kind, setKind] = useState<DocumentResource>("evidence");
  const [cycleId, setCycleId] = useState(cycles.find((row) => row.id === initialCycleId && row.status === "OPEN" && !row.isClosed)?.id ?? cycles.find((row) => row.status === "OPEN" && !row.isClosed)?.id ?? "");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const pending = useRef(false);
  const selectedSchool = schools.find((row) => row.id === schoolId);
  const selectedCycle = cycles.find((row) => row.id === cycleId && row.status === "OPEN" && !row.isClosed);
  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSchool || (kind === "evidence" && !selectedCycle) || pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      let indicators: UploadIndicator[] = [];
      if (kind === "evidence") {
        const [workspace, freshCycles] = await Promise.all([apiGet<FniWorkspaceDto>(`/fni/workspace?${new URLSearchParams({ schoolId, cycleId })}`), listCycles()]);
        if (!freshCycles.some((row) => row.id === cycleId && row.status === "OPEN" && !row.isClosed)) throw new Error("El ciclo está cerrado. Elige otro ciclo o un documento permanente.");
        indicators = AREAS_SCHEMA.flatMap((area) => area.indicators.filter((row) => row.hasDocumentFields).map((row) => ({ id: row.id, label: row.name, areaId: area.id, areaLabel: area.name, notApplicable: getDocumentRequirement(workspace.responses[row.id]).notApplicable })));
      }
      onContinue({ schoolId, schoolLabel: formatSchoolDisplayName(selectedSchool), cycleId, cycleLabel: selectedCycle?.name ?? "", kind, indicators });
    } catch (cause) { setError(cause instanceof Error && cause.message.startsWith("El ciclo está cerrado") ? cause.message : "No se pudo preparar la carga. Revisa tu conexión y vuelve a intentarlo."); }
    finally { pending.current = false; setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); if (!pending.current) onDismiss(); }} className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <form onSubmit={(event) => void next(event)} className="space-y-4">
      <h2 id={titleId} className="text-xl font-semibold">Subir documento</h2><p id={descriptionId} className="text-sm text-slate-600">Elige dónde guardar los documentos. Después podrás seleccionar varios PDF para un indicador, o un documento permanente para su categoría.</p>
      <div className="space-y-1"><label htmlFor={schoolInputId} className="fni-field-label">Colegio</label><select ref={schoolInput} id={schoolInputId} required value={schoolId} disabled={busy} className={fieldClass} onChange={(event) => { setSchoolId(event.currentTarget.value); setError(""); }}><option value="">Selecciona un colegio</option>{schools.map((school) => <option key={school.id} value={school.id}>{formatSchoolDisplayName(school)}</option>)}</select></div>
      <div className="space-y-1"><label htmlFor={kindInputId} className="fni-field-label">Tipo de documento</label><select id={kindInputId} value={kind} disabled={busy} className={fieldClass} onChange={(event) => { setKind(event.currentTarget.value as DocumentResource); setError(""); }}><option value="evidence">Del ciclo</option><option value="permanent">Permanente</option></select><p className="text-xs text-slate-600">{kind === "permanent" ? "Disponible en la biblioteca para utilizarlo en distintos ciclos." : "Se agregará como evidencia a un indicador del ciclo elegido."}</p></div>
      {kind === "evidence" && <div className="space-y-1"><label htmlFor={cycleInputId} className="fni-field-label">Ciclo</label><select id={cycleInputId} required value={cycleId} disabled={busy} className={fieldClass} onChange={(event) => { setCycleId(event.currentTarget.value); setError(""); }}><option value="">Selecciona un ciclo abierto</option>{cycles.map((cycle) => <option key={cycle.id} value={cycle.id} disabled={cycle.status !== "OPEN" || cycle.isClosed}>{cycle.name}{cycle.status !== "OPEN" || cycle.isClosed ? " · Solo consulta" : ""}</option>)}</select></div>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2"><button ref={cancelButton} type="button" disabled={busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={onDismiss}>Cancelar</button><button type="submit" disabled={busy || !selectedSchool || (kind === "evidence" && !selectedCycle)} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50">{busy ? "Preparando…" : "Continuar"}</button></div>
    </form>
  </dialog>;
}
