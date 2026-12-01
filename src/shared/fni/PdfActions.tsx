import { getUploadedPdfDownloadHref, getUploadedPdfHref } from "./documentClient";
import type { UploadedPdf } from "./types";

const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";

function PdfIcon() {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 28" fill="none" className="h-6 w-5 shrink-0 text-rose-700">
    <path d="M6 1.75h8.5L21 8.25V25a1.25 1.25 0 0 1-1.25 1.25H6A1.25 1.25 0 0 1 4.75 25V3A1.25 1.25 0 0 1 6 1.75Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M14.5 2v5.25a1 1 0 0 0 1 1h5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <rect x="1" y="13" width="22" height="10" rx="2" fill="currentColor" />
    <text x="12" y="20.35" textAnchor="middle" fill="white" fontFamily="Arial, sans-serif" fontSize="7" fontWeight="700">PDF</text>
  </svg>;
}

export function PdfName({ file, prominent = false }: { file: UploadedPdf; prominent?: boolean }) {
  const href = getUploadedPdfHref(file);
  const content = <><PdfIcon /><span className="min-w-0 break-words [overflow-wrap:anywhere]">{file.name}</span></>;
  return (
    <p className={`break-words text-slate-800 [overflow-wrap:anywhere] ${prominent ? "text-base font-semibold" : "text-sm font-medium"}`}>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={`inline-flex min-w-0 max-w-full items-start gap-2 rounded-sm underline-offset-4 hover:text-slate-950 hover:underline ${focusClass}`} aria-label={`Ver PDF ${file.name} (se abre en otra pestaña)`} title="Abrir PDF en otra pestaña">
          {content}
        </a>
      ) : <span className="inline-flex min-w-0 max-w-full items-start gap-2">{content}</span>}
    </p>
  );
}

export default function PdfActions({ file }: { file: UploadedPdf }) {
  const viewHref = getUploadedPdfHref(file);
  const downloadHref = getUploadedPdfDownloadHref(file);
  if (!viewHref || !downloadHref) return null;
  const actionClass = `inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950 ${focusClass}`;

  return (
    <>
      <a href={viewHref} target="_blank" rel="noopener noreferrer" className={actionClass} aria-label={`Ver PDF ${file.name} (se abre en otra pestaña)`} title="Ver PDF en otra pestaña">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        Ver PDF
      </a>
      <a href={downloadHref} download={file.name} className={actionClass} aria-label={`Descargar ${file.name}`}>
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 shrink-0">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" />
        </svg>
        Descargar
      </a>
    </>
  );
}
