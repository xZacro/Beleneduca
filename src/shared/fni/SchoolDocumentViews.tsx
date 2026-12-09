import type { ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useSchoolDisplayName } from "../useSchoolDirectory";
import PermanentDocuments from "./PermanentDocuments";
import DocumentTrash from "./DocumentTrash";
import SchoolDocumentSwitcher from "./SchoolDocumentSwitcher";
import { DocumentReturnLink, DocumentTrashIcon } from "./DocumentNavigation";
import { documentTabClass } from "./documentNavigationState";

export type DocumentViewControls = { navigation: ReactNode; schoolFilter: ReactNode; backAction: ReactNode };

export default function SchoolDocumentViews({ schoolId, canUpload, children, allowSchoolSwitch = false }: {
  schoolId: string | null;
  canUpload: boolean;
  children: (controls?: DocumentViewControls) => ReactNode;
  allowSchoolSwitch?: boolean;
}) {
  const [params] = useSearchParams();
  const location = useLocation();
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
    backAction: <DocumentReturnLink foundation={allowSchoolSwitch} cycleId={params.get("cycleId")} />,
    schoolFilter: allowSchoolSwitch ? <SchoolDocumentSwitcher schoolId={schoolId} schoolLabel={schoolLabel} /> : null,
    navigation: <nav aria-label="Vistas de documentos" className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-slate-200">
        <Link to={{ search: cycleParams.toString() }} state={location.state} aria-current={permanent || trash ? undefined : "page"}
          className={documentTabClass(!permanent && !trash)}>
          Del ciclo
        </Link>
        <Link to={{ search: permanentParams.toString() }} state={location.state} aria-current={permanent ? "page" : undefined}
          className={documentTabClass(permanent)}>
          Permanentes
        </Link>
        <Link to={{ search: trashParams.toString() }} state={location.state} aria-current={trash ? "page" : undefined}
          className={`ml-auto ${documentTabClass(trash)}`}>
          <DocumentTrashIcon />Papelera
        </Link>
      </nav>,
  };
  return trash ? <DocumentTrash key={schoolId} schoolId={schoolId} schoolLabel={schoolLabel} includePermanents={canUpload} controls={controls} />
    : permanent ? <PermanentDocuments key={schoolId} schoolId={schoolId} schoolLabel={schoolLabel} canUpload={canUpload} controls={controls} />
    : children(controls);
}
