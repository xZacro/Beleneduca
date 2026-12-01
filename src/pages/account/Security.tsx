import { useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ROUTES } from "../../app/routes/routeConfig";
import { changeOwnPassword, getAuthenticatedUser, getRoleLabel, getUser, type Role } from "../../shared/auth";
import { leaveProfilePreview } from "../../shared/leaveProfilePreview";
import { getActiveProfilePreview } from "../../shared/profilePreviewState";
import PasswordField from "../../shared/security/PasswordField";
import PrivacyGuidance from "../../shared/security/PrivacyGuidance";
import { getNewPasswordError, PASSWORD_HELP } from "../../shared/security/passwordPolicy.mjs";
import { useSchoolDisplayName } from "../../shared/useSchoolDirectory";

const profileName = (role: Role) => role === "ADMIN" ? "Administrador" : getRoleLabel(role);

export default function AccountSecurity() {
  const actor = getAuthenticatedUser();
  const viewedUser = getUser();
  const preview = getActiveProfilePreview();
  const { schoolLabel } = useSchoolDisplayName(actor?.schoolId ?? null);
  const [search] = useSearchParams();
  const section = search.get("seccion") === "privacidad" ? "privacidad" : "acceso";
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [touched, setTouched] = useState({ current: false, next: false, confirm: false });
  const [saving, setSaving] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const currentRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const disabled = saving || Boolean(preview);

  const currentError = !currentPassword ? "Ingresa tu contraseña actual." : null;
  const newError = getNewPasswordError(newPassword) ?? (newPassword === currentPassword ? "Elige una contraseña distinta a la actual." : null);
  const confirmError = !confirmPassword ? "Repite la nueva contraseña." : newPassword !== confirmPassword ? "Las contraseñas no coinciden." : null;

  function clearFeedback() {
    setError(null);
    setNotice(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    clearFeedback();
    setTouched({ current: true, next: true, confirm: true });
    const firstError = currentError ? currentRef : newError ? nextRef : confirmError ? confirmRef : null;
    if (firstError) {
      firstError.current?.focus();
      setError("Revisa los campos indicados antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTouched({ current: false, next: false, confirm: false });
      setNotice("Contraseña actualizada. Tu sesión sigue abierta y las demás sesiones de tu cuenta se cerraron.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar la contraseña. Inténtalo nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  async function openOwnSecurity() {
    setExiting(true);
    await leaveProfilePreview(ROUTES.account.security);
  }

  return <div className="fni-page-shell">
    <header>
      <h1 className="fni-page-title">Seguridad y privacidad</h1>
      <p className="fni-page-subtitle">Cuida tu cuenta y conoce cómo proteger los datos en FNI.</p>
    </header>

    {preview && <section aria-labelledby="security-preview-title" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 id="security-preview-title" className="font-semibold text-amber-950">Estás revisando una vista de {profileName(preview.role)}</h2>
          <p className="mt-1 text-sm leading-relaxed text-amber-950">Para cambiar tu contraseña, vuelve a la seguridad de tu propia cuenta. Tu cuenta sigue siendo {actor?.email}.</p>
        </div>
        <button type="button" disabled={exiting} onClick={() => void openOwnSecurity()} className="fni-toolbar-button bg-white">{exiting ? "Volviendo…" : "Ir a la seguridad de mi cuenta"}</button>
      </div>
    </section>}

    <nav aria-label="Secciones de seguridad y privacidad" className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
      <Link to={ROUTES.account.security} aria-current={section === "acceso" ? "page" : undefined} className={section === "acceso" ? "fni-toolbar-button-primary" : "fni-toolbar-button"}>Acceso a mi cuenta</Link>
      <Link to={`${ROUTES.account.security}?seccion=privacidad`} aria-current={section === "privacidad" ? "page" : undefined} className={section === "privacidad" ? "fni-toolbar-button-primary" : "fni-toolbar-button"}>Privacidad y datos</Link>
    </nav>

    <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.8fr)]">
      {section === "privacidad" ? <PrivacyGuidance /> : <section aria-labelledby="security-password-title" className="fni-data-panel p-5 sm:p-6">
        <h2 id="security-password-title" className="text-lg font-semibold text-slate-900">Cambiar contraseña</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Al guardar, mantendrás esta sesión abierta y se cerrarán las demás sesiones de tu cuenta.</p>
        <form noValidate onSubmit={event => void onSubmit(event)} aria-busy={saving} className="mt-6 space-y-5">
          <PasswordField id="security-current-password" label="Contraseña actual" inputRef={currentRef} value={currentPassword} autoComplete="current-password" disabled={disabled}
            onChange={value => { clearFeedback(); setCurrentPassword(value); }} onBlur={() => setTouched(value => ({ ...value, current: true }))} error={touched.current ? currentError : null} />
          <div>
            <PasswordField id="security-new-password" label="Nueva contraseña" inputRef={nextRef} value={newPassword} autoComplete="new-password" disabled={disabled} describedBy="security-password-help"
              onChange={value => { clearFeedback(); setNewPassword(value); }} onBlur={() => setTouched(value => ({ ...value, next: true }))} error={touched.next ? newError : null} />
            <p id="security-password-help" className="mt-2 text-sm leading-relaxed text-slate-600">{PASSWORD_HELP}</p>
          </div>
          <PasswordField id="security-confirm-password" label="Confirmar nueva contraseña" visibilityLabel="confirmación de contraseña" inputRef={confirmRef} value={confirmPassword} autoComplete="new-password" disabled={disabled}
            onChange={value => { clearFeedback(); setConfirmPassword(value); }} onBlur={() => setTouched(value => ({ ...value, confirm: true }))} error={touched.confirm ? confirmError : null} />
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
          <div className="border-t border-slate-100 pt-5">
            <button type="submit" disabled={disabled} className="fni-toolbar-button-primary w-full sm:w-auto">{saving ? "Guardando…" : "Guardar nueva contraseña"}</button>
          </div>
        </form>
      </section>}

      <aside className="min-w-0 space-y-4" aria-label="Información de tu cuenta">
        <section aria-labelledby="security-account-title" className="fni-data-panel p-5 sm:p-6">
          <h2 id="security-account-title" className="text-lg font-semibold text-slate-900">Mi cuenta</h2>
          <p className="mt-4 break-words font-semibold text-slate-900">{actor?.name ?? "Sin nombre registrado"}</p>
          <p className="mt-1 break-words text-sm text-slate-600">{actor?.email}</p>
          <dl className="mt-5 space-y-4 border-t border-slate-100 pt-5 text-sm">
            <div><dt className="text-slate-500">Mi perfil</dt><dd className="mt-1 font-medium text-slate-900">{actor?.roles.map(profileName).join(", ")}</dd></div>
            {actor?.roles.includes("COLEGIO") && actor.schoolId && <div><dt className="text-slate-500">Mi colegio</dt><dd className="mt-1 break-words font-medium text-slate-900">{schoolLabel}</dd></div>}
            {preview && <div className="rounded-xl bg-amber-50 p-3"><dt className="font-medium text-amber-950">Perfil que estás revisando</dt><dd className="mt-1 break-words text-amber-950">{viewedUser?.roles.map(profileName).join(", ")}{preview.schoolLabel ? ` · ${preview.schoolLabel}` : ""}</dd></div>}
          </dl>
        </section>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-900">Una cuenta, una persona</p>
          <p className="mt-2">Usa una contraseña exclusiva para FNI y evita compartirla. Si utilizas un equipo compartido, cierra la sesión al terminar.</p>
        </div>
      </aside>
    </div>
  </div>;
}
