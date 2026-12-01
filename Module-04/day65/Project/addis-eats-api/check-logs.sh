#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: ./check-logs.sh <json-log-file>" >&2
  exit 2
fi

log_file="$1"

if [[ ! -f "$log_file" ]]; then
  echo "Log file not found: $log_file" >&2
  exit 2
fi

failed=0

# These values should be replaced by [redacted], or must not be present at all.
sensitive_fields=(
  'authorization'
  'cookie'
  'accessToken'
  'refreshToken'
  'password'
  'passwordHash'
  'refreshHash'
  'phone'
  'telebirrPhone'
)

for field in "${sensitive_fields[@]}"; do
  pattern="\"${field}\"[[:space:]]*:[[:space:]]*\"(?!\\[redacted\\])[^\"]+\""

  if grep -Piq -- "$pattern" "$log_file"; then
    echo "FAIL: an unredacted '$field' value was found in the logs."
    failed=1
  fi
done

# Check for full Ethiopian mobile numbers, even if they appear outside a named field.
if grep -Eq '(^|[^[:digit:]])(09[[:digit:]]{8}|\+2519[[:digit:]]{8})([^[:digit:]]|$)' "$log_file"; then
  echo 'FAIL: a full Ethiopian mobile number was found in the logs.'
  failed=1
fi

if [[ "$failed" -ne 0 ]]; then
  exit 1
fi

echo 'PASS: no unredacted credential fields or full Ethiopian mobile numbers were found.'