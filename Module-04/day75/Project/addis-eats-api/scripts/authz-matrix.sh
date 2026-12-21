#!/usr/bin/env bash

# Run the Day73 authorisation matrix: 9 routes x 5 caller types = 45 cells.
# Local development only: this run creates/cancels two orders, changes three
# seeded order statuses, queues status notifications, and logs out four users.
# Restart the in-memory API and log in again after the matrix has finished.
# The script reads tokens saved by the Postman "00 Setup" login requests.
# It deliberately uses a missing image file for the image-upload route, so an
# authorised owner/staff request reaches the handler and returns 400 without
# replacing a restaurant image or modifying uploaded files.

set -uo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENVIRONMENT_FILE="${POSTMAN_ENVIRONMENT_FILE:-$PROJECT_ROOT/postman/local.postman_environment.json}"

read_postman_value() {
  local key="$1"

  if [[ ! -f "$ENVIRONMENT_FILE" ]]; then
    return 0
  fi

  node - "$ENVIRONMENT_FILE" "$key" <<'NODE'
const fs = require('node:fs');
const [file, key] = process.argv.slice(2);

try {
  const environment = JSON.parse(fs.readFileSync(file, 'utf8'));
  const entry = (environment.values ?? []).find((item) => item.key === key);
  const value = entry?.value;
  if (typeof value === 'string' || typeof value === 'number') {
    process.stdout.write(String(value));
  }
} catch {
  process.exit(0);
}
NODE
}

BASE_URL="${BASE_URL:-$(read_postman_value baseUrl)}"
BASE_URL="${BASE_URL%/}"

if [[ -n "$BASE_URL" ]]; then
  API_HOST="$(node -e 'try { process.stdout.write(new URL(process.argv[1]).hostname); } catch { process.exit(1); }' "$BASE_URL")" || API_HOST=''
else
  API_HOST=''
fi

case "$API_HOST" in
  localhost|127.0.0.1|::1|[::1]) ;;
  *)
    printf 'ERROR: This matrix is restricted to a local API. Current host: %s\n' \
      "${API_HOST:-missing/invalid}" >&2
    exit 1
    ;;
esac

CUSTOMER_TOKEN="${CUSTOMER_TOKEN:-$(read_postman_value accessToken)}"
COURIER_TOKEN="${COURIER_TOKEN:-$(read_postman_value courierToken)}"
RESTAURANT_TOKEN="${RESTAURANT_TOKEN:-$(read_postman_value restaurantToken)}"
STAFF_TOKEN="${STAFF_TOKEN:-$(read_postman_value staffToken)}"

RESTAURANT_ID="${RESTAURANT_ID:-$(read_postman_value restaurantId)}"
DISH_ID="${DISH_ID:-$(read_postman_value dishId)}"
CUSTOMER_ORDER_ID="${CUSTOMER_ORDER_ID:-$(read_postman_value preparingOrderId)}"
CUSTOMER_PENDING_ORDER_ID="${CUSTOMER_PENDING_ORDER_ID:-$(read_postman_value pendingOrderId)}"
COURIER_ORDER_ID="${COURIER_ORDER_ID:-$(read_postman_value courierPreparingOrderId)}"
FOREIGN_DISH_ID="${FOREIGN_DISH_ID:-$(read_postman_value foreignDishId)}"
STRANGER_ORDER_ID="${STRANGER_ORDER_ID:-$(read_postman_value strangerOrderId)}"

for command in curl node; do
  if ! command -v "$command" >/dev/null 2>&1; then
    printf 'ERROR: Required command not found: %s\n' "$command" >&2
    exit 1
  fi
done

if [[ -z "$BASE_URL" ]]; then
  printf 'ERROR: API base URL is missing. Set BASE_URL or save baseUrl in the Postman environment.\n' >&2
  exit 1
fi

API_CHECK_STATUS="$(curl --silent --show-error --connect-timeout 5 --max-time 10 \
  --output /dev/null --write-out '%{http_code}' "$BASE_URL/restaurants" 2>/dev/null)" || API_CHECK_STATUS='000'
if [[ "$API_CHECK_STATUS" != '200' ]]; then
  printf 'ERROR: API is not reachable at %s (HTTP %s). Start the NestJS server and try again.\n' \
    "$BASE_URL" "$API_CHECK_STATUS" >&2
  exit 1
fi

