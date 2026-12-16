#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

count_matches() {
  local label="$1"
  local pattern="$2"
  local exclude_pattern="${3:-}"
  local matches
  local count

  matches="$(grep -RInE --include='*.ts' "$pattern" src 2>/dev/null || true)"

  if [[ -n "$exclude_pattern" && -n "$matches" ]]; then
    matches="$(printf '%s\n' "$matches" | grep -vE "$exclude_pattern" || true)"
  fi

  count="$(printf '%s\n' "$matches" | awk 'NF { total++ } END { print total + 0 }')"
  printf '%-38s %s\n' "$label" "$count"

  if [[ -n "$matches" ]]; then
    printf '%s\n' "$matches" | sed 's/^/  /'
  fi
}

printf 'Day69 source audit (run from any directory)\n'
printf '%-38s %s\n' 'Check' 'Matches'
printf '%-38s %s\n' '--------------------------------------' '-------'

# Sprawl
count_matches 'process.env outside config' 'process\.env' '(^|/)config/'
count_matches 'localhost in source' 'localhost'

# Residue
count_matches 'TODO / FIXME / XXX' 'TODO|FIXME|XXX'
count_matches 'console.log in source' 'console\.log'
count_matches 'ApiKeyGuard in source' 'ApiKeyGuard'

# Contradiction
count_matches 'ForbiddenException in source' 'ForbiddenException'
count_matches 'NotFoundException in source' 'NotFoundException'
count_matches 'HttpException outside filters' 'HttpException' '(^|/)common/filters/'

# Duplication
count_matches 'santim / 100 / toFixed(2)' 'santim|/ 100|toFixed\(2\)'
count_matches 'forwardRef in source' 'forwardRef'

printf '\nManual reviews (not reliably decidable by grep)\n'
printf '%s\n' '  11. Routes: check whether every route is public or protected intentionally.'
printf '%s\n' '  12. DTOs: check that each accepted input field is declared and whitelist validation is enabled.'