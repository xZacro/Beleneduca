import assert from "node:assert/strict";
import { test } from "node:test";
import { assertRestorable, documentTrashDays, isRecoverable, trashFields } from "../fni-document-recovery.mjs";

test("la ventana de recuperacion tiene limite exacto y no habilita eliminaciones antiguas", () => {
  const fields = trashFields("Persona de prueba");
  assert.equal(new Date(fields.restoreUntil) - new Date(fields.deletedAt), documentTrashDays * 86_400_000);
  assert.equal(isRecoverable(fields, new Date(new Date(fields.restoreUntil).getTime() - 1)), true);
  assert.equal(isRecoverable(fields, new Date(fields.restoreUntil)), false);
  assert.equal(isRecoverable({ deletedAt: fields.deletedAt }), false);
  assert.throws(() => assertRestorable({ deletedAt: fields.deletedAt }, fields.deletedAt), { status: 410 });
  assert.throws(() => assertRestorable(fields, "seleccion-anterior"), { status: 409 });
});
