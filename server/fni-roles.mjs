export function isPlatformAdmin(user) {
  return Boolean(user?.roles?.includes("PLATFORM_ADMIN"));
}

export function isAdmin(user) {
  return isPlatformAdmin(user) || Boolean(user?.roles?.includes("ADMIN"));
}

export function canManageUser(actor, roles) {
  if (isPlatformAdmin(actor)) return true;
  return isAdmin(actor) && Array.isArray(roles) && roles.length > 0 &&
    roles.every((role) => String(role).trim().toUpperCase() === "COLEGIO");
}

export class AuthorizationError extends Error {
  constructor(message = "Esta acción requiere un administrador de plataforma.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function assertCanManageUser(actor, roles) {
  if (!canManageUser(actor, roles)) {
    throw new AuthorizationError();
  }
}
