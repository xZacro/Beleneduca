import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AdminUserDto, AdminUserStatus, SchoolSummaryDto } from "../../shared/admin/apiContracts";
import { createUser, resetUserPassword, updateUser } from "../../shared/admin/client";
import { getRoleLabel, type Role } from "../../shared/auth";
import { normalizeSchoolCode, normalizeSchoolName } from "../../shared/fni/schools";
import { trapDocumentDialogFocus, useDocumentDialog } from "../../shared/fni/useDocumentDialog";
import PasswordField from "../../shared/security/PasswordField";
import { getNewPasswordError, PASSWORD_HELP } from "../../shared/security/passwordPolicy.mjs";
import ConfirmActionDialog from "../../shared/ui/ConfirmActionDialog";

const roles: Role[] = ["PLATFORM_ADMIN", "ADMIN", "FUNDACION", "COLEGIO"];
const fieldClass = "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 disabled:bg-slate-50 disabled:text-slate-600";
type UserForm = { name: string; email: string; roles: Role[]; schoolId: string; status: AdminUserStatus; password: string };
type FieldErrors = Partial<Record<keyof UserForm, string>>;

function actionError(cause: unknown, fallback: string) {
  const message = cause instanceof Error ? cause.message : fallback;
  return message.includes("FNI_API_STORAGE")
    ? "Esta copia de demostración permite revisar el formulario, pero no guarda cambios en cuentas de usuarios."
    : message;
}

function UserDialog({ title, description, children, busy, dirty, onDismiss }: {
  title: string; description: string; children: (requestClose: () => void, closing: boolean) => ReactNode;
  busy: boolean; dirty: boolean; onDismiss: () => void;
}) {
  const firstField = useRef<HTMLDivElement>(null);
  const { dialog } = useDocumentDialog(firstField);
  const titleId = useId();
  const descriptionId = useId();
  const [discard, setDiscard] = useState(false);
  function requestClose() {
    if (busy) return;
    if (dirty) setDiscard(true);
    else onDismiss();
  }
  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} aria-busy={busy}
    onKeyDown={event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (discard) setDiscard(false);
        else requestClose();
      } else trapDocumentDialogFocus(event);
    }} onCancel={event => { event.preventDefault(); if (discard) setDiscard(false); else requestClose(); }}
    className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40">
    <div ref={firstField} tabIndex={-1} className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white p-5 focus:outline-none sm:p-6">
      <div className="min-w-0"><h2 id={titleId} className="text-xl font-semibold">{title}</h2><p id={descriptionId} className="mt-1 text-sm text-slate-600">{description}</p></div>
      <button type="button" aria-label="Cerrar ventana" disabled={busy} onClick={requestClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-50"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5"><path strokeLinecap="round" d="m6 6 12 12M18 6 6 18" /></svg></button>
    </div>
    {discard && <div role="alert" className="m-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:m-6">
      <p className="font-semibold text-slate-900">¿Descartar los cambios sin guardar?</p>
      <p className="text-sm text-slate-700">Si cierras ahora, perderás lo que escribiste en esta ventana.</p>
      <div className="flex flex-wrap gap-2"><button type="button" autoFocus onClick={() => setDiscard(false)} className="fni-toolbar-button">Seguir editando</button><button type="button" onClick={onDismiss} className="fni-toolbar-button-primary bg-rose-700 hover:bg-rose-800">Descartar cambios</button></div>
    </div>}
    {children(requestClose, discard)}
  </dialog>;
}

