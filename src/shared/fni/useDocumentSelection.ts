import { useState } from "react";
import type { UploadedPdf } from "./types";

export function useDocumentSelection(files: UploadedPdf[]) {
  const availableFiles = files.filter((file) => file.id && /^\/api\/fni\/(?:documents|permanent-documents)\//.test(file.downloadUrl ?? ""));
  const scope = availableFiles.map((file) => file.id).sort().join("|");
  const [state, setState] = useState({ scope, ids: new Set<string>() });
  const [busy, setBusy] = useState(false);
  if (state.scope !== scope) setState({ scope, ids: new Set() });
  const selectedIds = state.scope === scope ? state.ids : new Set<string>();
  const selectedFiles = availableFiles.filter((file) => selectedIds.has(file.id!));

  return {
    scope, availableFiles, selectedFiles, selectedIds, busy, setBusy,
    allSelected: availableFiles.length > 0 && selectedFiles.length === availableFiles.length,
    partiallySelected: selectedFiles.length > 0 && selectedFiles.length < availableFiles.length,
    toggle(id: string) {
      if (busy || !availableFiles.some((file) => file.id === id)) return;
      setState((previous) => {
        const ids = new Set(previous.scope === scope ? previous.ids : []);
        if (ids.has(id)) ids.delete(id);
        else ids.add(id);
        return { scope, ids };
      });
    },
    toggleAll() {
      if (busy) return;
      setState({ scope, ids: selectedFiles.length === availableFiles.length ? new Set() : new Set(availableFiles.map((file) => file.id!)) });
    },
    clear() { setState({ scope, ids: new Set() }); },
  };
}

export type DocumentSelection = ReturnType<typeof useDocumentSelection>;
