import { useParams, useSearchParams } from "react-router-dom";
import CycleDocumentsView from "../../../shared/fni/CycleDocumentsView";
import SchoolDocumentViews from "../../../shared/fni/SchoolDocumentViews";

export default function FoundationSchoolDocumentsPage() {
  const { schoolId = "" } = useParams();
  const [params] = useSearchParams();
  return <SchoolDocumentViews schoolId={schoolId || null} canUpload={true} allowSchoolSwitch>
    {controls => <CycleDocumentsView key={schoolId + ":" + (params.get("cycleId") ?? "")} schoolId={schoolId || null} foundation controls={controls} />}
  </SchoolDocumentViews>;
}
