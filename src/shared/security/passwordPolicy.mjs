export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_HELP = "Mínimo 12 caracteres. Puedes usar una frase con espacios. Elige una contraseña exclusiva para FNI; los números y símbolos son opcionales.";

// Lista local acotada; nunca se envían contraseñas a servicios externos.
const commonPasswords = new Set([
  "passwordpassword", "passwordpasswordpassword", "contrasenacontrasena",
  "administrador123", "administrador1234", "administrator123", "administrator1234",
  "qwertyuiopasdfgh", "qwertyuiopasdfghjkl", "correcthorsebatterystaple",
  "beleneducabeleneduca", "beleneduca123456", "beleneduca123456789", "fundacionbeleneduca",
  "123456789012345", "1234567890123456", "12345678901234567",
  "123456789012345678", "1234567890123456789", "12345678901234567890",
  "123456789012", "1234567890123", "12345678901234", "password1234", "password12345",
  "contrasena123", "contrasena1234", "qwerty1234567", "qwertyuiop12", "beleneduca12",
]);

export function getNewPasswordError(password) {
  const value = String(password ?? "");
  const length = Array.from(value).length;
  if (length < PASSWORD_MIN_LENGTH) return `La nueva contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (length > PASSWORD_MAX_LENGTH) return "La nueva contraseña debe tener como máximo 128 caracteres.";
  const comparable = value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (!comparable || /^(.)\1+$/u.test(comparable) || commonPasswords.has(comparable) || /^beleneduca(?:19|20)\d{2}$/u.test(comparable)) {
    return "Esta contraseña es demasiado predecible. Elige una frase difícil de adivinar que no uses en otros servicios.";
  }
  return null;
}
