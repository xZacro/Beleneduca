import { readFile } from "node:fs/promises";
import { isPlatformAdmin } from "./fni-roles.mjs";
import { isDemoProfileWriteRequest, isProfilePreviewReadRequest } from "../src/shared/fni/profilePreviewPolicy.mjs";

export const profilePreviewRules = JSON.parse(await readFile(
  new URL("../src/shared/fni/schema/profilePreviewRules.json", import.meta.url), "utf8"
));

export class ProfilePreviewError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function isDemoProfileEditingAvailable(actor, environment = process.env) {
  return isPlatformAdmin(actor) && environment.NODE_ENV !== "production" && environment.FNI_DEMO_MODE === "true" && environment.FNI_DEMO_PROFILE_EDIT === "true" && environment.FNI_API_STORAGE === "json" && environment.FNI_API_HOST === "127.0.0.1";
}

export function parseProfilePreviewRequest(headers, params) {
  const headerRole = String(headers[profilePreviewRules.roleHeader] ?? "").trim();
  const headerSchool = String(headers[profilePreviewRules.schoolHeader] ?? "").trim();
  const queryRoles = params.getAll(profilePreviewRules.roleQuery);
  const querySchools = params.getAll(profilePreviewRules.schoolQuery);
  if (queryRoles.length > 1 || querySchools.length > 1) throw new ProfilePreviewError(400, "La vista de perfil no es válida.");
  const queryRole = (queryRoles[0] ?? "").trim();
  const querySchool = (querySchools[0] ?? "").trim();
  if (headerRole && queryRole && headerRole !== queryRole || headerSchool && querySchool && headerSchool !== querySchool) {
    throw new ProfilePreviewError(400, "La vista de perfil no coincide con la solicitud.");
  }
  const role = headerRole || queryRole;
  const schoolId = headerSchool || querySchool;
  const headerEdit = headers[profilePreviewRules.editHeader];
  const queryEdit = params.getAll(profilePreviewRules.editQuery);
  if (queryEdit.length > 1 || headerEdit !== undefined && !["0", "1"].includes(headerEdit) || queryEdit.length && !["0", "1"].includes(queryEdit[0]) || headerEdit !== undefined && queryEdit.length && headerEdit !== queryEdit[0]) throw new ProfilePreviewError(400, "El modo de la vista no es válido.");
  const allowChanges = (headerEdit ?? queryEdit[0]) === "1";
  if (allowChanges && !role) throw new ProfilePreviewError(400, "Selecciona el perfil para los cambios de prueba.");
  return role || schoolId ? { role, schoolId, allowChanges } : null;
}

export function createProfilePreview(actor, selection, schools = [], environment = process.env) {
  if (!isPlatformAdmin(actor)) throw new ProfilePreviewError(403, "Solo el Administrador de plataforma puede revisar otros perfiles.");
  const role = typeof selection?.role === "string" ? selection.role.trim() : "";
  const schoolId = typeof selection?.schoolId === "string" ? selection.schoolId.trim() : "";
  if (!profilePreviewRules.roles.includes(role)) throw new ProfilePreviewError(400, "Selecciona un perfil válido.");
  if (role !== "COLEGIO" && schoolId) throw new ProfilePreviewError(400, "El colegio solo corresponde a la vista de Colegio.");
  const school = role === "COLEGIO" ? schools.find((row) => row.id === schoolId) : null;
  if (role === "COLEGIO" && !school) throw new ProfilePreviewError(400, "Selecciona un colegio válido.");
  if (selection.allowChanges !== undefined && typeof selection.allowChanges !== "boolean") throw new ProfilePreviewError(400, "Selecciona un modo de vista válido.");
  const allowChanges = selection.allowChanges === true;
  if (allowChanges && !isDemoProfileEditingAvailable(actor, environment)) throw new ProfilePreviewError(403, "La edición desde otro perfil solo está habilitada en la demostración local.");
  const context = { role, schoolId: school?.id ?? null, schoolLabel: school ? `${school.code} - ${school.name}` : null, allowChanges };
  return {
    ...context,
    user: {
      ...actor, roles: [role], schoolId: context.schoolId,
      profilePreview: { ...context, actor },
    },
  };
}

export function isProfilePreviewRequestAllowed(method, pathname, preview = null) {
  return isProfilePreviewReadRequest(method, pathname) || preview?.allowChanges === true && isDemoProfileWriteRequest(method, pathname);
}
