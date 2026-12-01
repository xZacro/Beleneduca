import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { AdminUserDto, AdminUserStatus, SchoolSummaryDto } from "../../shared/admin/apiContracts";
import { listSchools, listUsers } from "../../shared/admin/client";
import { getRoleLabel, getUser, hasRole, type Role } from "../../shared/auth";
import ActionsMenu from "../../shared/fni/DocumentActionsMenu";
import { getActiveProfilePreview } from "../../shared/profilePreviewState";
import MetricCard from "../../shared/ui/MetricCard";
import { UserEditorDialog, UserPasswordDialog, UserStatusDialog } from "./UserDialogs";

const roles: Role[] = ["PLATFORM_ADMIN", "ADMIN", "FUNDACION", "COLEGIO"];
const fieldClass = "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
type UserAction = { kind: "create" } | { kind: "edit" | "password" | "status"; user: AdminUserDto };
type Notice = { text: string; user?: AdminUserDto };

function sortUsers(users: AdminUserDto[]) {
  return [...users].sort((left, right) => left.name.localeCompare(right.name, "es") || left.email.localeCompare(right.email));
}

function statusLabel(status: AdminUserStatus) {
  return status === "ACTIVE" ? "Activo" : status === "INVITED" ? "Invitado" : "Deshabilitado";
}

function StatusBadge({ status }: { status: AdminUserStatus }) {
  const tone = status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : status === "INVITED" ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-300 bg-slate-100 text-slate-700";
  return <span className={`inline-flex max-w-full rounded-full border px-2.5 py-1 text-xs font-medium ${tone}`}>{statusLabel(status)}</span>;
}

