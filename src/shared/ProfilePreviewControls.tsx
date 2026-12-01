import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from "react";

import { ROUTES } from "../app/routes/routeConfig";
import { apiGet, apiPost } from "./api";
import { getAuthenticatedUser, getRoleLabel, hasRole } from "./auth";
import { normalizeSchoolCode, normalizeSchoolName } from "./fni/schools";
import { trapDocumentDialogFocus, useDocumentDialog } from "./fni/useDocumentDialog";
import { getActiveProfilePreview, profilePreviewRules, storeProfilePreview, type PreviewRole, type ProfilePreview } from "./profilePreviewState";
import { leaveProfilePreview } from "./leaveProfilePreview";

type PreviewSchool = { id: string; code: string; name: string };

export function ProfilePreviewForm({ onCancel, roleRef, onBusyChange }: {
  onCancel?: () => void;
  roleRef?: RefObject<HTMLSelectElement | null>;
  onBusyChange?: (busy: boolean) => void;
}) {
  const current = getActiveProfilePreview();
  const [role, setRole] = useState<PreviewRole>(current?.role ?? "FUNDACION");
  const [schoolId, setSchoolId] = useState(current?.schoolId ?? "");
  const [schools, setSchools] = useState<PreviewSchool[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [demoEditingAvailable, setDemoEditingAvailable] = useState(false);
  const [allowChanges, setAllowChanges] = useState(current?.allowChanges === true);
  const id = useId();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoaded(false);
    setError("");
    apiGet<{ schools: PreviewSchool[]; demoEditingAvailable?: boolean }>(profilePreviewRules.controlPath)
      .then((data) => { if (!cancelled) { setSchools(data.schools); setDemoEditingAvailable(data.demoEditingAvailable === true); setLoaded(true); } })
      .catch((cause) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "No se pudieron cargar los perfiles."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  async function start(event: FormEvent) {
    event.preventDefault();
    const actor = getAuthenticatedUser();
    if (busy || loading || !loaded || !actor || !hasRole(actor, "PLATFORM_ADMIN")) return;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      const next = await apiPost<ProfilePreview>(profilePreviewRules.controlPath, { role, schoolId: role === "COLEGIO" ? schoolId : null, allowChanges: demoEditingAvailable && allowChanges });
      storeProfilePreview(next, actor.email);
      const home = next.role === "COLEGIO" ? `${ROUTES.school.dashboard}?schoolId=${encodeURIComponent(next.schoolId!)}`
        : next.role === "ADMIN" ? ROUTES.admin.root : ROUTES.foundation.dashboard;
      // Recargar separa las caches de datos entre vistas y entre colegios.
      window.location.assign(home);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo abrir la vista.");
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <form onSubmit={(event) => void start(event)} className="space-y-4">
      <div className="space-y-1">
        <label htmlFor={`${id}-role`} className="fni-field-label">Perfil que quieres revisar</label>
        <select ref={roleRef} id={`${id}-role`} value={role} disabled={busy} onChange={(event) => setRole(event.target.value as PreviewRole)} className="fni-toolbar-select min-h-11 w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
          {profilePreviewRules.roles.map((value) => <option key={value} value={value}>{value === "ADMIN" ? "Administrador" : getRoleLabel(value as PreviewRole)}</option>)}
        </select>
      </div>
      {role === "COLEGIO" && <div className="space-y-1">
        <label htmlFor={`${id}-school`} className="fni-field-label">Colegio</label>
        <select id={`${id}-school`} value={schoolId} required disabled={loading || busy} onChange={(event) => setSchoolId(event.target.value)} className="fni-toolbar-select min-h-11 w-full min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
          <option value="">Selecciona un colegio</option>
          {schools.map((school) => <option key={school.id} value={school.id}>{normalizeSchoolCode(school.code)} - {normalizeSchoolName(school.code, school.name)}</option>)}
        </select>
      </div>}
      {demoEditingAvailable && <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950">
        <label htmlFor={`${id}-edit`} className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input id={`${id}-edit`} type="checkbox" checked={allowChanges} disabled={busy} onChange={event => setAllowChanges(event.currentTarget.checked)} aria-describedby={`${id}-edit-help`} className="h-5 w-5 shrink-0 accent-slate-900" />Permitir cambios en esta demo</label>
        <p id={`${id}-edit-help`} className="mt-1 leading-6">Podrás modificar formularios y documentos con los permisos del perfil elegido. Los cambios se guardan en la demo y quedan registrados a tu nombre.</p>
      </div>}
      {loading && <p role="status" className="text-sm text-slate-600">Cargando perfiles…</p>}
      {error && <div className="space-y-2"><p role="alert" className="text-sm text-rose-700">{error}</p>{!schools.length && <button type="button" className="fni-toolbar-button" disabled={loading || busy} onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>}</div>}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && <button type="button" disabled={busy} className="fni-toolbar-button min-h-11 disabled:opacity-50" onClick={onCancel}>Cancelar</button>}
        <button type="submit" disabled={busy || loading || !loaded || role === "COLEGIO" && !schoolId} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700">{busy ? "Abriendo vista…" : "Abrir vista"}</button>
      </div>
    </form>
  );
}

function ProfilePreviewDialog({ onDismiss }: { onDismiss: () => void }) {
  const roleRef = useRef<HTMLSelectElement>(null);
  const { dialog } = useDocumentDialog(roleRef);
  const [busy, setBusy] = useState(false);
  return <dialog ref={dialog} aria-labelledby="profile-preview-heading" aria-describedby="profile-preview-description" onKeyDown={trapDocumentDialogFocus} onCancel={(event) => { event.preventDefault(); if (!busy) onDismiss(); }} className="m-auto max-h-[90dvh] w-[min(94vw,620px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-6">
    <h2 id="profile-preview-heading" className="text-xl font-semibold">Ver otro perfil</h2>
    <p id="profile-preview-description" className="mb-5 mt-2 text-sm text-slate-600">Elige el perfil y, para Colegio, el establecimiento que quieres revisar.</p>
    <ProfilePreviewForm onCancel={onDismiss} roleRef={roleRef} onBusyChange={setBusy} />
  </dialog>;
}

export default function ProfilePreviewControls({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const [exiting, setExiting] = useState(false);
  const actor = getAuthenticatedUser();
  const preview = getActiveProfilePreview();
  if (!hasRole(actor, "PLATFORM_ADMIN")) return null;

  async function exit() {
    setExiting(true);
    await leaveProfilePreview();
  }

  return <>
    {preview && <div className={`border-t ${preview.allowChanges ? "border-blue-200 bg-blue-50" : "border-amber-200 bg-amber-50"}`} aria-label="Vista de perfil activa">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-950">Vista de {preview.role === "ADMIN" ? "Administrador" : getRoleLabel(preview.role)}</p><span className={`rounded-full border bg-white px-2 py-0.5 text-xs font-medium ${preview.allowChanges ? "border-blue-200 text-blue-950" : "border-amber-200 text-amber-900"}`}>{preview.allowChanges ? "Demo · Edición habilitada" : "Solo lectura"}</span></div>
          {preview.schoolLabel && <p className="mt-1 break-words text-sm text-amber-950">{preview.schoolLabel}</p>}
          {preview.allowChanges && <p className="mt-1 text-sm text-blue-950">Formularios y documentos de prueba · Responsable: {actor?.name}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={exiting} onClick={onOpen} className="fni-toolbar-button min-h-11 disabled:opacity-50">Cambiar vista</button>
          <button type="button" disabled={exiting} onClick={() => void exit()} className="fni-toolbar-button-primary min-h-11 disabled:opacity-50">{exiting ? "Volviendo…" : "Volver a mi perfil"}</button>
        </div>
      </div>
    </div>}
    {open && <ProfilePreviewDialog onDismiss={onClose} />}
  </>;
}
