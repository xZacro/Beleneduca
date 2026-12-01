import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
function git(args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || "No se pudo preparar la revisión.");
  return result.stdout.trim();
}
if (git(["status", "--porcelain"])) throw new Error("Guarda todos los cambios de la entrega en una revisión antes de empaquetar.");
const historyPaths = git(["log", "HEAD", "--format=", "--name-only"]).split("\n").filter(Boolean);
if (historyPaths.some(filename => /^(?:demo-local|informes-privacidad|backups|server\/\.data|\.ssh)\//u.test(filename) || (/^\.env(?:\.|$)/u.test(filename) && !/^\.env(?:\.[a-z]+)?\.example$/u.test(filename)))) {
  throw new Error("El historial contiene rutas de datos o configuración privada. Revisa la entrega antes de empaquetar.");
}
const revision = git(["rev-parse", "HEAD"]);
if (!/^[a-f0-9]{40}$/u.test(revision)) throw new Error("Revisión inesperada.");
const id = "fni-20261201-" + revision.slice(0, 12);
const outputRoot = path.join(root, "entregas");
await mkdir(outputRoot, { recursive: true });
if (!(await realpath(outputRoot)).startsWith((await realpath(root)) + path.sep)) throw new Error("Destino de entrega fuera del proyecto.");
const output = path.join(outputRoot, id);
await mkdir(output, { recursive: true });
const bundleName = id + ".bundle";
const applyName = id + ".sh";
git(["bundle", "create", path.join(output, bundleName), "HEAD"]);
git(["bundle", "verify", path.join(output, bundleName)]);
const bundleSha256 = createHash("sha256").update(await readFile(path.join(output, bundleName))).digest("hex");
const apply = `#!/usr/bin/env bash
set -euo pipefail
main() {
  if [[ "\${1:-}" != --preparar && "\${1:-}" != --publicar ]] || [[ $# -ne 1 ]]; then
    printf 'Uso: bash ${applyName} --preparar | --publicar\\n' >&2
    return 1
  fi
  local action="$1" delivery_dir
  delivery_dir="$(cd -- "$(dirname -- "\${BASH_SOURCE[0]}")" && pwd -P)"
  cd /root/Beleneduca
  if [[ "$(git branch --show-current)" != main || -n "$(git status --porcelain --untracked-files=no)" ]]; then
    printf 'Se requiere la instalación en main y sin cambios locales. No se modificó la web.\\n' >&2
    return 1
  fi
  printf '%s  %s\\n' '${bundleSha256}' "$delivery_dir/${bundleName}" | sha256sum --check --status
  git bundle verify "$delivery_dir/${bundleName}"
  git fetch "$delivery_dir/${bundleName}" HEAD
  [[ "$(git rev-parse --verify FETCH_HEAD)" == '${revision}' ]]
  git merge --ff-only FETCH_HEAD
  bash scripts/ops/publicar-version.sh --check '${revision}'
  if [[ "$action" == --publicar ]]; then
    bash scripts/ops/publicar-version.sh '${revision}'
  else
    printf 'Código recibido y comprobación previa correcta. La versión publicada sigue en ejecución.\\n'
  fi
}
main "$@"
`;
await writeFile(path.join(output, applyName), apply);
await writeFile(path.join(output, "1 - Enviar a Hostinger.cmd"), `@echo off\r\nsetlocal\r\necho Se enviara el paquete al servidor. Este paso no publica la web.\r\nscp "%~dp0${bundleName}" "%~dp0${applyName}" root@69.62.88.129:/root/\r\nif errorlevel 1 (\r\n  echo No se pudo completar el envio. No se ha publicado la web.\r\n  pause\r\n  exit /b 1\r\n)\r\necho Envio completado. Sigue las indicaciones de LEEME.txt.\r\npause\r\n`);
const instructions = `ENTREGA FNI - 1 DE DICIEMBRE DE 2026

Incluye la version local revisada y minimo de 12 caracteres para claves nuevas.
Las contrasenas actuales se conservan. El segundo factor sigue pendiente.

1. ENVIAR DESDE ESTE COMPUTADOR
Abre "1 - Enviar a Hostinger.cmd". Se conectara al servidor conocido de Hostinger.
Puede pedirte la clave SSH del servidor: escribela en esa ventana, nunca en el chat.
Si es la primera conexion, verifica la huella del servidor con Hostinger antes de aceptarla.
Este paso solo envia los dos archivos; no publica la web.

2. PREPARAR EN CONSOLA WEB DE HOSTINGER
Copia esta linea:

bash /root/${applyName} --preparar

Comprueba el archivo y la revision; recibe el codigo con avance directo y revisa
la instalacion. No construye imagenes, pausa la app ni aplica migraciones.
Si hay cambios locales o las historias no permiten avanzar directamente, se detiene.
La version en ejecucion sigue funcionando. Revisa cualquier fallo antes del paso 3.

3. PUBLICAR EN EL MOMENTO ACORDADO
Copia esta linea:

bash /root/${applyName} --publicar

Primero construye las imagenes con la web actual funcionando. Despues pausa las
cargas, respalda PostgreSQL y el volumen completo de documentos, comprueba los
respaldos, aplica migraciones pendientes y abre la nueva version.
No ejecuta semillas ni borra volumenes. Habra una pausa durante respaldo/migracion.

4. REVISAR AL FINAL
Abre https://fnibeleneduca.cl y recarga. Comprueba tu acceso, un PDF anterior,
Documentos, Permanentes, Papelera y una nueva clave de 12 caracteres solo en
una cuenta designada para la prueba. No cambies la clave de otra persona.
Verifica que Colegio solo pueda acceder a sus propios archivos.

SI APARECE UN ERROR
Conserva el mensaje y la carpeta de respaldo indicada. Un fallo antes de migrar
intenta reabrir el contenedor anterior. Un fallo al migrar o comprobar la nueva
version deja la app detenida para revision; no restaura ni elimina datos automaticamente.
No uses semillas, reinicios de base, ni comandos que eliminen volumenes.
La imagen anterior queda etiquetada y la base/PDF tienen respaldo conjunto.
La restauracion completa de produccion debe coordinarse con TI, no se ha ensayado aqui.

ALCANCE
Este paquete es local: no se envio al VPS ni a un repositorio publico al prepararlo.
No contiene .env real, claves SSH, informes internos de privacidad ni datos de la demo.
La imagen Docker se construira y comprobara en el servidor; Docker no esta instalado aqui.
El paquete contiene codigo e historial de Git. Conservalo en un lugar de acceso restringido.
La rama publica main no se actualiza mediante este paquete: antes de volver al
procedimiento antiguo git pull, hay que sincronizar esta revision con el repositorio.

Revision: ${revision}
SHA-256 del paquete: ${bundleSha256}
`;
await writeFile(path.join(output, "LEEME.txt"), instructions.replaceAll("\n", "\r\n"));
await writeFile(path.join(output, "manifest.json"), JSON.stringify({ id, revision, bundleName, bundleSha256, server: "69.62.88.129", project: "/root/Beleneduca", minimumPasswordLength: 12, mfaEnabled: false, deployed: false, containsSecretsOrDemoData: false }, null, 2) + "\n");
console.log(JSON.stringify({ output, revision, bundleSha256, bundleBytes: (await readFile(path.join(output, bundleName))).length }));
