import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "../api";
import { linkPermanentDocument, listPermanentDocuments, permanentDocumentCategories } from "./documentClient";
import { PdfName } from "./PdfActions";
import type { PermanentDocument, SchoolCycleRef, UploadedPdf } from "./types";

const dateFormat = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short" });
const categoryLabel = (id: string) => permanentDocumentCategories.find((category) => category.id === id)?.name ?? "Otros documentos";
const searchable = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-CL");
function errorMessage(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return "Tu sesión terminó. Vuelve a ingresar para continuar.";
    if (cause.status < 500 && !cause.message.includes(cause.path)) return cause.message;
  }
  return "No se pudo consultar o adjuntar el documento. Revisa tu conexión y vuelve a intentarlo.";
}

export default function PermanentDocumentPicker({ context, indicatorId, indicatorLabel, files, disabled, onLinked, onBusyChange }: {
  context: SchoolCycleRef;
  indicatorId: string;
  indicatorLabel: string;
  files: UploadedPdf[];
  disabled: boolean;
  onLinked: (files: UploadedPdf[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const searchId = useId();
  const categoryId = useId();
  const selectId = useId();
  const helpId = useId();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [linking, setLinking] = useState(false);
  const [documents, setDocuments] = useState<PermanentDocument[] | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const active = useRef(true);
  const request = useRef(0);
  const submitting = useRef(false);
  const opener = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const selection = useRef<HTMLSelectElement>(null);
  const focusNext = useRef<"search" | "selection" | "opener" | null>(null);
  useEffect(() => { active.current = true; return () => { active.current = false; request.current += 1; }; }, []);
  useEffect(() => {
    if (!focusNext.current || (focusNext.current === "selection" && (disabled || linking))) return;
    const target = focusNext.current === "search" ? searchInput.current : focusNext.current === "opener" ? opener.current : selection.current ?? heading.current;
    if (target) { target.focus({ preventScroll: true }); focusNext.current = null; }
  });

  const available = (documents ?? []).filter((document) => !files.some((file) => file.permanentDocumentId === document.id));
  const query = searchable(search.trim());
  const matching = available.filter((document) => (!category || document.category === category) && searchable(`${document.name} ${categoryLabel(document.category)}`).includes(query));
  const selected = matching.find((document) => document.id === selectedId);
  const categories = permanentDocumentCategories.filter((entry) => entry.id === category || available.some((document) => document.category === entry.id));

  async function load() {
    const attempt = ++request.current;
    setLoading(true); setError(""); setNotice(""); setSelectedId("");
    try {
      const result = await listPermanentDocuments(context.schoolId);
      if (active.current && attempt === request.current) setDocuments(result.filter((document) => document.isCurrent));
    } catch (cause) {
      if (active.current && attempt === request.current) setError(errorMessage(cause));
    } finally {
      if (active.current && attempt === request.current) setLoading(false);
    }
  }

  function close() {
    if (submitting.current) return;
    request.current += 1;
    setOpen(false); setLoading(false); setSelectedId(""); setError(""); setNotice("");
    focusNext.current = "opener";
  }

  async function link() {
    if (!selected || loading || disabled || submitting.current) return;
    submitting.current = true; setLinking(true); onBusyChange(true); setError(""); setNotice("");
    try {
      const result = await linkPermanentDocument(context, indicatorId, selected.id);
      if (active.current) {
        onLinked(result.files); setSelectedId(""); setSearch(""); setCategory(""); setNotice(`${selected.name} se agregó a este indicador. Sigue disponible en Permanentes.`);
        focusNext.current = "selection";
      }
    } catch (cause) { if (active.current) setError(errorMessage(cause)); }
    finally { submitting.current = false; onBusyChange(false); if (active.current) setLinking(false); }
  }

  if (!open) return <div className="space-y-1"><button ref={opener} type="button" aria-describedby={helpId} disabled={disabled} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={() => {
    setOpen(true); setSearch(""); setCategory(""); focusNext.current = "search"; void load();
  }}>Adjuntar desde permanentes</button><p id={helpId} className="text-xs text-slate-600">Elige un PDF ya guardado de este colegio y agrégalo a este indicador sin volver a subirlo.</p></div>;

  return <section aria-label={`Permanentes para ${indicatorLabel}`} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3" onKeyDown={(event) => { if (event.key === "Escape" && !submitting.current) { event.preventDefault(); event.stopPropagation(); close(); } }}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h5 ref={heading} tabIndex={-1} className="text-sm font-semibold text-slate-900">Adjuntar desde documentos permanentes</h5>
      <div className="flex flex-wrap gap-3 text-sm">
        <button type="button" disabled={loading || linking || disabled} className="min-h-11 py-1 font-medium text-slate-700 underline underline-offset-4 disabled:opacity-50" onClick={() => void load()}>Actualizar lista</button>
        <button type="button" disabled={linking} className="min-h-11 py-1 font-medium text-slate-700 underline underline-offset-4 disabled:opacity-50" onClick={close}>Cerrar</button>
      </div>
    </div>
    <p className="text-sm text-slate-600">Selecciona un PDF de la biblioteca de este colegio y pulsa Adjuntar al indicador. El archivo seguirá en Permanentes y podrás usarlo en otros indicadores o ciclos.</p>
    <div className="flex flex-wrap gap-3">
      <div className="min-w-0 flex-1 basis-52 space-y-1">
        <label htmlFor={searchId} className="fni-field-label">Buscar documento</label>
        <input ref={searchInput} id={searchId} type="search" placeholder="Nombre o categoría" value={search} disabled={disabled || linking} onChange={(event) => { setSearch(event.currentTarget.value); setSelectedId(""); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700" />
      </div>
      <div className="min-w-0 flex-1 basis-52 space-y-1">
        <label htmlFor={categoryId} className="fni-field-label">Categoría</label>
        <select id={categoryId} value={category} disabled={disabled || linking || loading} onChange={(event) => { setCategory(event.currentTarget.value); setSelectedId(""); }} className="fni-toolbar-select w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
          <option value="">Todas las categorías</option>
          {categories.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </div>
    </div>
    {loading && <p role="status" className="text-sm text-slate-600">Consultando documentos permanentes…</p>}
    {!loading && documents && (available.length ? <>
      <p role="status" className="text-xs text-slate-500">{matching.length === 1 ? "1 PDF disponible" : `${matching.length} PDF disponibles`}</p>
      {matching.length ? <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-52 space-y-1">
          <label htmlFor={selectId} className="fni-field-label">Documento permanente</label>
          <select ref={selection} id={selectId} value={selected?.id ?? ""} disabled={disabled || linking} onChange={(event) => setSelectedId(event.currentTarget.value)} className="fni-toolbar-select w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
            <option value="">Selecciona un PDF</option>
            {matching.map((document) => <option key={document.id} value={document.id}>{document.name} · {categoryLabel(document.category)}</option>)}
          </select>
        </div>
        <button type="button" disabled={!selected || disabled || linking} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50" onClick={() => void link()}>{linking ? "Adjuntando…" : "Adjuntar al indicador"}</button>
      </div> : <p className="text-sm text-slate-600">No hay PDF que coincidan con esta búsqueda y categoría.</p>}
      {(search || category) && <button type="button" disabled={linking || disabled} className="min-h-11 py-1 text-sm font-medium text-slate-700 underline underline-offset-4 disabled:opacity-50" onClick={() => { setSearch(""); setCategory(""); setSelectedId(""); }}>Restablecer filtros</button>}
      {selected && <div className="space-y-1 rounded-lg bg-slate-50 p-3">
        <PdfName file={selected} />
        <p className="break-words pl-7 text-xs text-slate-600">{categoryLabel(selected.category)} · Versión actual · Subido el {dateFormat.format(new Date(selected.uploadedAt))}</p>
        <p className="text-xs text-slate-500">Abre el nombre para revisar el PDF antes de vincularlo.</p>
      </div>}
    </> : <p className="text-sm text-slate-600">{documents.length ? "Todos los PDF permanentes disponibles ya están vinculados a este indicador." : "No hay documentos permanentes disponibles en este colegio."}</p>)}
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
  </section>;
}
