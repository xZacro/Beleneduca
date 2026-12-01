import assert from "node:assert/strict";
import test from "node:test";
import { unzipSync } from "fflate";
import { assertArchiveSize, createDocumentArchive } from "../fni-document-batches.mjs";

test("el paquete evita rutas, nombres reservados y colisiones al extraer en Windows", () => {
  const files = ["../../Acta.pdf", "ACTA.pdf", "Acta.pdf", "NUL.pdf", "reporte\\otro.pdf", "\u0000informe.pdf"];
  const archive = unzipSync(createDocumentArchive(files.map((name, index) => ({ name, buffer: Buffer.from("PDF " + index) }))));
  assert.equal(Object.keys(archive).length, files.length);
  const names = Object.keys(archive);
  assert.equal(new Set(names.map((name) => name.toLowerCase())).size, files.length);
  for (const name of names) {
    assert.ok(!/^[.]|[\\/:*?"<>|\p{Cc}]/u.test(name));
    assert.ok(!/^(NUL|CON|PRN|AUX|COM[1-9]|LPT[1-9])\./i.test(name));
    assert.ok(name.endsWith(".pdf"));
  }
  assert.deepEqual(Object.values(archive).map((bytes) => Buffer.from(bytes).toString()).sort(), files.map((_, index) => "PDF " + index).sort());
});

test("limita el tamaño total antes de construir el paquete", () => {
  assert.doesNotThrow(() => assertArchiveSize(100_000_000));
  assert.throws(() => assertArchiveSize(100_000_001), (error) => error.status === 413);
});
