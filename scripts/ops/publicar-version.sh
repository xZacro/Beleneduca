#!/usr/bin/env bash
set -euo pipefail

# Ejecutar sobre la revisión ya recibida y revisada; no descarga ni siembra datos.
main() {
  local check_only=false expected_sha project_dir revision app_id postgres_id storage
  if [[ "${1:-}" == --check ]]; then check_only=true; shift; fi
  if [[ $# -ne 1 || ! "$1" =~ ^[a-f0-9]{40}$ ]]; then
    printf 'Uso: bash scripts/ops/publicar-version.sh [--check] REVISION_COMPLETA\n' >&2
    return 1
  fi
  expected_sha="$1"
  project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
  cd -- "$project_dir"
  command -v git >/dev/null
  command -v docker >/dev/null
  command -v tar >/dev/null
  command -v flock >/dev/null
  [[ -f docker-compose.prod.yml && -f Dockerfile ]]
  exec 9> "$project_dir/.fni-publicacion.lock"
  if ! flock -n 9; then
    printf 'Ya hay otra publicación en curso. Espera a que termine.\n' >&2
    return 1
  fi
  revision="$(git rev-parse --verify HEAD)"
  if [[ "$revision" != "$expected_sha" ]]; then
    printf 'La revisión recibida no coincide con la entrega. No se cambió la web.\n' >&2
    return 1
  fi
  if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
    printf 'Hay cambios locales en el código. Revísalos antes de publicar.\n' >&2
    return 1
  fi

  local -a compose=(docker compose -f docker-compose.prod.yml)
  "${compose[@]}" version >/dev/null
  "${compose[@]}" config --quiet
  app_id="$("${compose[@]}" ps --status running -q app)"
  postgres_id="$("${compose[@]}" ps --status running -q postgres)"
  if [[ -z "$app_id" || -z "$postgres_id" ]]; then
    printf 'Se requiere la instalación actual con app y postgres en ejecución.\n' >&2
    return 1
  fi
  storage="$("${compose[@]}" exec -T app node -e 'process.stdout.write(process.env.FNI_API_STORAGE || "")')"
  if [[ "$storage" != prisma ]]; then
    printf 'Este procedimiento está preparado para PostgreSQL. No se cambió la web.\n' >&2
    return 1
  fi
  if [[ "$check_only" == true ]]; then
    printf 'Comprobación previa correcta. Todavía no se publicó ni se pausó la web.\n'
    return 0
  fi

  local backup_dir previous_image rollback_tag stamp
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  umask 077
  backup_dir="$project_dir/backups/despliegue-$stamp"
  mkdir -p -- "$project_dir/backups"
  mkdir -- "$backup_dir"
  previous_image="$(docker inspect --format '{{.Image}}' "$app_id")"
  rollback_tag="fni-respaldo:$stamp"
  docker image tag "$previous_image" "$rollback_tag"
  printf 'revision=%s\nimagen_anterior=%s\netiqueta_anterior=%s\n' "$revision" "$previous_image" "$rollback_tag" > "$backup_dir/version.txt"

  # EXIT se ejecuta después de salir del alcance local de main. Se conservan
  # únicamente estos valores propios de la entrega para atender un fallo.
  fni_release_phase=build
  fni_release_backup_dir="$backup_dir"
  fni_release_app_id="$app_id"
  fni_release_compose=("${compose[@]}")

  # El trap conserva el respaldo. Solo reinicia el contenedor anterior si aún
  # no se intentó modificar el esquema; nunca restaura una base automáticamente.
  deployment_failed() {
    local status=$?
    trap - EXIT
    if [[ $status -ne 0 ]]; then
      if [[ "$fni_release_phase" == backup ]]; then
        docker start "$fni_release_app_id" >/dev/null || true
        printf 'Falló el respaldo antes de migrar; se intentó reabrir la versión anterior.\n' >&2
      elif [[ "$fni_release_phase" == migrate || "$fni_release_phase" == start ]]; then
        "${fni_release_compose[@]}" stop app >/dev/null 2>&1 || true
        printf 'La actualización requiere revisión. Se conserva el respaldo; la app queda detenida.\n' >&2
      else
        printf 'No se pudo preparar la imagen. La web anterior sigue en ejecución.\n' >&2
      fi
      printf 'Fase: %s. Respaldo: %s\n' "$fni_release_phase" "$fni_release_backup_dir" >&2
    fi
    exit "$status"
  }
  trap deployment_failed EXIT

  printf 'Preparando imágenes; la web actual sigue en ejecución...\n'
  "${compose[@]}" --profile tools build app seed
  fni_release_phase=backup
  printf 'Pausando cargas para respaldar la base y los PDF del mismo estado...\n'
  "${compose[@]}" stop app
  "${compose[@]}" exec -T postgres pg_dump -U postgres -d fni_portal -Fc > "$backup_dir/base.dump"
  test -s "$backup_dir/base.dump"
  "${compose[@]}" exec -T postgres pg_restore --list < "$backup_dir/base.dump" > "$backup_dir/contenido-base.txt"
  "${compose[@]}" run --rm --no-deps -T --entrypoint sh app -c 'tar -C /app/server/.data -czf - .' > "$backup_dir/documentos.tar.gz"
  test -s "$backup_dir/documentos.tar.gz"
  tar -tzf "$backup_dir/documentos.tar.gz" > "$backup_dir/contenido-documentos.txt"

  fni_release_phase=migrate
  printf 'Aplicando migraciones pendientes, sin cargar datos de demostración...\n'
  "${compose[@]}" --profile tools run --rm --no-deps -T seed npm run db:deploy
  fni_release_phase=start
  "${compose[@]}" up -d --no-deps app
  printf 'Comprobando la nueva versión...\n'
  "${compose[@]}" exec -T app node --input-type=module -e '
    const url = `http://127.0.0.1:${process.env.FNI_API_PORT || 4100}/api/ready`;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
        if (response.ok) process.exit(0);
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    process.exit(1);
  '
  fni_release_phase=done
  trap - EXIT
  printf 'FNI publicada a %s. Respaldo conjunto: %s\n' "$revision" "$backup_dir"
}

main "$@"
