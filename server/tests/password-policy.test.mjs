import test from "node:test";
import assert from "node:assert/strict";
import { getNewPasswordError } from "../../src/shared/security/passwordPolicy.mjs";
import { hashPassword, verifyPassword } from "../fni-passwords.mjs";

test("las contraseñas nuevas admiten frases sin reglas de composición y tienen límites de 12 a 128 puntos de código", () => {
  assert.ok(getNewPasswordError("demo"));
  assert.match(getNewPasswordError("b9X2k7m4P6r"), /al menos 12 caracteres/u);
  assert.equal(getNewPasswordError("b9X2k7m4P6r8"), null);
  assert.equal(getNewPasswordError("nube faroles"), null);
  assert.equal(getNewPasswordError("lalluviasobremicasa"), null);
  assert.equal(getNewPasswordError("Dos caminos bajo la lluvia"), null);
  assert.equal(getNewPasswordError("av".repeat(64)), null);
  assert.ok(getNewPasswordError("av".repeat(64) + "z"));
  assert.ok(getNewPasswordError("🧭a🦊b🪴c🌻d🦋e🌈"));
  assert.equal(getNewPasswordError("🧭a🦊b🪴c🌻d🦋e🌈f"), null);
});

test("se rechazan contraseñas obvias y variantes locales sin consultar servicios externos", () => {
  for (const value of ["               ", "aaaaaaaaaaaaaaaa", "123456789012", "password1234", "contraseña123", "123456789012345", "Password-Password!", "Belén Educa 2026!", "Fundación Belén Educa"]) {
    assert.ok(getNewPasswordError(value));
  }
});

test("los espacios y caracteres Unicode se conservan al guardar y verificar; las claves existentes siguen siendo válidas", () => {
  const value = "  Té de otoño con piñón  ";
  assert.equal(getNewPasswordError(value), null);
  const hash = hashPassword(value);
  assert.equal(verifyPassword(value, hash), true);
  assert.equal(verifyPassword(value.trim(), hash), false);
  assert.equal(verifyPassword("demo", hashPassword("demo")), true);
});
