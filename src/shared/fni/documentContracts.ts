import type { UploadedPdf } from "./types";

export type DocumentResource = "evidence" | "permanent";
export type SelectedDocumentRef = { id: string; kind: DocumentResource };
export type RemovedDocumentSelection = {
  removedCount: number;
  unlinkedCount: number;
  indicators: Record<string, UploadedPdf[]>;
};

export type PermanentDocumentUse = {
  evidenceId: string;
  indicatorId: string;
  indicatorLabel: string;
  cycleId: string;
  cycleName: string;
  preserved: boolean;
};
export type PermanentDeletionPlan = {
  schoolId: string;
  token: string;
  removedUses: number;
  preservedUses: number;
  documents: { id: string; name: string; isCurrent: boolean; uses: PermanentDocumentUse[] }[];
};
export type PermanentDeletionResult = { deletedIds: string[]; removedUses: number; preservedUses: number };

export type TrashedDocument = {
  id: string;
  kind: DocumentResource;
  name: string;
  deletedAt: string;
  restoreUntil: string;
  deletedByName: string;
  cycleId: string | null;
  cycleName: string | null;
  indicatorId: string | null;
  indicatorName: string | null;
  isCurrent: boolean | null;
  canRestore: boolean;
  blockedReason: string | null;
};
export type DocumentTrash = { retentionDays: number; items: TrashedDocument[] };

export type CatalogDocumentUse = {
  evidenceId: string; schoolId: string; cycleId: string; cycleName: string; closed: boolean;
  indicatorId: string; indicatorLabel: string; areaId: string; areaLabel: string;
};
export type CatalogDocument = {
  key: string; kind: DocumentResource; file: UploadedPdf;
  schoolId: string; schoolCode: string; schoolName: string;
  categoryId: string | null; categoryLabel: string | null; categoryGroup: string | null;
  isCurrent: boolean | null; inLibrary: boolean; uses: CatalogDocumentUse[];
  canDelete: boolean; blockedReason: string | null; download: SelectedDocumentRef;
};
export type DocumentCatalog = {
  items: CatalogDocument[]; total: number; page: number; pageSize: number; pageCount: number;
  schoolCount: number; permanentCount: number;
};
export type CatalogDeletionPlan = {
  token: string; removedUses: number; preservedUses: number;
  documents: { id: string; kind: DocumentResource; name: string; schoolId: string; schoolLabel: string;
    isCurrent: boolean | null; uploadedAt: string; uses: CatalogDocumentUse[] }[];
};
export type CatalogDeletionResult = { deleted: SelectedDocumentRef[]; removedUses: number; preservedUses: number };
