import { useId, useState } from "react";
import { useCycleOptions } from "../useCycleOptions";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import {
  createUploadKey,
  deleteIndicatorDocument,
  deleteIndicatorDocuments,
  uploadIndicatorDocument,
} from "./documentClient";
import EvidenceFileList from "./EvidenceFileList";
import DocumentRequirementControl from "./DocumentRequirementControl";
import PermanentDocumentPicker from "./PermanentDocumentPicker";
import UploadCycleDocumentDialog from "./UploadCycleDocumentDialog";
import { AREAS_SCHEMA } from "./schema/evaluacionSchema";
import type { DocumentRequirement, SchoolCycleRef, UploadedPdf } from "./types";

type PendingPdf = { file: File; uploadKey: string; replaceId?: string; error?: string };

function IndicatorUploadDialog({ context, indicatorId, indicatorLabel, canEdit, onBusyChange, onUploaded, onDismiss }: {
  context: SchoolCycleRef;
  indicatorId: string;
  indicatorLabel: string;
  canEdit: boolean;
  onBusyChange: (busy: boolean) => void;
  onUploaded: (files: UploadedPdf[]) => void;
  onDismiss: () => void;
}) {
  const { schoolLabel } = useSchoolDisplayName(context.schoolId);
  const { cycles, loading } = useCycleOptions(context.cycleId);
  const cycle = cycles.find(row => row.id === context.cycleId);
  const area = AREAS_SCHEMA.find(row => row.indicators.some(indicator => indicator.id === indicatorId));
  if (!area) return null;
  return <UploadCycleDocumentDialog context={context} schoolLabel={schoolLabel} cycleLabel={cycle?.name ?? "Cargando ciclo…"}
    indicators={[{ id: indicatorId, label: indicatorLabel, areaId: area.id, areaLabel: area.name, notApplicable: false }]}
    initialIndicatorId={indicatorId} initialArea={area.id} disabled={!canEdit || (!loading && (!cycle || cycle.status !== "OPEN" || cycle.isClosed))}
    onBusyChange={onBusyChange} onUploaded={(_id, files) => onUploaded(files)} onDismiss={onDismiss} />;
}

export default function IndicatorEvidence({ refContext, indicatorId, indicatorLabel, files, canEdit, onChange, documentRequirement, onRequirementChange }: {
  refContext: SchoolCycleRef;
  indicatorId: string;
  indicatorLabel: string;
  files: UploadedPdf[];
  canEdit: boolean;
  onChange: (files: UploadedPdf[]) => void;
  documentRequirement: DocumentRequirement;
  onRequirementChange: (value: DocumentRequirement) => void;
}) {
  const headingId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState<PendingPdf[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar la evidencia.");
    } finally {
      setBusy(false);
    }
  }

  async function upload(pending: PendingPdf[]) {
    await run(async () => {
      const failures: PendingPdf[] = [];
      for (const item of pending) {
        try {
          const result = await uploadIndicatorDocument(
            refContext, indicatorId, item.file, item.uploadKey, item.replaceId
          );
          onChange(result.files);
        } catch (cause) {
          failures.push({ ...item, error: cause instanceof Error ? cause.message : "No se pudo subir el PDF." });
        }
      }
      const attempted = new Set(pending.map((item) => item.uploadKey));
      setFailed((previous) => [...previous.filter((item) => !attempted.has(item.uploadKey)), ...failures]);
    });
  }

  return (
    <section aria-labelledby={headingId} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={headingId} className="text-sm font-semibold text-slate-900">Evidencias</h4>
        <span className="text-xs text-slate-600">{documentRequirement.notApplicable ? "No aplica" : `${files.length} PDF`}</span>
      </div>
      <DocumentRequirementControl key={`${refContext.schoolId}:${refContext.cycleId}:${indicatorId}`} context={refContext} indicatorId={indicatorId} indicatorLabel={indicatorLabel} value={documentRequirement} hasFiles={files.length > 0} disabled={busy} onChange={canEdit ? onRequirementChange : undefined} />
      {!documentRequirement.notApplicable && <EvidenceFileList
        files={files}
        context={{ ...refContext, indicatorLabel }}
        disabled={busy}
        onRemoveMany={canEdit ? async (selected) => {
          onChange((await deleteIndicatorDocuments(refContext, selected)).indicators[indicatorId] ?? []);
        } : undefined}
        onRemove={canEdit ? async (file) => {
          if (file.id) onChange((await deleteIndicatorDocument(file.id)).files);
        } : undefined}
        onReplace={canEdit ? (file, replacement) => {
          if (file.id) void upload([{ file: replacement, replaceId: file.id, uploadKey: createUploadKey() }]);
        } : undefined}
      />}
      {canEdit && !documentRequirement.notApplicable && (
        <div className="space-y-3">
          <div className="space-y-1"><button type="button" disabled={busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => setUploadOpen(true)}>Agregar PDF</button><p className="text-xs text-slate-600">Puedes seleccionar varios archivos para este indicador.</p></div>
          <PermanentDocumentPicker key={`${refContext.schoolId}:${refContext.cycleId}:${indicatorId}`} context={refContext} indicatorId={indicatorId} indicatorLabel={indicatorLabel} files={files} disabled={busy} onLinked={onChange} onBusyChange={setBusy} />
        </div>
      )}
      {busy && <p role="status" className="text-sm text-slate-600">Guardando evidencias…</p>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {canEdit && !documentRequirement.notApplicable && failed.length > 0 && (
        <ul className="space-y-2" aria-label="Cargas pendientes">
          {failed.map((item) => (
            <li key={item.uploadKey} className="flex flex-wrap items-center gap-2 text-sm text-rose-700">
              <span className="min-w-0 flex-1 basis-40 break-all">{item.file.name} · {item.error}</span>
              <button type="button" className="fni-toolbar-button" disabled={busy} onClick={() => void upload([item])}>
                Reintentar
              </button>
              <button type="button" className="fni-toolbar-button" disabled={busy} onClick={() => {
                setFailed((previous) => previous.filter((candidate) => candidate.uploadKey !== item.uploadKey));
              }}>
                Descartar
              </button>
            </li>
          ))}
        </ul>
      )}
      {uploadOpen && <IndicatorUploadDialog context={refContext} indicatorId={indicatorId} indicatorLabel={indicatorLabel} canEdit={canEdit && !documentRequirement.notApplicable} onBusyChange={setBusy} onDismiss={() => setUploadOpen(false)} onUploaded={next => { onChange(next); setUploadOpen(false); }} />}
    </section>
  );
}
