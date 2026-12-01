import { useEffect, useMemo, useRef, useState } from "react";
import { Link, matchPath, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import belenLogo from "../../assets/belen-logo.png";
import { hasRole, isAdmin as hasAdminAccess, logout, roleLabel } from "../../shared/auth";
import { useResolvedAuthUser } from "../../shared/useResolvedAuthUser";
import { useHeartbeat } from "../../shared/useHeartbeat";
import { trapDocumentDialogFocus } from "../../shared/fni/useDocumentDialog";
import { ROUTES } from "../routes/routeConfig";
import NavigationIcon, { type NavigationIconName } from "./NavigationIcon";
import ProfilePreviewControls from "../../shared/ProfilePreviewControls";

// Shell principal de la app: header, menu lateral, logout y area de contenido.
function navItemClass(active: boolean) {
  return active
    ? "bg-slate-900 text-white shadow-sm"
    : "text-slate-700 hover:bg-slate-100";
}

type NavItem = {
  label: string;
  icon: NavigationIconName;
} & ({ to: string; action?: never } | { action: "profile-preview"; to?: never });

type NavSection = {
  key: string;
  label: string;
  items: NavItem[];
};

function NavigationEntry({ item, documentsOpen, onNavigate, onPreview }: {
  item: NavItem;
  documentsOpen: boolean;
  onNavigate?: () => void;
  onPreview: () => void;
}) {
  const base = "flex min-h-11 items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
  const content = <><NavigationIcon name={item.icon} /><span className="min-w-0">{item.label}</span></>;
  if (item.action === "profile-preview") {
    return <button type="button" onClick={() => { onNavigate?.(); onPreview(); }} className={`${base} w-full text-left ${navItemClass(false)}`}>{content}</button>;
  }
  if (item.to === ROUTES.foundation.documents && documentsOpen) {
    return <Link to={item.to} aria-current="page" onClick={onNavigate} className={`${base} ${navItemClass(true)}`}>{content}</Link>;
  }
  return <NavLink to={item.to} end onClick={onNavigate} className={({ isActive }) => `${base} ${navItemClass(isActive)}`}>{content}</NavLink>;
}

const PAGE_TITLES: Array<{ path: string; title: string }> = [
  { path: ROUTES.platform.root, title: "FNI | Administración de plataforma" },
  { path: ROUTES.foundation.dashboard, title: "FNI | Panel del ciclo" },
  { path: ROUTES.foundation.schools, title: "FNI | Colegios" },
  { path: ROUTES.foundation.documents, title: "FNI | Documentos" },
  { path: ROUTES.foundation.schoolForm, title: "FNI | Formulario del colegio" },
  { path: ROUTES.foundation.schoolDocuments, title: "FNI | Documentos del colegio" },
  { path: ROUTES.foundation.schoolReview, title: "FNI | Revisión del colegio" },
  { path: ROUTES.foundation.catalog, title: "FNI | Catálogo FNI" },
  { path: ROUTES.foundation.catalogIndicator, title: "FNI | Indicador FNI" },
  { path: ROUTES.school.dashboard, title: "FNI | Mi colegio" },
  { path: ROUTES.school.evaluation, title: "FNI | Evaluación FNI" },
  { path: ROUTES.school.documents, title: "FNI | Documentos del colegio" },
  { path: ROUTES.account.security, title: "FNI | Seguridad y privacidad" },
  { path: ROUTES.admin.root, title: "FNI | Panel administrativo" },
  { path: ROUTES.admin.users, title: "FNI | Usuarios" },
  { path: ROUTES.admin.sessions, title: "FNI | Accesos" },
  { path: ROUTES.admin.audit, title: "FNI | Actividad y seguridad" },
];

function resolvePageTitle(pathname: string) {
  for (const page of PAGE_TITLES) {
    if (matchPath({ path: page.path, end: true }, pathname)) {
      return page.title;
    }
  }

  return "FNI | Fundación Belén Educa";
}

export default function AppLayout() {
  useHeartbeat();

  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, setUser } = useResolvedAuthUser({ validateOnMount: true });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profilePreviewOpen, setProfilePreviewOpen] = useState(false);
  const layoutShell = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const mobileNavigation = useRef<HTMLDialogElement>(null);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const mobileCloseButton = useRef<HTMLButtonElement>(null);
  const contentPanel = useRef<HTMLElement>(null);
  const previousPath = useRef(location.pathname);
  const layoutVisible = !loading || Boolean(user);

  useEffect(() => {
    const shell = layoutShell.current;
    const element = header.current;
    if (!shell || !element) return;
    const measureHeader = () => shell.style.setProperty("--fni-header-height", `${element.getBoundingClientRect().height}px`);
    measureHeader();
    const observer = new ResizeObserver(measureHeader);
    observer.observe(element);
    return () => observer.disconnect();
  }, [layoutVisible]);

  useEffect(() => {
    const menu = mobileNavigation.current;
    if (!mobileMenuOpen || !menu) return;
    const trigger = mobileMenuButton.current;
    const fallback = contentPanel.current;
    menu.showModal();
    mobileCloseButton.current?.focus({ preventScroll: true });
    return () => {
      menu.close();
      const target = trigger?.getClientRects().length ? trigger : fallback;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      contentPanel.current?.focus({ preventScroll: true });
      contentPanel.current?.scrollIntoView({ block: "start" });
      previousPath.current = location.pathname;
    }
  }, [location.pathname]);

  useEffect(() => {
    document.title = resolvePageTitle(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!loading && !user) {
      navigate(ROUTES.login, { replace: true });
    }
  }, [loading, navigate, user]);

  const navSections = useMemo<NavSection[]>(() => {
    if (!user) return [];

    const isAdmin = hasAdminAccess(user);
    const isPlatformAdmin = hasRole(user, "PLATFORM_ADMIN");
    const isFoundation = hasRole(user, "FUNDACION") || isAdmin;
    const isSchool = hasRole(user, "COLEGIO");

    // El menu se arma por rol para que el layout no conozca reglas de autorizacion.
    const sections: NavSection[] = [];

    if (isPlatformAdmin) {
      sections.push({
        key: "platform",
        label: "Plataforma",
        items: [
          { to: ROUTES.platform.root, label: "Mi panel", icon: "home" },
          { action: "profile-preview", label: "Ver otro perfil", icon: "preview" },
        ],
      });
    }

    if (isFoundation) {
      sections.push({
        key: "foundation",
        label: "FNI",
        items: [
          { to: ROUTES.foundation.dashboard, label: "Panel del ciclo", icon: "dashboard" },
          { to: ROUTES.foundation.schools, label: "Colegios", icon: "schools" },
          { to: ROUTES.foundation.documents, label: "Documentos", icon: "documents" },
          { to: ROUTES.foundation.catalog, label: "Catálogo FNI", icon: "catalog" },
        ],
      });
    }

    if (isSchool) {
      sections.push({
        key: "school",
        label: "Mi colegio",
        items: [
          { to: ROUTES.school.dashboard, label: "Mi colegio", icon: "dashboard" },
          { to: ROUTES.school.evaluation, label: "Evaluación FNI", icon: "evaluation" },
          { to: ROUTES.school.documents, label: "Documentos", icon: "documents" },
        ],
      });
    }

    sections.push({
      key: "account",
      label: "Cuenta",
      items: [{ to: ROUTES.account.security, label: "Seguridad y privacidad", icon: "security" }],
    });

    if (isAdmin) {
      sections.push({
        key: "admin",
        label: "Administración",
        items: [
          { to: ROUTES.admin.root, label: "Panel administrativo", icon: "settings" },
          { to: ROUTES.admin.users, label: "Usuarios", icon: "users" },
          { to: ROUTES.admin.sessions, label: "Accesos", icon: "access" },
          { to: ROUTES.admin.audit, label: "Actividad y seguridad", icon: "activity" },
        ],
      });
    }

    return sections;
  }, [user]);

  const onLogout = async () => {
    await logout();
    setUser(null);
    navigate(ROUTES.login, { replace: true });
  };

  const schoolDocumentsOpen = Boolean(matchPath({ path: ROUTES.foundation.schoolDocuments, end: true }, location.pathname));

  if (!layoutVisible) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm sm:p-6">
          {"Cargando tu acceso..."}
        </div>
      </div>
    );
  }

  return (
    <div ref={layoutShell} className="relative flex min-h-screen flex-col bg-slate-50">
      <a href="#contenido-principal" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-slate-900 focus:px-4 focus:py-3 focus:text-white focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-slate-700" onClick={(event) => { event.preventDefault(); contentPanel.current?.focus({ preventScroll: true }); contentPanel.current?.scrollIntoView({ block: "start" }); }}>Saltar al contenido principal</a>
      <div className="fni-brand-ribbon fni-brand-ribbon-thin" />

      <header ref={header} className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4">
          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <img
              src={belenLogo}
              alt="Fundación Belén Educa"
              className="h-9 w-auto shrink-0 object-contain sm:h-12"
            />

            <div className="min-w-0 leading-tight">
              <div className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">FNI</div>
              <div className="hidden text-sm font-medium text-slate-600 sm:block">Belén Educa</div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden max-w-[180px] text-right sm:block lg:max-w-[260px]">
              <div className="truncate text-sm font-semibold text-slate-900">{user?.name}</div>
              <div className="text-xs text-slate-600">{roleLabel(user)}</div>
            </div>
            <button
              ref={mobileMenuButton}
              type="button"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 lg:hidden"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? "Cerrar" : "Menú"}
            </button>

            <button
              type="button"
              onClick={() => {
                void onLogout();
              }}
              className="fni-toolbar-button min-h-11 px-3 py-2 text-sm active:translate-y-[1px] sm:px-4 sm:py-2.5"
            >
              Salir
            </button>
          </div>
        </div>
        <ProfilePreviewControls open={profilePreviewOpen} onOpen={() => setProfilePreviewOpen(true)} onClose={() => setProfilePreviewOpen(false)} />
      </header>

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-3 px-3 py-3 sm:px-4 sm:py-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-4">
        <dialog
          ref={mobileNavigation}
          id="mobile-navigation"
          aria-label="Menú principal"
          onKeyDown={trapDocumentDialogFocus}
          onCancel={(event) => { event.preventDefault(); setMobileMenuOpen(false); }}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const box = event.currentTarget.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) setMobileMenuOpen(false);
          }}
          className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(84vw,300px)] max-w-none overflow-y-auto border-0 border-r border-slate-200 bg-white p-4 text-slate-900 shadow-[0_25px_80px_rgba(15,23,42,0.18)] backdrop:bg-slate-950/30 backdrop:backdrop-blur-[1px] lg:hidden"
        >
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <div className="text-xs font-semibold tracking-[0.18em] text-slate-500 uppercase">Navegación</div>
            <button
              ref={mobileCloseButton}
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
            >
              Cerrar
            </button>
          </div>

          <div className="mb-3 text-[11px] font-semibold tracking-widest text-slate-500">MENU</div>
          <div className="mb-4 border-b border-slate-200 pb-3 text-sm lg:hidden">
            <div className="font-semibold text-slate-900">{user?.name}</div>
            <div className="mt-1 text-xs text-slate-600">{roleLabel(user)}</div>
          </div>

          <nav aria-label="Navegación principal" className="space-y-4 pb-6 md:pb-0">
            {navSections.map((section) => {
              return (
                <div key={section.key} className="space-y-2">
                  <div className="px-2 text-[11px] font-semibold tracking-[0.18em] text-slate-600 uppercase">
                    {section.label}
                  </div>

                  <div className="grid gap-2">
                    {section.items.map((item) => (
                      <NavigationEntry
                        key={item.to ?? item.action}
                        item={item}
                        documentsOpen={schoolDocumentsOpen}
                        onNavigate={() => setMobileMenuOpen(false)}
                        onPreview={() => setProfilePreviewOpen(true)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
        </dialog>

        <aside className="relative z-10 hidden h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:block">
          <div className="mb-3 text-[11px] font-semibold tracking-widest text-slate-500">MENU</div>

          <nav aria-label="Navegación principal" className="space-y-4">
            {navSections.map((section) => {
              return (
                <div key={section.key} className="space-y-2">
                  <div className="px-2 text-[11px] font-semibold tracking-[0.18em] text-slate-600 uppercase">
                    {section.label}
                  </div>

                  <div className="grid gap-2">
                    {section.items.map((item) => (
                      <NavigationEntry
                        key={item.to ?? item.action}
                        item={item}
                        documentsOpen={schoolDocumentsOpen}
                        onPreview={() => setProfilePreviewOpen(true)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
        </aside>

        <section
          key={location.pathname}
          ref={contentPanel}
          id="contenido-principal"
          aria-label="Contenido principal"
          tabIndex={-1}
          data-evidence-focus-fallback
          className="fni-route-panel-enter min-h-[420px] min-w-0 scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm focus:outline-none sm:min-h-[500px] sm:p-4 lg:min-h-[560px] lg:p-5"
        >
          <Outlet />
        </section>
      </main>

      <footer className="w-full border-t border-slate-200 bg-white px-4 py-6">
        <div className="mx-auto w-full max-w-[1600px] text-center">
          <div className="text-sm font-semibold tracking-[0.18em] text-slate-900 uppercase">
            Fundación Belén Educa
          </div>
          <div className="mt-2 text-sm text-slate-600">
            © 2026 Fundación Belén Educa. Todos los derechos reservados.
          </div>
          <div className="mt-1 text-sm text-slate-500">Desarrollado por Lunaria AI</div>
        </div>
      </footer>

      <div>
        <div className="fni-brand-ribbon fni-brand-ribbon-thin" />
      </div>
    </div>
  );
}
