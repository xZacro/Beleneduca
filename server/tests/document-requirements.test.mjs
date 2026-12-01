import assert from "node:assert/strict";
import { test } from "node:test";
import { assertRequirementCurrent, nextRequirementTime, parseDocumentRequirement } from "../fni-document-requirements.mjs";

test("No aplica exige motivo, limite y una version inequívoca del estado", () => {
  assert.throws(() => parseDocumentRequirement({ notApplicable: true, reason: "  ", expectedUpdatedAt: null }), { status: 400 });
  assert.throws(() => parseDocumentRequirement({ notApplicable: true, reason: "x".repeat(1001), expectedUpdatedAt: null }), { status: 400 });
  assert.equal(parseDocumentRequirement({ notApplicable: true, reason: "  No corresponde a este colegio.  ", expectedUpdatedAt: null }).reason, "No corresponde a este colegio.");
  const row = { updatedAt: new Date(Date.now() + 60_000).toISOString() };
  assert.ok(nextRequirementTime(row) > row.updatedAt);
  assert.throws(() => assertRequirementCurrent(row, null), { status: 409 });
});
