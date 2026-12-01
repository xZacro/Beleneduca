import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import fs from "node:fs";
import { access, copyFile, mkdir, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { root, demoRoot, dataDir, baseUrl, checkDemoServer } from "./cliente-demo.mjs";
import { prepareDemoData } from "./preparar-datos.mjs";

async function fingerprint(directory) {
  const hash = createHash("sha256");
  async function walk(dir) {
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const filename = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(filename);
      else { hash.update(path.relative(directory, filename)); hash.update(await readFile(filename)); }
    }
  }
  await walk(directory);
  return hash.digest("hex");
}

async function runBuild() {
  console.log("Preparando las pantallas. La primera vez puede tardar un momento…");
  const child = spawn(process.execPath, ["node_modules/typescript/bin/tsc", "-b"], { cwd: root, windowsHide: true, stdio: "inherit" });
  if (await new Promise((resolve, reject) => { child.once("error", reject); child.once("exit", resolve); }) !== 0) throw new Error("No se pudieron preparar las pantallas.");
  const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "build"], { cwd: root, windowsHide: true, stdio: "inherit", env: { ...process.env, VITE_API_BASE: "/api", VITE_DEV_API_FALLBACK_ORIGIN: "" } });
  if (await new Promise((resolve, reject) => { vite.once("error", reject); vite.once("exit", resolve); }) !== 0) throw new Error("No se pudieron preparar las pantallas.");
}

async function portFree() {
  const probe = createServer();
  await new Promise((resolve, reject) => { probe.once("error", reject); probe.listen(4318, "127.0.0.1", resolve); });
  await new Promise(resolve => probe.close(resolve));
}

async function main() {
  await access(path.join(root, "node_modules/vite/bin/vite.js"));
  await mkdir(demoRoot, { recursive: true });
  if (!(await realpath(demoRoot)).startsWith((await realpath(root)) + path.sep)) throw new Error("La carpeta de demostración debe estar dentro del proyecto.");
  await mkdir(path.join(demoRoot, "archivos"), { recursive: true });
  await mkdir(dataDir, { recursive: true });
  const sourceHash = createHash("sha256").update("demo-api-relative-v1").update(await fingerprint(path.join(root, "src"))).update(await readFile(path.join(root, "package-lock.json"))).update(await readFile(path.join(root, "vite.config.ts"))).digest("hex");
  const stampPath = path.join(demoRoot, "pantallas.json");
  const previous = await readFile(stampPath, "utf8").then(JSON.parse).catch(() => ({}));
  const indexHash = await readFile(path.join(root, "dist/index.html")).then(bytes => createHash("sha256").update(bytes).digest("hex"), () => "");
  if (!indexHash || previous.sourceHash !== sourceHash || previous.indexHash !== indexHash) {
    await runBuild();
    await writeFile(stampPath, JSON.stringify({ sourceHash, indexHash: createHash("sha256").update(await readFile(path.join(root, "dist/index.html"))).digest("hex") }));
  }
  for (const entry of await readdir(path.join(root, "scripts/demo/ejemplos"))) {
    const target = path.join(demoRoot, "archivos", entry);
    if (entry.endsWith(".pdf") && !(await access(target).then(() => true, () => false))) await copyFile(path.join(root, "scripts/demo/ejemplos", entry), target);
  }
  for (const entry of ["Guia de demostracion FNI.pdf", "Observaciones.md", "Publicacion despues de aprobar.md"]) {
    const target = path.join(demoRoot, entry);
    if (!(await access(target).then(() => true, () => false))) await copyFile(path.join(root, "scripts/demo/material", entry), target);
  }
  let running = await checkDemoServer().then(() => true, () => false);
  if (!running) {
    await portFree();
    console.log("Abriendo la demostración local…");
    const out = fs.openSync(path.join(demoRoot, "servidor.log"), "a");
    const err = fs.openSync(path.join(demoRoot, "servidor-error.log"), "a");
    const child = spawn(process.execPath, ["server/api-server.mjs"], { cwd: root, detached: true, windowsHide: true, stdio: ["ignore", out, err], env: { ...process.env, NODE_ENV: "development", FNI_DEMO_MODE: "true", FNI_DEMO_PROFILE_EDIT: "true", FNI_API_HOST: "127.0.0.1", FNI_API_PORT: "4318", FNI_API_STORAGE: "json", FNI_API_DATA_DIR: dataDir, FNI_SERVE_STATIC: "true", FNI_STATIC_DIR: path.join(root, "dist"), FNI_SMTP_HOST: "", FNI_SMTP_USER: "", FNI_SMTP_PASSWORD: "" } });
    await new Promise((resolve, reject) => { child.once("spawn", resolve); child.once("error", reject); });
    child.unref(); fs.closeSync(out); fs.closeSync(err);
    await writeFile(path.join(demoRoot, "servidor.pid"), String(child.pid));
    for (let attempt = 0; attempt < 40; attempt++) {
      running = await checkDemoServer().then(() => true, () => false);
      if (running) break;
      await delay(250);
    }
    if (!running) throw new Error("El servidor no respondió. Revisa demo-local/servidor-error.log.");
  }
  console.log("Comprobando los documentos de ejemplo…");
  await prepareDemoData();
  await writeFile(path.join(demoRoot, "ACCESO_DEMO.txt"), `FNI - DEMOSTRACION LOCAL\n\nAbrir: ${baseUrl}/foundation/documents\n\nCuenta para cargar, eliminar y recuperar:\nCorreo: ebravo@outlook.cl\nClave local: demo\n\nEsta clave corresponde exclusivamente a la copia de prueba. No cambia tu acceso en la web publicada.\n\nVer otro perfil comienza en solo lectura. Para probar formularios y documentos, marca Permitir cambios en esta demo antes de Abrir vista. Se respetan los permisos del perfil y del colegio elegido; los cambios quedan a tu nombre. Para salir usa Cambiar vista y desmarca la opción, o Volver a mi perfil. Las cuentas y contraseñas no se modifican desde otra vista.\n\nPDF para cargar: carpeta archivos. Los documentos y respuestas son ficticios; se conservan nombres de colegios como referencia.\n\nAl cerrar el navegador puedes volver a abrir el acceso. Si reinicias el computador, vuelve a pulsar Abrir FNI demo.cmd. Los ensayos se conservan.\n`);
  console.log(`\nFNI está lista: ${baseUrl}/foundation/documents\nGuía y archivos: ${demoRoot}\nLas observaciones guardadas y los ensayos anteriores se conservan.`);
}

main().catch(error => { console.error("No se pudo abrir FNI:", error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
