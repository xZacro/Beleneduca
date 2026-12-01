import { useSearchParams } from "react-router-dom";
import { getUser, hasRole, isAdmin } from "../../shared/auth";
import CycleDocumentsView from "../../shared/fni/CycleDocumentsView";
import SchoolDocumentViews from "../../shared/fni/SchoolDocumentViews";

export default function SchoolDocumentsPage() {
  const [params] = useSearchParams();
  const user = getUser();
  const canUpload = isAdmin(user) || hasRole(user, "FUNDACION");
  const schoolId = (canUpload ? params.get("schoolId") || user?.schoolId : user?.schoolId) ?? null;
  return <SchoolDocumentViews schoolId={schoolId} canUpload={canUpload}>
    {controls => <CycleDocumentsView key={(schoolId ?? "") + ":" + (params.get("cycleId") ?? "")} schoolId={schoolId} controls={controls} />}
  </SchoolDocumentViews>;
}
