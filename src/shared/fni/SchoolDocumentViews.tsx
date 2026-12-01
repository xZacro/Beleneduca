import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../app/routes/routeConfig";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import PermanentDocuments from "./PermanentDocuments";
import DocumentTrash from "./DocumentTrash";
import SchoolDocumentSwitcher from "./SchoolDocumentSwitcher";

export type DocumentViewControls = { navigation: ReactNode; schoolFilter: ReactNode; backAction: ReactNode };

export default function SchoolDocumentViews({ schoolId, canUpload, children, allowSchoolSwitch = false }: {
  schoolId: string | null;
  canUpload: boolean;
  children: (controls?: DocumentViewControls) => ReactNode;
  allowSchoolSwitch?: boolean;
}) {
  const [params] = useSearchParams();
  const { schoolLabel } = useSchoolDisplayName(schoolId);
  if (!schoolId) return children();

  const cycleParams = new URLSearchParams(params);
  cycleParams.delete("vista");
  const permanentParams = new URLSearchParams(params);
  permanentParams.set("vista", "permanentes");
  const permanent = params.get("vista") === "permanentes";
  const trash = params.get("vista") === "papelera";
  const trashParams = new URLSearchParams(params);
  trashParams.set("vista", "papelera");

  const controls: DocumentViewControls = {
    backAction: allowSchoolSwitch ? <Link to={ROUTES.foundation.documents} className="fni-toolbar-button min-h-11">Todos los documentos</Link> : null,
    schoolFilter: allowSchoolSwitch ? <SchoolDocumentSwitcher schoolId={schoolId} schoolLabel={schoolLabel} /> : null,
    navigation: <nav aria-label="Vistas de documentos" className="flex flex-wrap gap-2">
        <Link to={{ search: cycleParams.toString() }} aria-current={permanent || trash ? undefined : "page"}
          className={permanent || trash ? "fni-toolbar-button" : "fni-toolbar-button-primary"}>
          Por ciclo
        </Link>
        <Link to={{ search: permanentParams.toString() }} aria-current={permanent ? "page" : undefined}
          className={permanent ? "fni-toolbar-button-primary" : "fni-toolbar-button"}>
          Permanentes
        </Link>
        <Link to={{ search: trashParams.toString() }} aria-current={trash ? "page" : undefined}
          className={trash ? "fni-toolbar-button-primary" : "fni-toolbar-button"}>
          Papelera
        </Link>
      </nav>,
  };
  return trash ? <DocumentTrash key={schoolId} schoolId={schoolId} schoolLabel={schoolLabel} includePermanents={canUpload} controls={controls} />
    : permanent ? <PermanentDocuments key={schoolId} schoolId={schoolId} schoolLabel={schoolLabel} canUpload={canUpload} controls={controls} />
    : children(controls);
}
