# Publicación posterior a la aprobación

Estado: **preparado como procedimiento; no ejecutado en Hostinger**.

La aprobación de la demostración debe identificar la versión y las observaciones que se resolverán antes de publicar. Se completa en Observaciones.md. La aprobación de funciones no sustituye la validación institucional del aviso de privacidad.

## Antes de intervenir el servidor

- Revisar el cambio acumulado y sus pruebas. El proyecto todavía tiene trabajo local sin publicar.
- Registrar y subir a GitHub exclusivamente la versión aprobada. `demo-local`, PDF de ensayo y credenciales locales no deben desplegarse.
- Comprobar en Hostinger la versión instalada, estado de migraciones, ubicación de documentos y configuración. La revisión local no identifica las migraciones que ya estén aplicadas en ese servidor.
- Acordar la ventana de mantenimiento y quién comprueba el resultado.
- Preparar restauración conjunta de PostgreSQL y documentos. El actualizador rápido `actualizar-web.sh` se detiene ante migraciones y no es el procedimiento de esta entrega.

## Secuencia técnica para la instalación conocida

Revisar primero la guía completa `docs/deployment.md`. Estos comandos son para el VPS Ubuntu, dentro de `/root/Beleneduca`, con el Compose ya instalado. No ejecutarlos en Windows ni antes de aprobar la publicación.

Preparar el código aprobado y las imágenes con la aplicación anterior todavía disponible. Registrar antes su versión e imagen para poder volver a ellas.

```bash
cd /root/Beleneduca
set -euo pipefail
umask 077
docker compose -f docker-compose.prod.yml config --quiet
test -z "$(git status --porcelain --untracked-files=no)"
release_backup="$PWD/backups/previo-documentos-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$release_backup"
git rev-parse HEAD > "$release_backup/commit-anterior.txt"
old_app_id="$(docker compose -f docker-compose.prod.yml ps -q app)"
test -n "$old_app_id"
old_app_image="$(docker inspect --format '{{.Image}}' "$old_app_id")"
docker image tag "$old_app_image" "fni-respaldo:$(basename "$release_backup")"
printf '%s\n' "$old_app_image" > "$release_backup/imagen-anterior.txt"
git pull --ff-only origin main
docker compose -f docker-compose.prod.yml --profile tools build app seed
```

En la ventana acordada, detener las cargas y respaldar la base y todo el volumen desde el mismo estado. Este respaldo usa `pg_dump`, de modo que no depende de que las tablas nuevas ya existan.

```bash
docker compose -f docker-compose.prod.yml stop app
docker compose -f docker-compose.prod.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$release_backup/base.dump"
docker compose -f docker-compose.prod.yml run --rm --no-deps --entrypoint sh app -c 'tar czf - -C /app/server/.data .' > "$release_backup/documentos.tar.gz"
test -s "$release_backup/base.dump"
test -s "$release_backup/documentos.tar.gz"
docker compose -f docker-compose.prod.yml exec -T postgres pg_restore --list < "$release_backup/base.dump" > "$release_backup/indice-base.txt"
tar -tzf "$release_backup/documentos.tar.gz" > "$release_backup/indice-documentos.txt"
```

Guardar también la configuración real de forma restringida y una copia del respaldo fuera del VPS. No continuar si el respaldo está incompleto. Tener preparada y ensayada su restauración antes de intervenir producción; listar el archivo no prueba por sí solo que pueda restaurarse.

Aplicar las migraciones con la imagen revisada. Se sobrescribe explícitamente el comando del servicio `seed` para ejecutar solo migraciones: **no se cargan usuarios ni datos de demostración**.

```bash
docker compose -f docker-compose.prod.yml --profile tools run --rm --no-deps seed npm run db:deploy
docker compose -f docker-compose.prod.yml up -d --no-deps app
docker compose -f docker-compose.prod.yml exec -T app node --input-type=module -e 'const r = await fetch("http://127.0.0.1:4100/api/ready"); if (!r.ok) process.exit(1); console.log("Aplicación disponible")'
```

## Comprobación y cierre

- Abrir `https://fnibeleneduca.cl` con las cuentas autorizadas.
- Abrir y descargar un PDF que existiera antes de actualizar.
- Verificar biblioteca, versiones, un ciclo cerrado y los permisos de Colegio.
- Hacer una carga y una recuperación controladas con un archivo de prueba acordado.
- Registrar versión publicada, migraciones aplicadas, resultado, fecha y responsable. Solo entonces marcar el punto de publicación como terminado.

## Si algo falla

Detener la nueva aplicación y conservar los registros. No repetir migraciones, ejecutar semillas ni borrar volúmenes para intentar corregirlo. Si se vuelve a la versión anterior, restaurar la base y los documentos del mismo respaldo, junto con la imagen/configuración anterior, durante la ventana autorizada. La restauración se revisa sobre la instalación real antes de ejecutarla; el nombre efectivo del volumen y las migraciones instaladas aún deben comprobarse allí. No hay reversión automática.

La preparación local comprueba funciones y migraciones con datos ficticios. Quedan pendientes la comprobación del servidor real, el ensayo de restauración del respaldo de producción y la autorización para publicar.
