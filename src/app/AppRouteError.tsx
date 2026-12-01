import { Link, useRouteError } from "react-router-dom";
import belenLogo from "../assets/belen-logo.png";
import { ROUTES } from "./routes/routeConfig";

export default function AppRouteError() {
  const error = useRouteError();
  const loadFailed = error instanceof Error && /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading (?:css )?chunk .* failed|unable to preload css/i.test(error.message);

  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
    <section aria-labelledby="route-error-title" className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <img src={belenLogo} alt="Fundación Belén Educa" className="h-16 w-auto object-contain" />
      <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-600">FNI · Belén Educa</p>
        <h1 id="route-error-title" className="text-xl font-semibold text-slate-900">{loadFailed ? "No pudimos cargar esta vista" : "No pudimos abrir esta página"}</h1>
        <p className="text-sm leading-6 text-slate-600">{loadFailed
          ? "Puede que la plataforma se haya actualizado o que haya fallado la conexión. Vuelve a cargar esta página para continuar."
          : "Vuelve a cargar la página para intentarlo de nuevo. También puedes regresar al inicio y abrir otra sección."}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => window.location.reload()} className="fni-toolbar-button-primary min-h-11">Volver a cargar</button>
        <Link to={ROUTES.root} className="fni-toolbar-button min-h-11">Ir al inicio</Link>
      </div>
    </section>
  </main>;
}