for token_name in CUSTOMER_TOKEN COURIER_TOKEN RESTAURANT_TOKEN STAFF_TOKEN; do
  if [[ -z "${!token_name}" ]]; then
    printf 'ERROR: %s is missing. Run the four login requests in Postman folder "00 Setup", save the local environment, and run this script again.\n' "$token_name" >&2
    exit 1
  fi
done

for value_name in RESTAURANT_ID DISH_ID CUSTOMER_ORDER_ID CUSTOMER_PENDING_ORDER_ID COURIER_ORDER_ID FOREIGN_DISH_ID STRANGER_ORDER_ID; do
  if [[ -z "${!value_name}" ]]; then
    printf 'ERROR: %s is missing. Check the saved Postman local environment.\n' "$value_name" >&2
    exit 1
  fi
done

printf '\nWARNING: This local matrix run will create and cancel two orders,\n'
printf 'change the status of three seeded orders, queue status notifications,\n'
printf 'and clear the refresh-token hashes for the four test accounts.\n'
printf 'The data is in memory; restart the API afterwards and log in again in Postman.\n'
read -r -p 'Continue with the Day73 authorisation matrix? [y/N] ' CONFIRMATION
case "$CONFIRMATION" in
  y|Y|yes|YES) ;;
  *)
    printf 'Matrix cancelled; no matrix/test requests were made.\n'
    exit 0
    ;;
esac

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT
RESPONSE_FILE="$TEMP_DIR/response.json"
REQUEST_STATUS=''
REQUEST_BODY=''

request() {
  local method="$1"
  local path="$2"
  local token="$3"
  local body="${4:-}"
  local -a curl_args

  curl_args=(
    --silent
    --show-error
    --connect-timeout 5
    --max-time 25
    --request "$method"
    --output "$RESPONSE_FILE"
    --write-out '%{http_code}'
  )

  if [[ -n "$token" ]]; then
    curl_args+=(--header "Authorization: Bearer $token")
  fi

  if [[ -n "$body" ]]; then
    curl_args+=(
      --header 'Content-Type: application/json'
      --data "$body"
    )
  fi

  REQUEST_STATUS="$(curl "${curl_args[@]}" "$BASE_URL$path" 2>/dev/null)" || REQUEST_STATUS='000'
  REQUEST_BODY=''

  if [[ -f "$RESPONSE_FILE" ]]; then
    REQUEST_BODY="$(cat "$RESPONSE_FILE")"
  fi
}

TOTAL=0
FAILED=0
MATRIX_TOTAL=0
MATRIX_FAILED=0
EXTRA_TOTAL=0
EXTRA_FAILED=0

record_result() {
  local group="$1"
  local label="$2"
  local expected="$3"
  local actual="$4"

  TOTAL=$((TOTAL + 1))

  if [[ "$group" == 'matrix' ]]; then
    MATRIX_TOTAL=$((MATRIX_TOTAL + 1))
  else
    EXTRA_TOTAL=$((EXTRA_TOTAL + 1))
  fi

  if [[ "$expected" == "$actual" ]]; then
    printf 'PASS  [%s] %s -> %s\n' "$group" "$label" "$actual"
    return
  fi

  FAILED=$((FAILED + 1))
  if [[ "$group" == 'matrix' ]]; then
    MATRIX_FAILED=$((MATRIX_FAILED + 1))
  else
    EXTRA_FAILED=$((EXTRA_FAILED + 1))
  fi

  printf 'FAIL  [%s] %s -> expected %s, received %s\n' "$group" "$label" "$expected" "$actual"
  if [[ -n "$REQUEST_BODY" ]]; then
    printf '      Response: %s\n' "$(printf '%s' "$REQUEST_BODY" | head -c 350)"
  fi
}

role_token() {
  case "$1" in
    customer) printf '%s' "$CUSTOMER_TOKEN" ;;
    courier) printf '%s' "$COURIER_TOKEN" ;;
    restaurant) printf '%s' "$RESTAURANT_TOKEN" ;;
    staff) printf '%s' "$STAFF_TOKEN" ;;
    none) printf '' ;;
    *) return 1 ;;
  esac
}

check_cell() {
  local label="$1"
  local method="$2"
  local path="$3"
  local role="$4"
  local expected="$5"
  local body="${6:-}"
  local token

  token="$(role_token "$role")"
  request "$method" "$path" "$token" "$body"
  record_result 'matrix' "$label" "$expected" "$REQUEST_STATUS"
}

