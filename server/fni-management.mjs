import { assertCanManageUser, canManageUser, isAdmin, isPlatformAdmin } from "./fni-roles.mjs";

let providerPromise = null;

function resolveManagementMode() {
  return process.env.FNI_API_STORAGE === "prisma" ? "prisma" : "json";
}

async function getProvider() {
  if (!providerPromise) {
    providerPromise =
      resolveManagementMode() === "prisma"
        ? import("./fni-management-prisma.mjs").then(({ createPrismaManagementProvider }) =>
            createPrismaManagementProvider()
          )
        : import("./fni-management-json.mjs").then(({ createJsonManagementProvider }) =>
            createJsonManagementProvider()
          );
  }

  return providerPromise;
}

export async function initManagementProvider() {
  const provider = await getProvider();
  await provider.init();
}

export async function closeManagementProvider() {
  const provider = await getProvider();
  await provider.close();
}

export async function listManagementSchools(currentUser) {
  const provider = await getProvider();
  return provider.listSchools(currentUser);
}

export async function listManagementCycles() {
  const provider = await getProvider();
  return provider.listCycles();
}

export async function listManagementUsers(currentUser) {
  const provider = await getProvider();
  const users = await provider.listUsers();
  return users.filter((user) => canManageUser(currentUser, user.roles));
}

export async function createManagementUser(payload, actorUser) {
  const provider = await getProvider();
  assertCanManageUser(actorUser, payload.roles);
  return provider.createUser(payload, actorUser);
}

async function requireManagedTarget(provider, userId, actorUser) {
  const users = await provider.listUsers();
  const user = users.find((candidate) => candidate.id === userId);
  if (!user) throw new Error("No se encontro el usuario solicitado.");
  assertCanManageUser(actorUser, user.roles);
}

export async function updateManagementUser(userId, payload, actorUser) {
  const provider = await getProvider();
  assertCanManageUser(actorUser, payload.roles);
  await requireManagedTarget(provider, userId, actorUser);
  return provider.updateUser(userId, payload, actorUser);
}

export async function resetManagementUserPassword(userId, password, actorUser) {
  const provider = await getProvider();
  await requireManagedTarget(provider, userId, actorUser);
  return provider.resetUserPassword(userId, password, actorUser);
}

export async function listManagementSessions(currentUser) {
  const provider = await getProvider();
  const sessions = await provider.listSessions();
  if (isPlatformAdmin(currentUser)) return sessions;
  return sessions.filter(
    (session) => session.userEmail === currentUser.email || canManageUser(currentUser, session.roles)
  );
}

export async function listManagementAudit(currentUser) {
  const provider = await getProvider();
  const events = await provider.listAudit();
  if (isPlatformAdmin(currentUser)) return events;
  const managedEmails = new Set((await provider.listUsers()).filter(user => canManageUser(currentUser, user.roles)).map(user => user.email));
  return events.filter(
    (event) => (event.actorEmail === currentUser.email || !isAdmin({ roles: event.actorRoles })) &&
      (!["PASSWORD_RECOVERY_REQUESTED", "PASSWORD_RECOVERY_RESOLVED"].includes(event.meta?.action) || managedEmails.has(String(event.meta?.requesterEmail || event.actorEmail).toLowerCase()))
  );
}
