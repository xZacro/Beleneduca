import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "/bin/bash";
const shellPath = value => process.platform === "win32" ? value.replace(/^([a-z]):/iu, (_, drive) => `/${drive.toLowerCase()}`).replaceAll("\\", "/") : value;
const secret = " Té azul 7! ";

async function exercise({ confirmation = secret, failure = "" } = {}) {
  const temporaryRoot = path.join(root, "node_modules/.tmp");
  await mkdir(temporaryRoot, { recursive: true });
  const fixture = await mkdtemp(path.join(temporaryRoot, "fni-console-wrapper-"));
  assert.ok(fixture.startsWith(temporaryRoot + path.sep));
  try {
    const bin = path.join(fixture, "bin");
    await Promise.all([mkdir(bin), mkdir(path.join(fixture, "scripts/ops"), { recursive: true }), mkdir(path.join(fixture, "server")), mkdir(path.join(fixture, "src/shared/security"), { recursive: true })]);
    await copyFile(path.join(root, "scripts/ops/recuperar-acceso.sh"), path.join(fixture, "scripts/ops/recuperar-acceso.sh"));
    await writeFile(path.join(fixture, "server/recuperar-acceso.mjs"), "// Archivo ficticio\n");
    await writeFile(path.join(fixture, "src/shared/security/passwordPolicy.mjs"), "// Política ficticia\n");
    await writeFile(path.join(bin, "flock"), "#!/usr/bin/env bash\nexit 0\n");
    await writeFile(path.join(bin, "docker"), `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$FNI_TEST_CONSOLE_LOG"
case "$*" in
  *"config --quiet") exit 0 ;;
  *"ps --status running -q postgres") printf 'postgres-ficticio\\n' ;;
  *"ps --status running -q app") printf 'app-ficticia\\n' ;;
  *"server/recuperar-acceso.mjs --check "*) [[ "$FNI_TEST_CONSOLE_FAILURE" != check ]] || exit 9; printf 'Cuenta encontrada.\\n' ;;
  *"app server/recuperar-acceso.mjs "*) cat > "$FNI_TEST_CONSOLE_INPUT"; [[ "$FNI_TEST_CONSOLE_FAILURE" != reset ]] || exit 8; printf 'Acceso restablecido.\\n' ;;
  *) exit 90 ;;
esac
`);
    await Promise.all([chmod(path.join(bin, "docker"), 0o755), chmod(path.join(bin, "flock"), 0o755)]);
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== "path"));
    env.PATH = `${bin}${path.delimiter}${process.env.PATH ?? process.env.Path ?? ""}`;
    env.FNI_TEST_CONSOLE_BIN = shellPath(bin);
    env.FNI_TEST_CONSOLE_LOG = shellPath(path.join(fixture, "commands.log"));
    env.FNI_TEST_CONSOLE_INPUT = shellPath(path.join(fixture, "secret-ficticio.txt"));
    env.FNI_TEST_CONSOLE_FAILURE = failure;
    const result = spawnSync(bash, ["--noprofile", "--norc", "-c", 'export PATH="$FNI_TEST_CONSOLE_BIN:$PATH"; source "$@"', "fni-console-test", shellPath(path.join(fixture, "scripts/ops/recuperar-acceso.sh")), "cuenta@demo.invalid"], { cwd: fixture, env, input: `${secret}\n${confirmation}\n`, encoding: "utf8", timeout: 20000, windowsHide: true });
    assert.equal(result.error, undefined, result.error?.message);
    const commands = await readFile(path.join(fixture, "commands.log"), "utf8").catch(() => "");
    const input = await readFile(path.join(fixture, "secret-ficticio.txt"), "utf8").catch(() => null);
    const output = result.stdout + result.stderr;
    assert.ok(!commands.includes(secret));
    assert.ok(!output.includes(secret));
    assert.doesNotMatch(commands, /(?:^|\s)(?:build|stop|up|db:deploy|db:seed|down)(?:\s|$)/u);
    return { status: result.status, commands, input, output };
  } finally {
    assert.ok(path.resolve(fixture).startsWith(path.resolve(temporaryRoot) + path.sep));
    await rm(fixture, { recursive: true, force: true });
  }
}

const options = { skip: !existsSync(bash) };
test("recuperación por consola: conserva espacios y Unicode por stdin, sin claves en argumentos ni salida", options, async () => {
  const result = await exercise();
  assert.equal(result.status, 0, result.output);
  assert.equal(result.input, secret);
  assert.match(result.commands, /--interactive -T/u);
  assert.match(result.commands, /--entrypoint node/u);
  assert.match(result.commands, /recuperar-acceso\.mjs:ro/u);
  assert.match(result.commands, /passwordPolicy\.mjs:ro/u);
});
test("recuperación por consola: contraseñas distintas no ejecutan el restablecimiento", options, async () => {
  const result = await exercise({ confirmation: "otra frase de confirmación" });
  assert.notEqual(result.status, 0);
  assert.equal(result.input, null);
  assert.match(result.output, /no coinciden/u);
});
test("recuperación por consola: una cuenta no disponible detiene la operación antes de pedir la clave", options, async () => {
  const result = await exercise({ failure: "check" });
  assert.notEqual(result.status, 0);
  assert.equal(result.input, null);
  assert.ok(!result.output.includes("Nueva contraseña"));
});
test("recuperación por consola: un error del restablecimiento se comunica como fallo y no como éxito", options, async () => {
  const result = await exercise({ failure: "reset" });
  assert.notEqual(result.status, 0);
  assert.ok(!result.output.includes("Acceso restablecido"));
});
