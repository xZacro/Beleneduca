import { useEffect, useId, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../app/routes/routeConfig";
import { listSchools } from "../admin/client";
import type { SchoolSummaryDto } from "../admin/apiContracts";
import { formatSchoolDisplayName } from "../useSchoolDirectory";

export default function SchoolDocumentSwitcher({ schoolId, schoolLabel }: { schoolId: string; schoolLabel: string }) {
  const inputId = useId();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [schools, setSchools] = useState<SchoolSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(false);
      try {
        const result = await listSchools();
        if (active) setSchools(result.sort((a, b) => formatSchoolDisplayName(a).localeCompare(formatSchoolDisplayName(b), "es")));
      } catch { if (active) setError(true); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  return <div className="w-full min-w-0 space-y-1 sm:max-w-lg">
    <label htmlFor={inputId} className="fni-field-label">Colegio</label>
    <select id={inputId} value={schoolId} disabled={loading || error} className="fni-toolbar-select min-h-11 w-full min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700" onChange={(event) => {
      const nextSchool = event.currentTarget.value;
      if (nextSchool === schoolId || !schools.some((school) => school.id === nextSchool)) return;
      const query = new URLSearchParams(params);
      for (const key of ["schoolId", "schoolLabel", "indicatorId", "indicator"]) query.delete(key);
      navigate(`${ROUTES.foundation.schoolDocuments.replace(":schoolId", encodeURIComponent(nextSchool))}?${query}`, { state: location.state });
    }}>
      {!schools.some((school) => school.id === schoolId) && <option value={schoolId}>{schoolLabel}</option>}
      {schools.map((school) => <option key={school.id} value={school.id}>{formatSchoolDisplayName(school)}</option>)}
    </select>
    {loading && <p role="status" className="text-xs text-slate-500">Cargando colegios…</p>}
    {error && <div className="flex flex-wrap items-center gap-3 text-sm"><p role="alert" className="text-rose-700">No se pudieron cargar los otros colegios.</p><button type="button" onClick={() => setAttempt((value) => value + 1)} className="min-h-11 rounded px-1 font-medium underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">Reintentar</button><Link to={ROUTES.foundation.documents} className="min-h-11 rounded py-3 underline">Elegir colegio</Link></div>}
  </div>;
}
