import { hasRole, isAdmin, type Role, type User } from "./auth";

/**
 * Regla central para permisos.
 * Si mañana ADMIN puede ver vistas de COLEGIO también, se define aquí.
 */
export function canAccess(user: User, required: Role[]) {
  if (required.some((role) => role === "ADMIN" || role === "FUNDACION") && isAdmin(user)) {
    return true;
  }

  return required.some((role) => hasRole(user, role));
}
