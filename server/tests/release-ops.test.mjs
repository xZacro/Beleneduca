import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "/bin/bash";
const revision = "a".repeat(40);
const shellPath = value => process.platform === "win32" ? value.replace(/^([a-z]):/iu, (_, drive) => `/${drive.toLowerCase()}`).replaceAll("\\", "/") : value;

async function exercise(failure = "", checkOnly = false) {
  const temporaryRoot = path.join(root, "node_modules", ".tmp");
  await mkdir(temporaryRoot, { recursive: true });
  const fixture = await mkdtemp(path.join(temporaryRoot, "fni-release-script-"));
  assert.ok(fixture.startsWith(temporaryRoot + path.sep));
  try {
    const bin = path.join(fixture, "bin");
    const ops = path.join(fixture, "scripts", "ops");
    const files = path.join(fixture, "original-data");
    await Promise.all([mkdir(bin), mkdir(ops, { recursive: true }), mkdir(files)]);
    await writeFile(path.join(files, "evidencia.pdf"), "PDF ficticio: conservar exactamente");
    await writeFile(path.join(files, "audit-proof-ficticio.txt"), "cierre de prueba");
    await writeFile(path.join(fixture, "docker-compose.prod.yml"), "services: {}\n");
    await writeFile(path.join(fixture, "Dockerfile"), "FROM node:22-alpine\n");
    await copyFile(path.join(root, "scripts/ops/publicar-version.sh"), path.join(ops, "publicar-version.sh"));
    await writeFile(path.join(bin, "git"), `#!/usr/bin/env bash
case "$1" in
  rev-parse) printf '%s\\n' '${revision}' ;;
  status) exit 0 ;;
  *) exit 90 ;;
esac
`);
    await writeFile(path.join(bin, "flock"), "#!/usr/bin/env bash\nexit 0\n");
    await writeFile(path.join(bin, "docker"), `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$FNI_TEST_RELEASE_LOG"
case "$*" in
  *"version"|*"config --quiet") exit 0 ;;
  *"ps --status running -q app") printf 'app-anterior\\n' ;;
  *"ps --status running -q postgres") printf 'postgres-prueba\\n' ;;
  *"process.env.FNI_API_STORAGE"*) printf prisma ;;
  "inspect --format"*) printf 'sha256:imagen-anterior\\n' ;;
  "image tag"*) exit 0 ;;
  *"build app seed") [[ "$FNI_TEST_RELEASE_FAILURE" != build ]] ;;
  *"stop app"|"start app-anterior") exit 0 ;;
  *"pg_dump"*) [[ "$FNI_TEST_RELEASE_FAILURE" != backup ]] || exit 71; printf 'respaldo SQL ficticio\\n' ;;
  *"pg_restore --list") cat >/dev/null; printf 'indice ficticio\\n' ;;
  *"tar -C /app/server/.data"*) tar -czf - -C "$FNI_TEST_RELEASE_DATA" . ;;
  *"seed npm run db:deploy") [[ "$FNI_TEST_RELEASE_FAILURE" != migrate ]] ;;
  *"up -d --no-deps app") exit 0 ;;
  *"/api/ready"*) [[ "$FNI_TEST_RELEASE_FAILURE" != ready ]] ;;
  *) printf 'Comando inesperado en la prueba\\n' >&2; exit 91 ;;
esac
`);
    await Promise.all([chmod(path.join(bin, "git"), 0o755), chmod(path.join(bin, "docker"), 0o755), chmod(path.join(bin, "flock"), 0o755)]);
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== "path"));
    env.PATH = `${bin}${path.delimiter}${process.env.PATH ?? process.env.Path ?? ""}`;
    env.FNI_TEST_RELEASE_LOG = shellPath(path.join(fixture, "commands.log"));
    env.FNI_TEST_RELEASE_DATA = shellPath(files);
    env.FNI_TEST_RELEASE_FAILURE = failure;
    env.FNI_TEST_RELEASE_BIN = shellPath(bin);
    const result = spawnSync(bash, ["--noprofile", "--norc", "-c", 'export PATH="$FNI_TEST_RELEASE_BIN:$PATH"; source "$@"', "fni-release-test", shellPath(path.join(ops, "publicar-version.sh")), ...(checkOnly ? ["--check"] : []), revision], { cwd: fixture, env, encoding: "utf8", timeout: 20000, windowsHide: true });
    assert.equal(result.error, undefined, result.error?.message);
    const commands = await readFile(path.join(fixture, "commands.log"), "utf8").catch(() => {
      throw new Error(`No se inició la prueba de publicación: ${result.stdout}${result.stderr}`);
    });
    assert.equal(await readFile(path.join(files, "evidencia.pdf"), "utf8"), "PDF ficticio: conservar exactamente");
    return { status: result.status, commands, output: result.stdout + result.stderr, fixture };
  } finally {
    assert.ok(path.resolve(fixture).startsWith(path.resolve(temporaryRoot) + path.sep));
    await rm(fixture, { recursive: true, force: true });
  }
}

const options = { skip: !existsSync(bash) };
test("publicación: comprobar previamente no construye, pausa, migra ni inicia contenedores", options, async () => {
  const result = await exercise("", true);
  assert.equal(result.status, 0, result.output);
  assert.doesNotMatch(result.commands, /build app seed|stop app|pg_dump|db:deploy|up -d/u);
});

test("publicación: una construcción fallida conserva la versión en ejecución", options, async () => {
  const result = await exercise("build");
  assert.notEqual(result.status, 0, result.output);
  assert.doesNotMatch(result.commands, /stop app|pg_dump|db:deploy|up -d/u);
});

test("publicación: si el respaldo falla, se reabre el contenedor anterior sin migrar", options, async () => {
  const result = await exercise("backup");
  assert.notEqual(result.status, 0, result.output);
  assert.match(result.commands, /stop app[\s\S]*pg_dump[\s\S]*start app-anterior/u, result.output);
  assert.doesNotMatch(result.commands, /db:deploy|up -d/u);
});

test("publicación: no se publica una migración fallida ni se revierte la base automáticamente", options, async () => {
  const result = await exercise("migrate");
  assert.notEqual(result.status, 0, result.output);
  assert.match(result.commands, /pg_dump[\s\S]*pg_restore --list[\s\S]*tar -C \/app\/server\/\.data[\s\S]*db:deploy/u);
  assert.doesNotMatch(result.commands, /up -d|start app-anterior|db:seed|down|--clean/u);
});

test("publicación: respalda antes de migrar y comprueba la versión sin semillas ni borrado de volúmenes", options, async () => {
  const result = await exercise();
  assert.equal(result.status, 0, result.output);
  assert.match(result.commands, /build app seed[\s\S]*stop app[\s\S]*pg_dump[\s\S]*pg_restore --list[\s\S]*db:deploy[\s\S]*up -d[\s\S]*\/api\/ready/u);
  assert.doesNotMatch(result.commands, /db:seed|down|volume rm|--clean/u);
});

test("publicación: una versión que no responde queda detenida para revisar el respaldo", options, async () => {
  const result = await exercise("ready");
  assert.notEqual(result.status, 0, result.output);
  assert.match(result.commands, /up -d[\s\S]*\/api\/ready[\s\S]*stop app/u, result.output);
  assert.doesNotMatch(result.commands, /start app-anterior|db:seed|down/u);
});
