import { ROUTES } from "../app/routes/routeConfig";
import { apiRequest } from "./api";
import { clearProfilePreview, profilePreviewRules } from "./profilePreviewState";

export async function leaveProfilePreview(destination: string = ROUTES.platform.root) {
  try {
    await apiRequest<void>(profilePreviewRules.controlPath, { method: "DELETE", signal: AbortSignal.timeout(4000) });
  } catch {
    // Volver a la cuenta propia no depende de la disponibilidad de auditoria.
  }
  clearProfilePreview(false);
  // El cambio de contexto descarta las caches de la vista anterior.
  window.location.assign(destination);
}
