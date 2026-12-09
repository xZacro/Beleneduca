import { ROUTES } from "../../app/routes/routeConfig";

export const documentTabClass = (active: boolean) => `inline-flex min-h-11 items-center gap-2 border-b-2 px-1 py-3 text-sm ${active ? "border-slate-900 font-semibold text-slate-900" : "border-transparent font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"} focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700`;

function returnLabel(pathname: string) {
  if (pathname === ROUTES.foundation.schools) return "Volver a Colegios";
  if (pathname === ROUTES.foundation.documents) return "Volver a Documentos";
  if (pathname === ROUTES.foundation.dashboard) return "Volver al panel del ciclo";
  if (pathname === ROUTES.school.dashboard) return "Volver a Mi colegio";
  if (pathname === ROUTES.school.evaluation) return "Volver a la evaluación";
  if (/^\/foundation\/schools\/[^/]+\/review$/u.test(pathname)) return "Volver a Revisión";
  if (/^\/foundation\/schools\/[^/]+\/form$/u.test(pathname)) return "Volver al formulario";
  return null;
}

export function documentOriginState(location: { pathname: string; search: string }) {
  return returnLabel(location.pathname) ? { fniDocumentOrigin: { pathname: location.pathname, search: location.search } } : undefined;
}

export function readDocumentOrigin(state: unknown) {
  if (!state || typeof state !== "object" || !("fniDocumentOrigin" in state)) return null;
  const origin = state.fniDocumentOrigin;
  if (!origin || typeof origin !== "object" || !("pathname" in origin) || !("search" in origin) || typeof origin.pathname !== "string" || typeof origin.search !== "string") return null;
  const label = returnLabel(origin.pathname);
  if (!label || origin.search.length > 8192 || (origin.search && !origin.search.startsWith("?")) || /[\r\n#]/u.test(origin.search)) return null;
  return { to: origin.pathname + origin.search, label };
}
