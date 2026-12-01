import assert from "node:assert/strict";
import { access, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { before, describe, test } from "node:test";

export function registerDocumentRecoveryCases({ loginAs, readJson, getBaseUrl, getDataDir, storageMode }) {
  describe("papelera y recuperacion de documentos", { concurrency: 1 }, () => {
    let school, foreign, foundation, platform, permanent, historicalUse;
    const cycleId = "2090";
    const closedCycle = "2089";
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF");
    const post = (value) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) });
    const scope = `?schoolId=sch_1&cycleId=${cycleId}&indicatorId=infraestructura-001`;
    const filePath = (id) => path.join(getDataDir(), "documents", "evidence", id + ".pdf");
    const trash = async (client = foundation) => {
      const response = await client.request("/api/fni/documents/trash?schoolId=sch_1");
      assert.equal(response.status, 200);
      return readJson(response);
    };
    const restore = (client, item) => client.request("/api/fni/documents/restore", post({ id: item.id, kind: item.kind, deletedAt: item.deletedAt }));
    const erase = async (file, client = school) => {
      assert.equal((await client.request(`/api/fni/documents/${file.id}`, { method: "DELETE" })).status, 204);
      return (await trash(client)).items.find((row) => row.id === file.id);
    };
    async function upload(name, options = {}) {
      const form = new FormData();
      form.set("file", new Blob([pdf], { type: "application/pdf" }), name);
      if (options.replaceId) form.set("replaceDocumentId", options.replaceId);
      if (options.uploadKey) form.set("uploadKey", options.uploadKey);
      if (options.permanent) form.set("category", "reconocimiento-oficial");
      if (options.supersedesId) form.set("supersedesId", options.supersedesId);
      const response = await (options.permanent ? foundation : school).request(options.permanent ? "/api/fni/permanent-documents?schoolId=sch_1" : "/api/fni/documents/upload" + scope, { method: "POST", body: form });
      assert.equal(response.status, 200, await response.clone().text());
      return readJson(response);
    }
    async function retirePermanent(document) {
      const preview = await foundation.request("/api/fni/permanent-documents/delete-preview?schoolId=sch_1", post({ documentIds: [document.id] }));
      assert.equal(preview.status, 200);
      const plan = await readJson(preview);
      assert.equal((await foundation.request("/api/fni/permanent-documents/delete-selected?schoolId=sch_1", post({ documentIds: [document.id], token: plan.token }))).status, 200);
      return (await trash()).items.find((row) => row.id === document.id);
    }
    before(async () => {
      school = await loginAs("ppontillo@beleneduca.cl");
      foreign = await loginAs("romina.correa@beleneduca.cl");
      foundation = await loginAs("pedro.letelier@beleneduca.cl");
      platform = await loginAs("ebravo@outlook.cl");
      for (const id of [cycleId, closedCycle]) assert.equal((await foundation.request("/api/management/cycles", post({ id, name: `Ciclo recuperación ${id}` }))).status, 201);
    });

    test("oculta los PDF eliminados, muestra contexto y restaura los bytes con permisos", async () => {
      const file = await upload("PDF para recuperar ñ.pdf");
      const item = await erase(file);
      assert.ok(item);
      assert.equal(item.kind, "evidence");
      assert.equal(item.cycleId, cycleId);
      assert.equal(item.canRestore, true);
      assert.equal(item.name, file.name);
      assert.ok(item.deletedByName.length > 0);
      assert.equal(new Date(item.restoreUntil) - new Date(item.deletedAt), (await trash()).retentionDays * 86_400_000);
      await access(filePath(file.id));
      assert.equal((await school.request(file.downloadUrl)).status, 404);
      assert.equal((await school.request("/api/fni/documents/batch-download", post({ documents: [{ id: file.id, kind: "evidence" }] }))).status, 404);
      assert.equal((await fetch(getBaseUrl() + "/api/fni/documents/trash?schoolId=sch_1")).status, 401);
      assert.equal((await foreign.request("/api/fni/documents/trash?schoolId=sch_1")).status, 403);
      assert.equal((await restore(foreign, item)).status, 403);
      assert.equal((await restore(school, item)).status, 200);
      assert.deepEqual(Buffer.from(await (await school.request(file.downloadUrl)).arrayBuffer()), pdf);
      assert.ok(!(await trash()).items.some((row) => row.id === file.id));
    });

    test("la restauracion concurrente no duplica archivos y rechaza una eliminacion anterior", async () => {
      const file = await upload("Recuperación concurrente.pdf", { uploadKey: "recovery-concurrent" });
      const item = await erase(file);
      const results = await Promise.all([restore(school, item), restore(school, item)]);
      assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);
      const workspace = await readJson(await school.request(`/api/fni/workspace?schoolId=sch_1&cycleId=${cycleId}`));
      assert.equal(workspace.responses["infraestructura-001"].files.filter((row) => row.id === file.id).length, 1);
      await erase(file);
      assert.equal((await restore(school, item)).status, 409);
      const retry = new FormData();
      retry.set("file", new Blob([pdf], { type: "application/pdf" }), file.name);
      retry.set("uploadKey", "recovery-concurrent");
      assert.equal((await school.request("/api/fni/documents/upload" + scope, { method: "POST", body: retry })).status, 409);
      const events = await readJson(await platform.request("/api/admin/audit"));
      assert.equal(events.filter((event) => event.meta?.action === "DOCUMENT_RESTORED" && event.meta.documentId === file.id).length, 1);
    });

    test("restaurar respeta envio y cierre posteriores al borrado", async () => {
      const file = await upload("PDF con ciclo protegido.pdf");
      const item = await erase(file);
      const submission = (status) => ({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submission: { status } }) });
      assert.equal((await school.request(`/api/fni/workspace/submission?schoolId=sch_1&cycleId=${cycleId}`, submission("enviado"))).status, 204);
      assert.equal((await restore(school, item)).status, 409);
      assert.equal((await trash(school)).items.find((row) => row.id === file.id).canRestore, false);
      assert.equal((await foundation.request(`/api/management/cycles/${cycleId}/close`, { method: "POST" })).status, 200);
      assert.equal((await restore(foundation, item)).status, 409);
      assert.equal((await trash()).items.find((row) => row.id === file.id).canRestore, false);
      assert.equal((await platform.request(`/api/management/cycles/${cycleId}/reopen`, post({ reason: "Reapertura para completar prueba aislada" }))).status, 200);
      assert.equal((await foundation.request(`/api/fni/workspace/submission?schoolId=sch_1&cycleId=${cycleId}`, submission("borrador"))).status, 204);
      assert.equal((await restore(school, item)).status, 200);
    });

    test("recupera biblioteca y versiones conservando evidencia cerrada sin reponer vinculos abiertos", async () => {
      const previous = await upload("Anterior para recuperar.pdf", { permanent: true });
      permanent = await upload("Permanente para recuperar.pdf", { permanent: true, supersedesId: previous.id });
      for (const id of [cycleId, closedCycle]) {
        const result = await readJson(await foundation.request(`/api/fni/documents/link-permanent?schoolId=sch_1&cycleId=${id}&indicatorId=infraestructura-001`, post({ documentId: permanent.id })));
        if (id === closedCycle) historicalUse = result.files.find((row) => row.permanentDocumentId === permanent.id);
      }
      assert.equal((await foundation.request(`/api/management/cycles/${closedCycle}/close`, { method: "POST" })).status, 200);
      const item = await retirePermanent(permanent);
      assert.ok(!(await trash(school)).items.some((row) => row.id === permanent.id));
      assert.equal((await restore(school, item)).status, 403);
      assert.equal((await restore(foreign, item)).status, 403);
      assert.equal((await restore(foundation, item)).status, 200);
      assert.deepEqual(Buffer.from(await (await school.request(historicalUse.downloadUrl)).arrayBuffer()), pdf);
      assert.deepEqual(Buffer.from(await (await school.request(permanent.downloadUrl)).arrayBuffer()), pdf);
      const workspace = await readJson(await school.request(`/api/fni/workspace?schoolId=sch_1&cycleId=${cycleId}`));
      assert.ok(!workspace.responses["infraestructura-001"].files.some((row) => row.permanentDocumentId === permanent.id));
      const older = await retirePermanent(previous);
      assert.equal(older.isCurrent, false);
      assert.equal((await restore(foundation, older)).status, 200);
      const library = await readJson(await school.request("/api/fni/permanent-documents?schoolId=sch_1"));
      assert.equal(library.find((row) => row.id === previous.id).isCurrent, false);
    });

    test("reemplazar y eliminar en lote conserva originales recuperables sin sustituir otros PDF", async () => {
      const original = await upload("Original reemplazado.pdf");
      const replacement = await upload("Reemplazo actual.pdf", { replaceId: original.id });
      const other = await upload("Otro del lote.pdf");
      assert.ok((await trash()).items.some((row) => row.id === original.id));
      const response = await school.request(`/api/fni/documents/batch-delete?schoolId=sch_1&cycleId=${cycleId}`, post({ documentIds: [replacement.id, other.id] }));
      assert.equal(response.status, 200);
      const items = (await trash(school)).items;
      for (const file of [original, replacement, other]) {
        assert.ok(items.some((row) => row.id === file.id));
        assert.equal((await restore(school, items.find((row) => row.id === file.id))).status, 200);
      }
      const workspace = await readJson(await school.request(`/api/fni/workspace?schoolId=sch_1&cycleId=${cycleId}`));
      for (const file of [original, replacement, other]) assert.ok(workspace.responses["infraestructura-001"].files.some((row) => row.id === file.id));
    });

    test("un archivo ausente no se restaura ni desaparece de la papelera", async () => {
      const file = await upload("Restauración con archivo ausente.pdf");
      const item = await erase(file);
      const original = await readFile(filePath(file.id));
      await unlink(filePath(file.id));
      assert.equal((await restore(school, item)).status, 409);
      assert.ok((await trash()).items.some((row) => row.id === file.id));
      await writeFile(filePath(file.id), original);
      assert.equal((await restore(school, item)).status, 200);
    });

    test("el vencimiento limpia sin recuperar archivos antiguos y mantiene PDF historicos", async () => {
      const file = await upload("PDF que vencerá.pdf");
      const item = await erase(file);
      const permanentItem = await retirePermanent(permanent);
      const unused = await upload("Permanente que vencerá sin usos.pdf", { permanent: true });
      await retirePermanent(unused);
      const oldDir = process.env.FNI_API_DATA_DIR;
      process.env.FNI_API_DATA_DIR = getDataDir();
      const module = await import(storageMode === "prisma" ? "../fni-storage-prisma.mjs" : "../fni-storage-json.mjs");
      const provider = storageMode === "prisma" ? module.createPrismaStorage() : module.createJsonStorage();
      const future = new Date(Date.now() + 366 * 86_400_000);
      try {
        await assert.rejects(provider.purgeExpiredTrash(async () => { throw new Error("Corte ficticio de limpieza"); }, future), /Corte ficticio/);
        await access(filePath(file.id));
        await provider.purgeExpiredTrash(async (row, kind, referenced) => {
          if (referenced || row.legacyStorageKey) return;
          await unlink(filePath(row.id)).catch((error) => { if (error.code !== "ENOENT") throw error; });
        }, future);
        await assert.rejects(access(filePath(file.id)), { code: "ENOENT" });
        await assert.rejects(access(filePath(unused.id)), { code: "ENOENT" });
        await access(filePath(permanent.id));
        assert.equal((await restore(school, item)).status, 410);
        assert.equal((await restore(foundation, permanentItem)).status, 410);
        assert.ok(!(await trash()).items.some((row) => [file.id, permanent.id, unused.id].includes(row.id)));
        assert.deepEqual(Buffer.from(await (await school.request(historicalUse.downloadUrl)).arrayBuffer()), pdf);
      } finally {
        await provider.close();
        if (oldDir === undefined) delete process.env.FNI_API_DATA_DIR; else process.env.FNI_API_DATA_DIR = oldDir;
      }
    });
  });
}