check_extra() {
  local label="$1"
  local method="$2"
  local path="$3"
  local role="$4"
  local expected="$5"
  local body="${6:-}"
  local token

  token="$(role_token "$role")"
  request "$method" "$path" "$token" "$body"
  record_result 'ownership' "$label" "$expected" "$REQUEST_STATUS"
}

printf 'Addis Eats — Day73 authorisation matrix\n'
printf 'API: %s\n' "$BASE_URL"
printf 'Local Postman environment: %s\n\n' "$ENVIRONMENT_FILE"

ROLES=(customer courier restaurant staff none)

# 1. GET /restaurants — public for every caller type (5 cells).
for role in "${ROLES[@]}"; do
  check_cell "GET /restaurants as $role" GET '/restaurants' "$role" 200
done

# 2. GET /restaurants/:id/dishes — public for every caller type (5 cells).
for role in "${ROLES[@]}"; do
  check_cell \
    "GET /restaurants/$RESTAURANT_ID/dishes as $role" \
    GET "/restaurants/$RESTAURANT_ID/dishes" "$role" 200
done

# 3. POST /restaurants/:id/image — customer/courier are forbidden; the
# restaurant owner and staff reach the handler, which returns 400 because this
# deliberately sends no file. This avoids changing the saved restaurant image.
for role in customer courier restaurant staff none; do
  expected=401
  case "$role" in
    customer|courier) expected=403 ;;
    restaurant|staff) expected=400 ;;
  esac
  check_cell \
    "POST /restaurants/$RESTAURANT_ID/image as $role (no file sent)" \
    POST "/restaurants/$RESTAURANT_ID/image" "$role" "$expected"
done

# 4. PATCH /dishes/:id — read the current values first, then submit them
# unchanged. This proves the permission check without changing the menu.
request GET "/dishes/$DISH_ID" ''
if [[ "$REQUEST_STATUS" != '200' ]]; then
  printf 'ERROR: Could not read dish %s before the matrix (HTTP %s).\n' \
    "$DISH_ID" "$REQUEST_STATUS" >&2
  exit 1
fi
DISH_UPDATE_BODY="$(printf '%s' "$REQUEST_BODY" | node -e '
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  try {
    const dish = JSON.parse(input);
    process.stdout.write(JSON.stringify({ name: dish.name, priceSantim: dish.priceSantim }));
  } catch {
    process.stdout.write("");
  }
});
')"
if [[ -z "$DISH_UPDATE_BODY" ]]; then
  printf 'ERROR: Could not read the current name and price for dish %s.\n' "$DISH_ID" >&2
  exit 1
fi
for role in customer courier restaurant staff none; do
  expected=401
  case "$role" in
    customer|courier) expected=403 ;;
    restaurant|staff) expected=200 ;;
  esac
  check_cell \
    "PATCH /dishes/$DISH_ID as $role" \
    PATCH "/dishes/$DISH_ID" "$role" "$expected" "$DISH_UPDATE_BODY"
done

# 5. POST /orders — only the customer may create an order. The created order
# is used in the DELETE matrix below and is cancelled there.
ORDER_CREATE_BODY="{\"customer\":\"Day73 Matrix Check\",\"area\":\"Bole\",\"restaurantId\":$RESTAURANT_ID,\"lines\":[{\"dishId\":$DISH_ID,\"quantity\":1}],\"paymentMethod\":\"CASH\"}"
request POST '/orders' "$CUSTOMER_TOKEN" "$ORDER_CREATE_BODY"
record_result 'matrix' 'POST /orders as customer' 201 "$REQUEST_STATUS"
CREATED_ORDER_ID="$(printf '%s' "$REQUEST_BODY" | node -e '
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  try {
    const result = JSON.parse(input);
    const id = result.id ?? result.data?.id ?? "";
    process.stdout.write(id === "" ? "" : String(id));
  } catch {
    process.stdout.write("");
  }
});
')"

for role in courier restaurant staff; do
  check_cell "POST /orders as $role" POST '/orders' "$role" 403 \
    "$ORDER_CREATE_BODY"
done
check_cell 'POST /orders without token' POST '/orders' none 401 \
  "$ORDER_CREATE_BODY"

if [[ -z "$CREATED_ORDER_ID" ]]; then
  printf '\nERROR: The customer order request did not return an order ID.\n' >&2
  printf 'The DELETE matrix cells cannot run safely. Check the failed POST response above.\n' >&2
  exit 1
fi

