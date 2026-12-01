import rules from "./fni/schema/profilePreviewRules.json";
import { isDemoProfileWriteRequest } from "./fni/profilePreviewPolicy.mjs";
export { isProfilePreviewReadRequest } from "./fni/profilePreviewPolicy.mjs";

export type PreviewRole = "FUNDACION" | "ADMIN" | "COLEGIO";
export type ProfilePreview = { role: PreviewRole; schoolId: string | null; schoolLabel: string | null; allowChanges?: boolean };
type StoredPreview = ProfilePreview & { actorEmail: string };
const KEY = "fni_profile_preview";
export const PROFILE_PREVIEW_EVENT = "fni-profile-preview-changed";
export const profilePreviewRules = rules;

export function readProfilePreview(): StoredPreview | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as StoredPreview | null;
    if (!value || !rules.roles.includes(value.role) || typeof value.actorEmail !== "string") return null;
    if (value.allowChanges !== undefined && typeof value.allowChanges !== "boolean") return null;
    if (value.schoolLabel !== null && typeof value.schoolLabel !== "string") return null;
    if (value.role === "COLEGIO" ? !value.schoolId || typeof value.schoolId !== "string" : value.schoolId !== null) return null;
    return value;
  } catch { return null; }
}

export function getActiveProfilePreview(): StoredPreview | null {
  try {
    const preview = readProfilePreview();
    const actor = JSON.parse(localStorage.getItem("fni_user") ?? "null") as { email?: string; roles?: string[] } | null;
    return preview && Array.isArray(actor?.roles) && actor.roles.includes("PLATFORM_ADMIN") && actor.email === preview.actorEmail ? preview : null;
  } catch { return null; }
}

export function storeProfilePreview(preview: ProfilePreview, actorEmail: string) {
  sessionStorage.setItem(KEY, JSON.stringify({ ...preview, actorEmail }));
}

export function clearProfilePreview(notify = true) {
  sessionStorage.removeItem(KEY);
  if (notify) window.dispatchEvent(new CustomEvent(PROFILE_PREVIEW_EVENT));
}

export function isProfilePreviewDemoWriteRequest(method: string, path: string) {
  return getActiveProfilePreview()?.allowChanges === true && isDemoProfileWriteRequest(method, path);
}

export function withProfilePreviewUrl(href: string) {
  const preview = getActiveProfilePreview();
  if (!preview || !href.startsWith("/api/")) return href;
  const url = new URL(href, window.location.origin);
  url.searchParams.set(rules.roleQuery, preview.role);
  if (preview.schoolId) url.searchParams.set(rules.schoolQuery, preview.schoolId);
  else url.searchParams.delete(rules.schoolQuery);
  if (preview.allowChanges) url.searchParams.set(rules.editQuery, "1");
  else url.searchParams.delete(rules.editQuery);
  return url.pathname + url.search + url.hash;
}
