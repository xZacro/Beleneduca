import assert from "node:assert/strict";
import test from "node:test";
import { addPdfUploads, runPdfUploadQueue } from "../../src/shared/fni/pdfUploadQueue.mjs";

const file = (name, size = 100, lastModified = 1) => ({ name, size, type: "application/pdf", lastModified });
let sequence = 0;
const add = (current, files) => addPdfUploads(current, files, () => `key-${++sequence}`, value => value.size === 0 ? "Archivo vacío" : "");
function observer(patch = {}) {
  return { onProgress: () => {}, onUploaded: () => {}, shouldStop: () => false, stopOnError: () => false, formatError: cause => cause.message, ...patch };
}

test("selección acumulativa: evita repetir el mismo archivo sin confundir nombres iguales", () => {
  const first = add([], [file("Matrícula.pdf")]);
  const next = add(first.items, [file("Matrícula.pdf"), file("Matrícula.pdf", 200), file("Anexo.pdf")]);
  assert.equal(next.repeated, 1);
  assert.equal(next.items.length, 3);
  assert.equal(next.items[0].uploadKey, first.items[0].uploadKey);
  assert.notEqual(next.items[0].uploadKey, next.items[1].uploadKey);
});

test("los límites rechazan el grupo nuevo conservando la selección previa", () => {
  const current = add([], [file("Conservar.pdf")]).items;
  const many = add(current, Array.from({ length: 100 }, (_, i) => file(`${i}.pdf`)));
  assert.match(many.error, /100 archivos/);
  assert.equal(many.items, current);
  assert.match(add(current, [file("Grande.pdf", 100_000_000)]).error, /100 MB/);
  assert.equal(add([], [file("Exacto.pdf", 100_000_000)]).error, "");
});

test("cada PDF se carga en secuencia y los inválidos quedan fuera de las peticiones", async () => {
  const entries = add([], [file("A.pdf"), file("Vacío.pdf", 0), file("B.pdf")]).items;
  const calls = []; const changes = []; let inFlight = false;
  const done = await runPdfUploadQueue(entries, async item => {
    assert.equal(inFlight, false); inFlight = true;
    calls.push(item.file.name); await Promise.resolve(); inFlight = false;
    return { name: item.file.name };
  }, observer({ onProgress: items => changes.push(items.map(item => item.status)) }));
  assert.deepEqual(calls, ["A.pdf", "B.pdf"]);
  assert.deepEqual(done.map(item => item.status), ["uploaded", "invalid", "uploaded"]);
  assert.ok(changes.some(states => states.includes("uploading")));
  assert.deepEqual(entries.map(item => item.status), ["pending", "invalid", "pending"]);
});

test("reintentar una respuesta perdida conserva la clave y no vuelve a subir los confirmados", async () => {
  const entries = add([], [file("A.pdf"), file("B.pdf"), file("C.pdf")]).items;
  const stored = new Map(); const calls = []; let loseResponse = true;
  const upload = async item => {
    calls.push(item.uploadKey);
    if (!stored.has(item.uploadKey)) stored.set(item.uploadKey, { id: stored.size + 1 });
    if (item.file.name === "B.pdf" && loseResponse) { loseResponse = false; throw new Error("Respuesta perdida"); }
    return stored.get(item.uploadKey);
  };
  const partial = await runPdfUploadQueue(entries, upload, observer());
  assert.deepEqual(partial.map(item => item.status), ["uploaded", "failed", "uploaded"]);
  const done = await runPdfUploadQueue(partial, upload, observer());
  assert.ok(done.every(item => item.status === "uploaded"));
  assert.equal(stored.size, 3);
  assert.deepEqual(calls, [...entries.map(item => item.uploadKey), entries[1].uploadKey]);
});

test("detener completa el PDF en curso y permite continuar con los pendientes", async () => {
  const entries = add([], [file("A.pdf"), file("B.pdf")]).items;
  let stop = false;
  const partial = await runPdfUploadQueue(entries, async () => { stop = true; return {}; }, observer({ shouldStop: () => stop }));
  assert.deepEqual(partial.map(item => item.status), ["uploaded", "pending"]);
  const resumed = [];
  const done = await runPdfUploadQueue(partial, async item => { resumed.push(item.file.name); return {}; }, observer());
  assert.deepEqual(resumed, ["B.pdf"]);
  assert.ok(done.every(item => item.status === "uploaded"));
});

test("un rechazo de permisos detiene el grupo sin generar una petición por cada pendiente", async () => {
  const entries = add([], [file("A.pdf"), file("B.pdf")]).items;
  let calls = 0;
  const result = await runPdfUploadQueue(entries, async () => { calls++; throw Object.assign(new Error("Sin permisos"), { status: 403 }); }, observer({ stopOnError: cause => cause.status === 403 }));
  assert.equal(calls, 1);
  assert.deepEqual(result.map(item => item.status), ["failed", "pending"]);
  assert.equal(result[0].error, "Sin permisos");
});
