#!/usr/bin/env bash
set -euo pipefail

main() {
  if [[ $# -ne 1 || -z "$1" ]]; then
    printf 'Uso: bash scripts/ops/recuperar-acceso.sh CORREO\n' >&2
    return 1
  fi
  local project_dir email fni_new_password fni_confirm_password result
  email="$1"
  project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
  cd -- "$project_dir"
  command -v docker >/dev/null
  command -v flock >/dev/null
  [[ -f server/recuperar-acceso.mjs && -f src/shared/security/passwordPolicy.mjs ]]
  exec 9> "$project_dir/.fni-publicacion.lock"
  if ! flock -n 9; then
    printf 'Hay otra operación de publicación o recuperación en curso. Espera a que termine.\n' >&2
    return 1
  fi

  local -a compose=(docker compose -f docker-compose.prod.yml)
  "${compose[@]}" config --quiet
  if [[ -z "$("${compose[@]}" ps --status running -q postgres)" || -z "$("${compose[@]}" ps --status running -q app)" ]]; then
    printf 'La instalación debe tener app y postgres en ejecución.\n' >&2
    return 1
  fi
  local -a recovery=("${compose[@]}" run --rm --no-deps --interactive -T
    --entrypoint node
    --volume "$project_dir/server/recuperar-acceso.mjs:/app/server/recuperar-acceso.mjs:ro"
    --volume "$project_dir/src/shared/security/passwordPolicy.mjs:/app/src/shared/security/passwordPolicy.mjs:ro"
    app server/recuperar-acceso.mjs)
  "${recovery[@]}" --check "$email"

  printf '\nElige una contraseña nueva de al menos 12 caracteres. No aparecerá al escribir.\n'
  if ! IFS= read -r -s -p 'Nueva contraseña: ' fni_new_password; then return 1; fi
  printf '\n'
  if ! IFS= read -r -s -p 'Repite la contraseña: ' fni_confirm_password; then unset fni_new_password; return 1; fi
  printf '\n'
  if [[ "$fni_new_password" != "$fni_confirm_password" ]]; then
    unset fni_new_password fni_confirm_password
    printf 'Las contraseñas no coinciden. No se cambió el acceso.\n' >&2
    return 1
  fi
  if printf '%s' "$fni_new_password" | "${recovery[@]}" "$email"; then result=0; else result=$?; fi
  unset fni_new_password fni_confirm_password
  return "$result"
}

main "$@"