# Create a second pending order as a fixture for the staff DELETE cell. This is
# setup traffic, not one of the 45 matrix cells. Keeping it separate means the
# customer and staff checks each exercise cancellation of a PENDING order.
request POST '/orders' "$CUSTOMER_TOKEN" "$ORDER_CREATE_BODY"
if [[ "$REQUEST_STATUS" != '201' ]]; then
  printf '\nERROR: Could not create the staff-cancellation fixture (HTTP %s).\n' \
    "$REQUEST_STATUS" >&2
  printf 'Response: %s\n' "$(printf '%s' "$REQUEST_BODY" | head -c 350)" >&2
  exit 1
fi
STAFF_DELETE_ORDER_ID="$(printf '%s' "$REQUEST_BODY" | node -e '
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  try {
    const result = JSON.parse(input);
    const id = result.id ?? result.data?.id ?? "";
    process.stdout.write(id === "" ? "" : String(id));
  } catch {
    process.stdout.write("");
  }
});
')"
if [[ -z "$STAFF_DELETE_ORDER_ID" ]]; then
  printf '\nERROR: The staff-cancellation fixture did not return an order ID.\n' >&2
  exit 1
fi

# 6. GET /orders/:id — test a customer's own order and a courier's assigned
# order. Role restrictions are checked for restaurant and unauthenticated users.
check_cell \
  "GET /orders/$CUSTOMER_ORDER_ID as customer (own order)" \
  GET "/orders/$CUSTOMER_ORDER_ID" customer 200
check_cell \
  "GET /orders/$COURIER_ORDER_ID as courier (assigned order)" \
  GET "/orders/$COURIER_ORDER_ID" courier 200
check_cell \
  "GET /orders/$CUSTOMER_ORDER_ID as restaurant" \
  GET "/orders/$CUSTOMER_ORDER_ID" restaurant 403
check_cell \
  "GET /orders/$CUSTOMER_ORDER_ID as staff" \
  GET "/orders/$CUSTOMER_ORDER_ID" staff 200
check_cell \
  "GET /orders/$CUSTOMER_ORDER_ID without token" \
  GET "/orders/$CUSTOMER_ORDER_ID" none 401

# 7. DELETE /orders/:id — customer cancels the newly-created pending order;
# staff is also permitted by the existing policy. Other roles are forbidden.
check_cell \
  "DELETE /orders/$CREATED_ORDER_ID as customer (own pending order)" \
  DELETE "/orders/$CREATED_ORDER_ID" customer 204
check_cell \
  "DELETE /orders/$CREATED_ORDER_ID as courier" \
  DELETE "/orders/$CREATED_ORDER_ID" courier 403
check_cell \
  "DELETE /orders/$CREATED_ORDER_ID as restaurant" \
  DELETE "/orders/$CREATED_ORDER_ID" restaurant 403
check_cell \
  "DELETE /orders/$STAFF_DELETE_ORDER_ID as staff (own pending fixture)" \
  DELETE "/orders/$STAFF_DELETE_ORDER_ID" staff 204
check_cell \
  "DELETE /orders/$CREATED_ORDER_ID without token" \
  DELETE "/orders/$CREATED_ORDER_ID" none 401

# 8. PATCH /orders/:id/status — use seeded orders for each actor so the
# customer/order ownership and courier assignment correspond to the fixtures.
check_cell \
  "PATCH /orders/$CUSTOMER_ORDER_ID/status as customer" \
  PATCH "/orders/$CUSTOMER_ORDER_ID/status" customer 403 '{"status":"ON_THE_WAY"}'
check_cell \
  "PATCH /orders/$COURIER_ORDER_ID/status as assigned courier" \
  PATCH "/orders/$COURIER_ORDER_ID/status" courier 200 '{"status":"ON_THE_WAY"}'
check_cell \
  "PATCH /orders/$CUSTOMER_PENDING_ORDER_ID/status as owning restaurant" \
  PATCH "/orders/$CUSTOMER_PENDING_ORDER_ID/status" restaurant 200 '{"status":"PREPARING"}'
check_cell \
  "PATCH /orders/$CUSTOMER_ORDER_ID/status as staff" \
  PATCH "/orders/$CUSTOMER_ORDER_ID/status" staff 200 '{"status":"ON_THE_WAY"}'
check_cell \
  "PATCH /orders/$CUSTOMER_ORDER_ID/status without token" \
  PATCH "/orders/$CUSTOMER_ORDER_ID/status" none 401 '{"status":"ON_THE_WAY"}'

