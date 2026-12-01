import { deleteIndicatorDocument, deleteIndicatorDocuments } from "./documentClient";
import EvidenceFileList from "./EvidenceFileList";
import DocumentRequirementControl from "./DocumentRequirementControl";
import type { EvidenceContext } from "./RemoveEvidenceDialog";
import type { DocumentRequirement, UploadedPdf } from "./types";
import type { DocumentSelection } from "./useDocumentSelection";

export default function CycleEvidenceList({ files, context, onChange, selection, indicatorId, documentRequirement, onRequirementChange }: {
  files: UploadedPdf[];
  context: EvidenceContext;
  onChange?: (files: UploadedPdf[]) => void;
  selection?: DocumentSelection;
  indicatorId: string;
  documentRequirement: DocumentRequirement;
  onRequirementChange?: (value: DocumentRequirement) => void;
}) {
  return (
    <div className="min-w-44">
      {(documentRequirement.notApplicable || !files.length) && <DocumentRequirementControl key={`${context.schoolId}:${context.cycleId}:${indicatorId}`} context={context} indicatorId={indicatorId} indicatorLabel={context.indicatorLabel ?? indicatorId} value={documentRequirement} hasFiles={files.length > 0} onChange={onRequirementChange} />}
      {!documentRequirement.notApplicable && <EvidenceFileList files={files} context={context} selection={selection} onRemoveMany={onChange ? async (selected) => {
        const result = await deleteIndicatorDocuments(context, selected);
        const indicatorId = Object.keys(result.indicators)[0];
        if (indicatorId) onChange(result.indicators[indicatorId]);
      } : undefined} onRemove={onChange ? async (file) => {
        if (file.id) onChange((await deleteIndicatorDocument(file.id)).files);
      } : undefined} />}
    </div>
  );
}
