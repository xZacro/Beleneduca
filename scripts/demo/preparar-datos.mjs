import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { demoRoot, historyCycle, loginDemo, post, uploadDemo, ensureLink } from "./cliente-demo.mjs";

export async function prepareDemoData() {
  const marker = path.join(demoRoot, "estado-demo.json");
  const existing = await readFile(marker, "utf8").then(JSON.parse).catch(error => { if (error.code === "ENOENT") return null; throw error; });
  if (existing?.prepared) return existing;
  const client = await loginDemo();
  const cycles = await client.json("/api/cycles");
  if (!cycles.some(cycle => cycle.id === historyCycle)) await client.json("/api/management/cycles", post({ id: historyCycle, name: "Ciclo 2025 (demostración)" }), 201);
  const old = await uploadDemo(client, "Resolución de ejemplo CACE.pdf", { category: "reconocimiento-oficial" });
  await ensureLink(client, old, "infraestructura-001", historyCycle);
  const current = await uploadDemo(client, "Resolución de ejemplo CACE actualizada.pdf", { category: "reconocimiento-oficial", supersedesId: old.id });
  const historical = await ensureLink(client, current, "infraestructura-001", historyCycle);
  await ensureLink(client, current);
  await ensureLink(client, current, "infraestructura-002");
  const first = await uploadDemo(client, "Anexo de infraestructura 2026.pdf");
  const second = await uploadDemo(client, "Informe complementario 2026.pdf");
  const other = await uploadDemo(client, "Resolución de ejemplo CCOC.pdf", { schoolId: "sch_3", category: "reconocimiento-oficial" });
  const trashed = await uploadDemo(client, "Documento para recuperar.pdf", { indicatorId: "infraestructura-003" });
  const deleted = await client.request("/api/fni/documents/" + trashed.id, { method: "DELETE" });
  if (![204, 404].includes(deleted.status)) throw new Error("No se pudo preparar el ejemplo de Papelera.");
  const refreshed = await client.json("/api/cycles");
  if (!refreshed.find(cycle => cycle.id === historyCycle)?.isClosed) await client.json(`/api/management/cycles/${historyCycle}/close`, { method: "POST" });
  const state = { prepared: true, preparedAt: new Date().toISOString(), schema: 1, schoolId: "sch_1", cycleId: "2026", historyCycle, old, current, historical, first, second, other, trashed };
  await writeFile(marker, JSON.stringify(state, null, 2) + "\n");
  return state;
}