# 9. POST /auth/logout — all authenticated roles may log out. This invalidates
# each user's stored refresh-token hash; their access token remains valid until
# expiry. Run Postman's four "00 Setup" login requests again before refresh tests.
for role in customer courier restaurant staff; do
  check_cell "POST /auth/logout as $role" POST '/auth/logout' "$role" 204
done
check_cell 'POST /auth/logout without token' POST '/auth/logout' none 401

# Additional ownership/privacy checks for the own-only matrix cells.
check_extra \
  "Restaurant owner cannot upload an image for restaurant $((RESTAURANT_ID + 1))" \
  POST "/restaurants/$((RESTAURANT_ID + 1))/image" restaurant 404
request GET "/dishes/$FOREIGN_DISH_ID" ''
FOREIGN_DISH_UPDATE_BODY="$(printf '%s' "$REQUEST_BODY" | node -e '
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  try {
    const dish = JSON.parse(input);
    process.stdout.write(JSON.stringify({ name: dish.name, priceSantim: dish.priceSantim }));
  } catch {
    process.stdout.write("");
  }
});
')"
if [[ -z "$FOREIGN_DISH_UPDATE_BODY" ]]; then
  printf 'ERROR: Could not read foreign dish %s before the ownership check.\n' \
    "$FOREIGN_DISH_ID" >&2
  exit 1
fi
check_extra \
  "Restaurant owner cannot update foreign dish $FOREIGN_DISH_ID" \
  PATCH "/dishes/$FOREIGN_DISH_ID" restaurant 404 \
  "$FOREIGN_DISH_UPDATE_BODY"
check_extra \
  "Customer cannot read another customer's order $STRANGER_ORDER_ID" \
  GET "/orders/$STRANGER_ORDER_ID" customer 404
check_extra \
  "Customer cannot cancel another customer's order $STRANGER_ORDER_ID" \
  DELETE "/orders/$STRANGER_ORDER_ID" customer 404
check_extra \
  "Unassigned courier cannot read order $CUSTOMER_ORDER_ID" \
  GET "/orders/$CUSTOMER_ORDER_ID" courier 404
check_extra \
  "Unassigned courier cannot update order $CUSTOMER_ORDER_ID" \
  PATCH "/orders/$CUSTOMER_ORDER_ID/status" courier 404 \
  '{"status":"ON_THE_WAY"}'
check_extra \
  'Restaurant owner cannot update another restaurant order' \
  PATCH "/orders/$STRANGER_ORDER_ID/status" restaurant 404 \
  '{"status":"PREPARING"}'

printf '\nResults\n'
printf '  Matrix: %d/%d passed (%d failed)\n' \
  "$((MATRIX_TOTAL - MATRIX_FAILED))" "$MATRIX_TOTAL" "$MATRIX_FAILED"
printf '  Extra ownership checks: %d/%d passed (%d failed)\n' \
  "$((EXTRA_TOTAL - EXTRA_FAILED))" "$EXTRA_TOTAL" "$EXTRA_FAILED"
printf '  Overall: %d/%d passed (%d failed)\n' \
  "$((TOTAL - FAILED))" "$TOTAL" "$FAILED"
printf '\nState changes made by this run:\n'
printf '  Customer test order #%s was created and cancelled (it remains in memory).\n' "$CREATED_ORDER_ID"
printf '  Staff test order #%s was created and cancelled (it remains in memory).\n' "$STAFF_DELETE_ORDER_ID"
printf '  Seed order #%s: PREPARING -> ON_THE_WAY (staff test).\n' "$CUSTOMER_ORDER_ID"
printf '  Seed order #%s: PREPARING -> ON_THE_WAY (courier test).\n' "$COURIER_ORDER_ID"
printf '  Seed order #%s: PENDING -> PREPARING (restaurant test).\n' "$CUSTOMER_PENDING_ORDER_ID"
printf "  The four logout checks clear their users' stored refresh-token hashes.\n"
printf '  Restart the in-memory API to restore the seeded order states, then run Postman 00 Setup again.\n'

if [[ "$MATRIX_TOTAL" -ne 45 ]]; then
  printf 'ERROR: The matrix executed %d cells; expected exactly 45.\n' "$MATRIX_TOTAL" >&2
  exit 1
fi

if [[ "$FAILED" -ne 0 ]]; then
  exit 1
fi

exit 0