import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { appendFile, mkdir, open, readFile, stat, writeFile } from "node:fs/promises";
import { replaceFile } from "./fni-atomic-file.mjs";
import path from "node:path";
import { resolveApiDataDir } from "./fni-data-dir.mjs";

export function createAuditProof(directory) {
  const keyPath = path.join(directory, "integrity.key");
  const logPath = path.join(directory, "events.jsonl");
  const checkpointPath = path.join(directory, "checkpoint.json");
  let key;
  let head = "0".repeat(64);
  let initialized = false;
  let queue = Promise.resolve();
  let failureAt = null;
  let entries = 0;
  let knownStat = null;
  const digest = (previous, event) => createHmac("sha256", key).update(previous + "\n" + JSON.stringify(event)).digest("hex");
  const headSignature = (head, count) => createHmac("sha256", key).update(`HEAD:${count}:${head}`).digest("hex");
  async function checkpoint() {
    const temporary = checkpointPath + ".next";
    await writeFile(temporary, JSON.stringify({ head, entries, signature: headSignature(head, entries) }), { mode: 0o600 });
    await replaceFile(temporary, checkpointPath);
  }
  async function init() {
    if (initialized) return;
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const contents = await readFile(logPath, "utf8").catch(error => { if (error.code === "ENOENT") return ""; throw error; });
    try { key = await readFile(keyPath); }
    catch (error) {
      if (error.code !== "ENOENT" || contents) throw new Error("No se puede verificar la copia de auditoría.");
      key = randomBytes(32);
      await writeFile(keyPath, key, { flag: "wx", mode: 0o600 });
      await checkpoint();
    }
    if (key.length !== 32 || contents && !contents.endsWith("\n")) throw new Error("La copia de auditoría está incompleta.");
    head = "0".repeat(64);
    entries = 0;
    const savedHead = JSON.parse(await readFile(checkpointPath, "utf8"));
    if (!Number.isSafeInteger(savedHead.entries) || savedHead.entries < 0 || savedHead.signature !== headSignature(savedHead.head, savedHead.entries)) throw new Error("No se puede verificar el cierre del historial de auditoría.");
    let checkpointSeen = savedHead.entries === 0 && savedHead.head === head;
    for (const line of contents.split("\n").filter(Boolean)) {
      const entry = JSON.parse(line);
      const expected = digest(head, entry.event);
      if (entry.previous !== head || typeof entry.signature !== "string" || !/^[a-f0-9]{64}$/.test(entry.signature) || !timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(entry.signature, "hex"))) throw new Error("La copia de auditoría presenta cambios no verificables.");
      head = expected;
      entries++;
      if (entries === savedHead.entries && head === savedHead.head) checkpointSeen = true;
    }
    if (!checkpointSeen) throw new Error("Faltan registros de la copia de auditoría.");
    if (entries !== savedHead.entries) await checkpoint();
    knownStat = await stat(logPath, { bigint: true }).catch(error => { if (error.code === "ENOENT" && entries === 0) return null; throw error; });
    initialized = true;
  }
  function append(event) {
    const next = queue.then(async () => {
      if (initialized && knownStat) {
        const current = await stat(logPath, { bigint: true });
        if (current.size !== knownStat.size || current.mtimeNs !== knownStat.mtimeNs) initialized = false;
      }
      await init();
      const signature = digest(head, event);
      await appendFile(logPath, JSON.stringify({ previous: head, event, signature }) + "\n", { mode: 0o600 });
      const handle = await open(logPath, "r+");
      try { await handle.sync(); } finally { await handle.close(); }
      head = signature;
      entries++;
      await checkpoint();
      knownStat = await stat(logPath, { bigint: true });
      failureAt = null;
    });
    queue = next.catch(() => { failureAt = new Date().toISOString(); initialized = false; });
    return next;
  }
  return { init, append, status: () => ({ localIntegrity: initialized && !failureAt, failureAt, protectedEntries: entries, externalBackupVerified: false }) };
}

const proof = createAuditProof(path.join(resolveApiDataDir(), "audit-proof"));
export const initAuditProof = () => proof.init();
export const appendAuditProof = event => proof.append(event);
export const auditProofStatus = () => proof.status();
