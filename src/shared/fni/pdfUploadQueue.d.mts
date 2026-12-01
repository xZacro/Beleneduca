export type PdfUploadItem = { file: File; uploadKey: string; status: "pending" | "invalid" | "uploading" | "uploaded" | "failed"; error: string };
export const pdfUploadRules: { maxFiles: number; maxTotalBytes: number };
export function isPendingPdfUpload(item: PdfUploadItem): boolean;
export function addPdfUploads(current: PdfUploadItem[], files: File[], makeKey: () => string, validate: (file: File) => string): { items: PdfUploadItem[]; repeated: number; error: string };
export function runPdfUploadQueue<T>(items: PdfUploadItem[], upload: (item: PdfUploadItem) => Promise<T>, options: {
  onProgress: (items: PdfUploadItem[]) => void;
  onUploaded: (item: PdfUploadItem, result: T) => void;
  shouldStop: () => boolean;
  stopOnError: (cause: unknown) => boolean;
  formatError: (cause: unknown) => string;
}): Promise<PdfUploadItem[]>;
