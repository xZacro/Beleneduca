import { Link, useLocation, type LinkProps } from "react-router-dom";
import { ROUTES } from "../../app/routes/routeConfig";
import { documentOriginState, readDocumentOrigin } from "./documentNavigationState";

export function DocumentContextLink(props: LinkProps) {
  const location = useLocation();
  return <Link {...props} state={documentOriginState(location)} />;
}

export function DocumentReturnLink({ foundation, cycleId }: { foundation: boolean; cycleId?: string | null }) {
  const location = useLocation();
  const fallback = foundation ? ROUTES.foundation.schools : ROUTES.school.dashboard;
  const query = new URLSearchParams();
  if (cycleId) query.set("cycleId", cycleId);
  const destination = readDocumentOrigin(location.state) ?? { to: fallback + (query.size ? `?${query}` : ""), label: foundation ? "Volver a Colegios" : "Volver a Mi colegio" };
  return <Link to={destination.to} className="inline-flex min-h-11 w-fit items-center gap-2 rounded text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700">
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 5-7 7 7 7M5 12h14" /></svg>
    {destination.label}
  </Link>;
}

export function DocumentRefreshButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return <button type="button" aria-label="Actualizar lista" title="Actualizar lista" disabled={disabled} onClick={onClick} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7v5h-5M4 17v-5h5M6.1 6.1A8 8 0 0 1 19.6 9M4.4 15A8 8 0 0 0 17.9 17.9" /></svg>
  </button>;
}

export function DocumentTrashIcon() {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" /></svg>;
}
