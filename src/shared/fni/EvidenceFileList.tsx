import { useRef, useState } from "react";
import { getUploadedPdfHref } from "./documentClient";
import DocumentActionsMenu from "./DocumentActionsMenu";
import DocumentSelectionToolbar from "./DocumentSelectionToolbar";
import PdfActions, { PdfName } from "./PdfActions";
import RemoveEvidenceDialog, { type EvidenceContext } from "./RemoveEvidenceDialog";
import type { UploadedPdf } from "./types";
import { useDocumentSelection, type DocumentSelection } from "./useDocumentSelection";

type EvidenceFileRowProps = {
  file: UploadedPdf;
  disabled?: boolean;
  onRemove?: (file: UploadedPdf) => void;
  onReplace?: (file: UploadedPdf, replacement: File) => void;
  selection?: DocumentSelection;
};

function EvidenceFileRow({ file, disabled, onRemove, onReplace, selection }: EvidenceFileRowProps) {
  const input = useRef<HTMLInputElement>(null);
  const href = getUploadedPdfHref(file);
  const canReplace = onReplace && file.id && file.source !== "permanent";
  const actions = [
    ...(canReplace ? [{ label: "Reemplazar", onSelect: () => input.current?.click() }] : []),
    ...(onRemove && file.id ? [{
      label: file.source === "permanent" ? "Desvincular del ciclo" : "Eliminar",
      destructive: true,
      onSelect: () => onRemove(file),
    }] : []),
  ];

  return (
    <li className="flex scroll-mt-56 flex-wrap items-center justify-between gap-2 py-3">
      {selection && selection.availableFiles.length > 1 && <input type="checkbox" aria-label={`Seleccionar ${file.name}`} checked={Boolean(file.id && selection.selectedIds.has(file.id))} disabled={disabled || selection.busy || !selection.availableFiles.some((row) => row.id === file.id)} onChange={() => { if (file.id) selection.toggle(file.id); }} className="h-4 w-4 shrink-0 scroll-mt-60 rounded accent-slate-800" />}
      <div className="min-w-0 flex-1 basis-40">
        <PdfName file={file} />
        <p className="mt-0.5 pl-7 text-xs text-slate-500">
          {file.source === "permanent" ? "Permanente · " : "Del ciclo · "}
          {(file.size / 1024).toLocaleString("es-CL", { maximumFractionDigits: 1 })} KB
          {!href && " · Archivo no disponible"}
        </p>
      </div>
      <div className="ml-auto flex min-w-0 max-w-full items-center gap-1">
        <div className="grid min-w-0 grid-cols-1 gap-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
          <PdfActions file={file} />
        </div>
        <DocumentActionsMenu fileName={file.name} actions={actions} disabled={disabled} />
        {canReplace && (
          <input
            ref={input}
            type="file"
            hidden
            accept=".pdf,application/pdf"
            disabled={disabled}
            aria-label={`Reemplazar ${file.name}`}
            onChange={(event) => {
              const replacement = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (replacement) onReplace(file, replacement);
            }}
          />
        )}
      </div>
    </li>
  );
}

export default function EvidenceFileList({ files, context, disabled, onRemove, onRemoveMany, onReplace, selection: sharedSelection }: {
  files: UploadedPdf[];
  context?: EvidenceContext;
  disabled?: boolean;
  onRemove?: (file: UploadedPdf) => Promise<void>;
  onRemoveMany?: (files: UploadedPdf[]) => Promise<void>;
  onReplace?: (file: UploadedPdf, replacement: File) => void;
  selection?: DocumentSelection;
}) {
  const [selectedFile, setSelectedFile] = useState<UploadedPdf | null>(null);
  const [notice, setNotice] = useState("");
  const localSelection = useDocumentSelection(files);
  const selection = sharedSelection ?? localSelection;

  return (
    <div>
      {!files.length && <p className="text-sm text-slate-500">Sin PDF adjuntos.</p>}
      {!sharedSelection && <DocumentSelectionToolbar selection={selection} context={context} disabled={disabled} onRemove={onRemoveMany} />}
      <ul className="divide-y divide-slate-200">
        {files.map((file, index) => (
          <EvidenceFileRow key={file.id ?? index} file={file} selection={selection} disabled={disabled || selection.busy} onReplace={onReplace} onRemove={onRemove ? (selected) => {
            setNotice("");
            setSelectedFile(selected);
          } : undefined} />
        ))}
      </ul>
      <p role="status" className="mt-2 text-sm text-emerald-800">{notice}</p>
      {selectedFile && onRemove && (
        <RemoveEvidenceDialog
          files={[selectedFile]}
          context={context}
          disabled={disabled}
          onDismiss={() => setSelectedFile(null)}
          onConfirm={async () => {
            await onRemove(selectedFile);
            setNotice(selectedFile.source === "permanent" ? "Documento desvinculado. Sigue disponible en Documentos permanentes." : "Documento enviado a la papelera. Puedes recuperarlo desde Documentos → Papelera.");
            setSelectedFile(null);
          }}
        />
      )}
    </div>
  );
}