export function UserEditorDialog({ user, schools, platformAdmin, readOnly, onSaved, onDismiss }: {
  user: AdminUserDto | null; schools: SchoolSummaryDto[]; platformAdmin: boolean; readOnly: boolean;
  onSaved: (user: AdminUserDto, created: boolean) => void; onDismiss: () => void;
}) {
  const initial = useRef<UserForm>({ name: user?.name ?? "", email: user?.email ?? "", roles: user ? [...user.roles] : [platformAdmin ? "FUNDACION" : "COLEGIO"], schoolId: user?.schoolId ?? "", status: user?.status ?? "ACTIVE", password: "" });
  const [form, setForm] = useState<UserForm>(initial.current);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const formElement = useRef<HTMLFormElement>(null);
  const errorElement = useRef<HTMLParagraphElement>(null);
  const requiresSchool = form.roles.includes("COLEGIO");
  const dirty = JSON.stringify(form) !== JSON.stringify(initial.current);
  function patch(next: Partial<UserForm>) {
    setError("");
    setErrors({});
    setForm(current => {
      const value = { ...current, ...next };
      if (!value.roles.includes("COLEGIO")) value.schoolId = "";
      return value;
    });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || readOnly) return;
    const next: FieldErrors = {};
    if (!form.name.trim()) next.name = "Ingresa el nombre de la persona.";
    if (!form.email.trim()) next.email = "Ingresa el correo electrónico.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Revisa el correo electrónico; por ejemplo, nombre@beleneduca.cl.";
    if (!form.roles.length) next.roles = "Selecciona al menos un perfil.";
    if (requiresSchool && !form.schoolId) next.schoolId = "Selecciona el colegio asociado.";
    if (!user) { const problem = getNewPasswordError(form.password); if (problem) next.password = problem; }
    setErrors(next);
    if (Object.keys(next).length) {
      const ids = { name: "ui-users-field-4", email: "ui-users-field-5", roles: "users-role-PLATFORM_ADMIN", schoolId: "ui-users-field-7", password: "ui-users-field-8", status: "ui-users-field-6" };
      formElement.current?.querySelector<HTMLElement>(`[id="${ids[Object.keys(next)[0] as keyof UserForm]}"]`)?.focus();
      return;
    }
    pending.current = true; setBusy(true); setError("");
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), roles: form.roles, schoolId: requiresSchool ? form.schoolId : null, status: form.status };
      const saved = user ? await updateUser(user.id, payload) : await createUser({ ...payload, password: form.password });
      onSaved(saved, !user);
    } catch (cause) {
      setError(actionError(cause, "No se pudo guardar el usuario. Inténtalo nuevamente."));
      requestAnimationFrame(() => errorElement.current?.focus());
    } finally { pending.current = false; setBusy(false); }
  }
  function fieldError(field: keyof UserForm) { return errors[field] ? <p id={`users-${field}-error`} className="mt-1 text-sm text-rose-700">{errors[field]}</p> : null; }
  return <UserDialog title={readOnly ? "Detalle del usuario" : user ? "Editar usuario" : "Crear usuario"} description={readOnly ? "Estás revisando esta cuenta en modo de solo lectura." : user ? "Actualiza sus datos y guarda los cambios." : "Completa los datos de la persona y define su acceso a FNI."} busy={busy} dirty={!readOnly && dirty} onDismiss={onDismiss}>
    {(close, closing) => <form ref={formElement} noValidate onSubmit={event => void submit(event)}>
      <fieldset disabled={busy || readOnly || closing} className="min-w-0 space-y-4 p-5 sm:p-6">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="min-w-0"><label htmlFor="ui-users-field-4" className="fni-field-label">Nombre</label><input id="ui-users-field-4" autoFocus={!readOnly} autoComplete="name" value={form.name} onChange={event => patch({ name: event.target.value })} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "users-name-error" : undefined} className={fieldClass} />{fieldError("name")}</div>
          <div className="min-w-0"><label htmlFor="ui-users-field-5" className="fni-field-label">Correo electrónico</label><input id="ui-users-field-5" type="email" autoComplete="email" value={form.email} onChange={event => patch({ email: event.target.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "users-email-error" : undefined} className={fieldClass} />{fieldError("email")}</div>
        </div>
        {platformAdmin ? <fieldset className="min-w-0"><legend className="fni-field-label">Perfiles de acceso</legend><p id="users-roles-help" className="mt-1 text-sm text-slate-600">Selecciona los accesos que necesita esta persona.</p><div className="mt-2 flex flex-wrap gap-2">{roles.map(role => <label key={role} className={`inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${form.roles.includes(role) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}><input id={`users-role-${role}`} type="checkbox" checked={form.roles.includes(role)} onChange={() => patch({ roles: form.roles.includes(role) ? form.roles.filter(value => value !== role) : [...form.roles, role] })} aria-invalid={Boolean(errors.roles)} aria-describedby={errors.roles ? "users-roles-error" : "users-roles-help"} className="h-4 w-4 shrink-0 accent-slate-700" /><span className="break-words">{getRoleLabel(role)}</span></label>)}</div>{fieldError("roles")}</fieldset> : <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">Perfil de acceso: <strong>Colegio</strong></div>}
        {requiresSchool && <div className="min-w-0"><label htmlFor="ui-users-field-7" className="fni-field-label">Colegio asociado</label><select id="ui-users-field-7" value={form.schoolId} onChange={event => patch({ schoolId: event.target.value })} aria-invalid={Boolean(errors.schoolId)} aria-describedby={errors.schoolId ? "users-schoolId-error" : undefined} className={fieldClass}><option value="">Selecciona un colegio</option>{schools.map(school => <option key={school.id} value={school.id}>{normalizeSchoolCode(school.code)} - {normalizeSchoolName(normalizeSchoolCode(school.code), school.name)}</option>)}</select>{fieldError("schoolId")}</div>}
        {!user && <><div><label htmlFor="ui-users-field-6" className="fni-field-label">Estado inicial</label><select id="ui-users-field-6" value={form.status} onChange={event => patch({ status: event.target.value as AdminUserStatus })} className={fieldClass}><option value="ACTIVE">Activo</option><option value="INVITED">Invitado</option><option value="DISABLED">Deshabilitado</option></select></div><div><PasswordField id="ui-users-field-8" label="Contraseña inicial" value={form.password} onChange={password => patch({ password })} autoComplete="new-password" error={errors.password} describedBy="users-password-help" /><p id="users-password-help" className="mt-2 text-sm leading-6 text-slate-600">{PASSWORD_HELP}</p></div></>}
        {user && <dl className="grid gap-3 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-2"><div><dt className="text-slate-600">Estado de la cuenta</dt><dd className="mt-1 font-medium">{user.status === "ACTIVE" ? "Activo" : user.status === "INVITED" ? "Invitado" : "Deshabilitado"}</dd></div><div><dt className="text-slate-600">Última actualización</dt><dd className="mt-1 font-medium">{user.updatedAt ? new Date(user.updatedAt).toLocaleString("es-CL") : "Sin registro"}</dd></div></dl>}
      </fieldset>
      {error && <p ref={errorElement} tabIndex={-1} role="alert" className="mx-5 mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 sm:mx-6">{error}</p>}
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white p-4 sm:px-6"><button type="button" disabled={busy || closing} onClick={close} className="fni-toolbar-button">{readOnly ? "Cerrar" : "Cancelar"}</button>{!readOnly && <button type="submit" disabled={busy || closing} className="fni-toolbar-button-primary disabled:opacity-50">{busy ? "Guardando…" : user ? "Guardar cambios" : "Crear usuario"}</button>}</div>
    </form>}
  </UserDialog>;
}

export function UserPasswordDialog({ user, onSaved, onDismiss }: { user: AdminUserDto; onSaved: () => void; onDismiss: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    const problem = getNewPasswordError(password);
    if (problem) { setError(problem); input.current?.focus(); return; }
    pending.current = true; setBusy(true); setError(null);
    try { await resetUserPassword(user.id, { password }); onSaved(); }
    catch (cause) { setError(actionError(cause, "No se pudo restablecer la contraseña.")); input.current?.focus(); }
    finally { pending.current = false; setBusy(false); }
  }
  return <UserDialog title="Restablecer contraseña" description="Asigna una nueva contraseña a esta persona. Sus sesiones abiertas se cerrarán." busy={busy} dirty={Boolean(password)} onDismiss={onDismiss}>
    {(close, closing) => <form noValidate onSubmit={event => void submit(event)}>
      <div className="space-y-4 p-5 sm:p-6"><div className="break-words rounded-xl bg-slate-50 p-3 text-sm [overflow-wrap:anywhere]"><p className="font-semibold">{user.name}</p><p className="mt-1 text-slate-600">{user.email}</p></div><PasswordField id="ui-users-field-9" label="Nueva contraseña" value={password} onChange={value => { setPassword(value); setError(null); }} autoComplete="new-password" error={error} inputRef={input} disabled={busy || closing} describedBy="users-reset-help" /><p id="users-reset-help" className="text-sm leading-6 text-slate-600">{PASSWORD_HELP}</p></div>
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white p-4"><button type="button" disabled={busy || closing} onClick={close} className="fni-toolbar-button">Cancelar</button><button type="submit" disabled={busy || closing} className="fni-toolbar-button-primary">{busy ? "Guardando…" : "Restablecer contraseña"}</button></div>
    </form>}
  </UserDialog>;
}

export function UserStatusDialog({ user, onSaved, onDismiss }: { user: AdminUserDto; onSaved: (user: AdminUserDto) => void; onDismiss: () => void }) {
  const activating = user.status === "DISABLED";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  async function confirm() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(null);
    try { onSaved(await updateUser(user.id, { name: user.name, email: user.email, roles: user.roles, schoolId: user.schoolId, status: activating ? "ACTIVE" : "DISABLED" })); }
    catch (cause) { setError(actionError(cause, "No se pudo cambiar el estado de la cuenta.")); }
    finally { pending.current = false; setBusy(false); }
  }
  return <ConfirmActionDialog title={activating ? "¿Reactivar esta cuenta?" : "¿Desactivar esta cuenta?"} description={activating ? "La persona volverá a tener acceso con los permisos que ya tiene asignados." : "La persona dejará de tener acceso a FNI. Su cuenta y sus documentos se conservarán; podrás reactivarla cuando corresponda."} confirmLabel={activating ? "Reactivar cuenta" : "Desactivar cuenta"} destructive={!activating} busy={busy} error={error} onCancel={onDismiss} onConfirm={() => void confirm()}><div className="break-words rounded-xl bg-slate-50 p-3 text-sm [overflow-wrap:anywhere]"><p className="font-semibold">{user.name}</p><p className="mt-1 text-slate-600">{user.email}</p></div></ConfirmActionDialog>;
}