function RoleBadges({ user }: { user: AdminUserDto }) {
  return <div className="flex min-w-0 flex-wrap gap-1.5">{user.roles.map(role => <span key={role} className={`inline-flex max-w-full break-words rounded-lg border px-2 py-1 text-xs font-medium ${role === "PLATFORM_ADMIN" ? "border-indigo-200 bg-indigo-50 text-indigo-900" : role === "ADMIN" ? "border-slate-800 bg-slate-800 text-white" : role === "FUNDACION" ? "border-blue-200 bg-blue-50 text-blue-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>{getRoleLabel(role)}</span>)}</div>;
}

function UserRowActions({ user, readOnly, ownAccount, onAction }: { user: AdminUserDto; readOnly: boolean; ownAccount: boolean; onAction: (action: UserAction) => void }) {
  return <div className="flex items-center justify-end gap-1">
    <button type="button" onClick={() => onAction({ kind: "edit", user })} aria-label={`${readOnly ? "Ver detalle de" : "Editar"} ${user.name}`} className="fni-toolbar-button min-h-11 px-3">{readOnly ? "Ver detalle" : "Editar"}</button>
    {!readOnly && !ownAccount && <ActionsMenu fileName={`${user.name}, ${user.email}`} actions={[
      { label: "Restablecer contraseña", onSelect: () => onAction({ kind: "password", user }) },
      { label: user.status === "DISABLED" ? "Reactivar cuenta" : "Desactivar cuenta", destructive: user.status !== "DISABLED", onSelect: () => onAction({ kind: "status", user }) },
    ]} />}
  </div>;
}

export default function AdminUsers() {
  const currentUser = getUser();
  const platformAdmin = hasRole(currentUser, "PLATFORM_ADMIN");
  const readOnly = Boolean(getActiveProfilePreview());
  const [params, setParams] = useSearchParams();
  const linkedUser = useRef(params.get("userId"));
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [schools, setSchools] = useState<SchoolSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [action, setAction] = useState<UserAction | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<"ALL" | Role>("ALL");
  const [status, setStatus] = useState<"ALL" | AdminUserStatus>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const pageFocus = useRef(false);
  const pendingLoad = useRef(false);

  async function refresh(openLinked = false) {
    if (pendingLoad.current) return;
    pendingLoad.current = true; setLoading(true); setError("");
    try {
      const [nextUsers, nextSchools] = await Promise.all([listUsers(), listSchools()]);
      setUsers(sortUsers(nextUsers));
      setSchools([...nextSchools].sort((left, right) => left.name.localeCompare(right.name, "es")));
      if (openLinked && linkedUser.current) {
        const target = nextUsers.find(user => user.id === linkedUser.current);
        if (target) setAction({ kind: "edit", user: target });
        else setError("No se encontró el usuario solicitado entre las cuentas que puedes consultar.");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudieron cargar los usuarios. Inténtalo nuevamente."); }
    finally { pendingLoad.current = false; setLoading(false); }
  }

  useEffect(() => {
    void refresh(true);
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return users.filter(user => (!query || `${user.name} ${user.email} ${user.schoolName ?? ""}`.toLocaleLowerCase("es").includes(query)) && (!platformAdmin || role === "ALL" || user.roles.includes(role)) && (status === "ALL" || user.status === status));
  }, [users, search, role, status, platformAdmin]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleUsers = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const kpis = useMemo(() => ({ total: users.length, active: users.filter(user => user.status === "ACTIVE").length, invited: users.filter(user => user.status === "INVITED").length, disabled: users.filter(user => user.status === "DISABLED").length }), [users]);

  useEffect(() => {
    if (pageFocus.current) {
      listHeading.current?.focus({ preventScroll: true });
      listHeading.current?.scrollIntoView({ block: "start" });
      pageFocus.current = false;
    }
  }, [currentPage, pageSize]);

  function closeDialog() {
    setAction(null);
    if (params.has("userId")) setParams(current => { const next = new URLSearchParams(current); next.delete("userId"); return next; }, { replace: true });
  }
  function openAction(next: UserAction) {
    if (readOnly && next.kind !== "edit") return;
    setAction(next);
  }
  function saveUser(saved: AdminUserDto, created: boolean) {
    setUsers(current => sortUsers(created ? [...current, saved] : current.map(user => user.id === saved.id ? saved : user)));
    setNotice({ text: created ? `Usuario ${saved.name} creado correctamente.` : `Cambios de ${saved.name} guardados correctamente.`, user: saved });
    closeDialog();
  }
  function goToPage(next: number) { pageFocus.current = true; setPage(next); }
  const hasFilters = Boolean(search || role !== "ALL" || status !== "ALL");
  function clearFilters() { setSearch(""); setRole("ALL"); setStatus("ALL"); setPage(1); }

  return <div className="fni-page-shell">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0"><h1 className="fni-page-title">Usuarios</h1><p className="fni-page-subtitle">{platformAdmin ? "Gestiona las cuentas y los permisos de cada persona." : "Gestiona las cuentas y el acceso de los colegios."}</p></div>
      <div className="flex shrink-0 flex-wrap gap-2"><button type="button" disabled={loading} onClick={() => void refresh()} className="fni-toolbar-button disabled:opacity-50">Actualizar</button><button type="button" disabled={loading || readOnly || Boolean(error && !users.length)} title={readOnly ? "La vista de otro perfil es de solo lectura." : undefined} onClick={() => openAction({ kind: "create" })} className="fni-toolbar-button-primary inline-flex items-center gap-2 disabled:opacity-50"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>Crear usuario</button></div>
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"><MetricCard title="Usuarios" value={kpis.total} /><MetricCard title="Activos" value={kpis.active} tone="emerald" /><MetricCard title="Invitados" value={kpis.invited} tone="blue" /><MetricCard title="Deshabilitados" value={kpis.disabled} tone="slate" /></div>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><p>{error}</p><button type="button" disabled={loading} onClick={() => void refresh()} className="fni-toolbar-button">Reintentar</button></div>}
    {notice && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><p>{notice.text}</p>{notice.user && <button type="button" onClick={() => { setSearch(notice.user!.email); setRole("ALL"); setStatus("ALL"); setPage(1); }} className="min-h-11 rounded-lg px-3 font-medium underline underline-offset-4">Ver usuario</button>}</div>}
    <div className="fni-data-panel">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className={`min-w-0 ${platformAdmin ? "sm:col-span-2 lg:col-span-6" : "lg:col-span-8"}`}><label htmlFor="ui-users-field-1" className="fni-field-label">Buscar</label><input id="ui-users-field-1" type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Nombre, correo o colegio" className={fieldClass} /></div>
        {platformAdmin && <div className="min-w-0 lg:col-span-3"><label htmlFor="ui-users-field-2" className="fni-field-label">Perfil</label><select id="ui-users-field-2" value={role} onChange={event => { setRole(event.target.value as "ALL" | Role); setPage(1); }} className={fieldClass}><option value="ALL">Todos los perfiles</option>{roles.map(value => <option key={value} value={value}>{getRoleLabel(value)}</option>)}</select></div>}
        <div className={`min-w-0 ${platformAdmin ? "lg:col-span-3" : "lg:col-span-4"}`}><label htmlFor="ui-users-field-3" className="fni-field-label">Estado</label><select id="ui-users-field-3" value={status} onChange={event => { setStatus(event.target.value as "ALL" | AdminUserStatus); setPage(1); }} className={fieldClass}><option value="ALL">Todos los estados</option><option value="ACTIVE">Activo</option><option value="INVITED">Invitado</option><option value="DISABLED">Deshabilitado</option></select></div>
      </div>
      {hasFilters && <button type="button" onClick={clearFilters} className="mt-2 min-h-11 rounded-lg px-1 text-sm font-medium text-slate-600 underline underline-offset-4">Limpiar filtros</button>}
    </div>
    <section aria-labelledby="users-list-heading" aria-busy={loading} className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 ref={listHeading} id="users-list-heading" tabIndex={-1} className="scroll-mt-40 text-base font-semibold text-slate-900 focus:outline-none">{platformAdmin ? "Personas con acceso" : "Cuentas de colegios"}</h2><p role="status" className="text-sm text-slate-600">{loading ? "Cargando usuarios…" : filtered.length ? `Mostrando ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filtered.length)} de ${filtered.length} usuarios${hasFilters ? ` · ${users.length} en total` : ""}.` : "0 usuarios encontrados."}</p></div>
      {!loading && !visibleUsers.length ? <div className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-600"><p>{hasFilters ? "No hay usuarios que coincidan con los filtros." : "Todavía no hay usuarios para mostrar."}</p>{hasFilters && <button type="button" onClick={clearFilters} className="mt-2 min-h-11 rounded-lg px-1 font-medium underline">Limpiar filtros</button>}</div> : <>
        <div className="hidden rounded-2xl border border-slate-200 bg-white xl:block"><table className="w-full table-fixed text-sm"><caption className="sr-only">Usuarios, permisos, colegio y estado de la cuenta</caption><colgroup><col className="w-[29%]" />{platformAdmin && <col className="w-[18%]" />}<col /><col className="w-32" /><col className="w-36" /></colgroup><thead className="bg-slate-50 text-slate-600"><tr><th scope="col" className="rounded-tl-2xl px-4 py-3 text-left font-medium">Usuario</th>{platformAdmin && <th scope="col" className="px-3 py-3 text-left font-medium">Perfil</th>}<th scope="col" className="px-3 py-3 text-left font-medium">Colegio</th><th scope="col" className="px-3 py-3 text-left font-medium">Estado</th><th scope="col" className="rounded-tr-2xl px-4 py-3 text-right font-medium">Acciones</th></tr></thead><tbody className="divide-y divide-slate-200">{visibleUsers.map(user => <tr key={user.id} className="hover:bg-slate-50/60"><td className="break-words px-4 py-4 align-middle [overflow-wrap:anywhere]"><p className="font-medium text-slate-900">{user.name}</p><p className="mt-1 text-slate-600">{user.email}</p>{user.email === currentUser?.email && <span className="mt-1 inline-block text-xs text-slate-500">Tu cuenta</span>}</td>{platformAdmin && <td className="px-3 py-4 align-middle"><RoleBadges user={user} /></td>}<td className="break-words px-3 py-4 align-middle text-slate-700 [overflow-wrap:anywhere]">{user.schoolName ?? "Sin colegio asociado"}</td><td className="px-3 py-4 align-middle"><StatusBadge status={user.status} /></td><td className="px-3 py-4 align-middle"><UserRowActions user={user} readOnly={readOnly} ownAccount={user.email === currentUser?.email} onAction={openAction} /></td></tr>)}</tbody></table></div>
        <ul aria-label="Usuarios" className="grid min-w-0 gap-3 md:grid-cols-2 xl:hidden">{visibleUsers.map(user => <li key={user.id} className="fni-data-panel flex min-w-0 flex-col gap-3"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1 basis-32 break-words [overflow-wrap:anywhere]"><h3 className="font-semibold text-slate-900">{user.name}</h3><p className="mt-1 text-sm text-slate-600">{user.email}</p>{user.email === currentUser?.email && <p className="mt-1 text-xs text-slate-500">Tu cuenta</p>}</div><StatusBadge status={user.status} /></div>{platformAdmin && <RoleBadges user={user} />}<div className="min-w-0 break-words text-sm text-slate-700 [overflow-wrap:anywhere]"><p className="text-xs text-slate-500">Colegio</p><p className="mt-1">{user.schoolName ?? "Sin colegio asociado"}</p></div><div className="mt-auto border-t border-slate-100 pt-2"><UserRowActions user={user} readOnly={readOnly} ownAccount={user.email === currentUser?.email} onAction={openAction} /></div></li>)}</ul>
      </>}
      {!loading && filtered.length > 0 && <nav aria-label="Páginas de usuarios" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><label className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-slate-600"><span>Usuarios por página</span><select aria-label="Usuarios por página" value={pageSize} onChange={event => { pageFocus.current = true; setPageSize(Number(event.target.value)); setPage(1); }} className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><div className="flex flex-wrap items-center gap-2"><button type="button" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)} className="fni-toolbar-button disabled:opacity-40">Anterior</button><span className="text-sm text-slate-600">{currentPage} de {pageCount}</span><button type="button" disabled={currentPage === pageCount} onClick={() => goToPage(currentPage + 1)} className="fni-toolbar-button disabled:opacity-40">Siguiente</button></div></nav>}
    </section>
    {action && (action.kind === "create" || action.kind === "edit") && <UserEditorDialog user={action.kind === "edit" ? action.user : null} schools={schools} platformAdmin={platformAdmin} readOnly={readOnly} onSaved={saveUser} onDismiss={closeDialog} />}
    {action?.kind === "password" && !readOnly && <UserPasswordDialog user={action.user} onSaved={() => { setNotice({ text: `Contraseña de ${action.user.name} restablecida correctamente.` }); closeDialog(); }} onDismiss={closeDialog} />}
    {action?.kind === "status" && !readOnly && <UserStatusDialog user={action.user} onSaved={saved => { setUsers(current => sortUsers(current.map(user => user.id === saved.id ? saved : user))); setNotice({ text: `Cuenta de ${saved.name} ${saved.status === "DISABLED" ? "desactivada" : "reactivada"} correctamente.`, user: saved }); closeDialog(); }} onDismiss={closeDialog} />}
  </div>;
}
