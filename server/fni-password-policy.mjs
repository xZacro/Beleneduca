import { getNewPasswordError } from "../src/shared/security/passwordPolicy.mjs";

export class PasswordPolicyError extends Error {
  constructor(message) {
    super(message);
    this.name = "PasswordPolicyError";
  }
}

export function assertNewPassword(password) {
  if (typeof password !== "string") throw new PasswordPolicyError("La nueva contraseña debe enviarse como texto.");
  const problem = getNewPasswordError(password);
  if (problem) throw new PasswordPolicyError(problem);
  return password;
}
