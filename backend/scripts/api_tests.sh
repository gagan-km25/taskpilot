#!/bin/bash
# TaskPilot API test suite — exercises every endpoint and status code contract.
BASE="http://localhost:8080/api"
PASS=0; FAIL=0

# check <name> <expected_status> <actual_status> [body]
check() {
  local name="$1" want="$2" got="$3" body="$4"
  if [ "$got" = "$want" ]; then
    PASS=$((PASS+1)); echo "PASS [$got] $name"
  else
    FAIL=$((FAIL+1)); echo "FAIL [$got != $want] $name :: $body"
  fi
}

req() { # req METHOD PATH [JSON] -> sets STATUS and BODY
  local method="$1" path="$2" data="$3"
  if [ -n "$data" ]; then
    BODY=$(curl -s -m 5 -X "$method" -H "Content-Type: application/json" -d "$data" -w "\n%{http_code}" "$BASE$path")
  else
    BODY=$(curl -s -m 5 -X "$method" -w "\n%{http_code}" "$BASE$path")
  fi
  STATUS="${BODY##*$'\n'}"
  BODY="${BODY%$'\n'*}"
}

echo "=== POST /api/tasks (create) ==="
req POST /tasks '{"title":"Buy groceries","due_date":"2026-12-10"}'
check "create minimal (defaults)" 201 "$STATUS" "$BODY"
echo "   -> $BODY"
T1=$(echo "$BODY" | sed -n 's/.*"id":\([0-9]*\).*/\1/p')

req POST /tasks '{"title":"Ship the release","priority":"high","status":"in_progress","due_date":"2026-12-31"}'
check "create full" 201 "$STATUS" "$BODY"
T2=$(echo "$BODY" | sed -n 's/.*"id":\([0-9]*\).*/\1/p')

req POST /tasks '{"title":"Read book"}'
check "create third (newest-first check)" 201 "$STATUS" "$BODY"

req POST /tasks '{}'
check "create missing title" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"   "}'
check "create blank title" 400 "$STATUS" "$BODY"

LONG=$(python -c "print('x'*101)" 2>/dev/null || printf 'x%.0s' $(seq 1 101))
req POST /tasks "{\"title\":\"$LONG\"}"
check "create 101-char title" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","priority":"urgent"}'
check "create bad priority" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","status":"finished"}'
check "create bad status" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","due_date":"2026-02-30"}'
check "create impossible date" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","due_date":"12/31/2026"}'
check "create bad date format" 400 "$STATUS" "$BODY"

req POST /tasks '{"title": broken json'
check "create malformed JSON" 400 "$STATUS" "$BODY"

echo ""
echo "=== GET /api/tasks (list, filters, search) ==="
req GET /tasks
check "list all" 200 "$STATUS" "$BODY"
FIRST_ID=$(echo "$BODY" | sed -n 's/.*"id":\([0-9]*\).*/\1/p' | head -1)
req GET "/tasks?status=todo"
check "filter status=todo" 200 "$STATUS" "$BODY"
req GET "/tasks?priority=high"
check "filter priority=high" 200 "$STATUS" "$BODY"
req GET "/tasks?q=ship"
check "search q=ship" 200 "$STATUS" "$BODY"
N_SHIP=$(echo "$BODY" | grep -o '"id"' | wc -l)
[ "$N_SHIP" = "1" ] && { PASS=$((PASS+1)); echo "PASS search returns exactly 1"; } || { FAIL=$((FAIL+1)); echo "FAIL search count=$N_SHIP"; }
req GET "/tasks?q=GROCERIES"
check "search case-insensitive" 200 "$STATUS" "$BODY"
N_GROC=$(echo "$BODY" | grep -o '"id"' | wc -l)
[ "$N_GROC" = "1" ] && { PASS=$((PASS+1)); echo "PASS case-insensitive returns 1"; } || { FAIL=$((FAIL+1)); echo "FAIL case-insensitive count=$N_GROC"; }
req GET "/tasks?q=100%25"
check "search literal percent" 200 "$STATUS" "$BODY"
req GET "/tasks?status=weird"
check "invalid status filter" 400 "$STATUS" "$BODY"
req GET "/tasks?priority=asap"
check "invalid priority filter" 400 "$STATUS" "$BODY"

echo ""
echo "=== GET /api/tasks/{id} ==="
req GET "/tasks/$T1"
check "get existing" 200 "$STATUS" "$BODY"
req GET "/tasks/999999"
check "get missing -> 404" 404 "$STATUS" "$BODY"
req GET "/tasks/abc"
check "get non-numeric id -> 400" 400 "$STATUS" "$BODY"
req GET "/tasks/0"
check "get zero id -> 400" 400 "$STATUS" "$BODY"
req GET "/tasks/-5"
check "get negative id -> 400" 400 "$STATUS" "$BODY"

echo ""
echo "=== PUT /api/tasks/{id} ==="
req PUT "/tasks/$T1" '{"title":"Buy groceries online","priority":"high","status":"done","due_date":"2026-12-24"}'
check "update full" 200 "$STATUS" "$BODY"
req PUT "/tasks/$T1" '{"status":"in_progress"}'
check "update partial (status only)" 200 "$STATUS" "$BODY"
req PUT "/tasks/$T1" '{"due_date":""}'
check "update clears due_date" 200 "$STATUS" "$BODY"
echo "$BODY" | grep -q '"due_date":null' && { PASS=$((PASS+1)); echo "PASS due_date is null"; } || { FAIL=$((FAIL+1)); echo "FAIL due_date not null: $BODY"; }
req PUT "/tasks/$T1" '{"title":""}'
check "update blank title -> 400" 400 "$STATUS" "$BODY"
req PUT "/tasks/$T1" '{"priority":"urgent"}'
check "update bad priority -> 400" 400 "$STATUS" "$BODY"
req PUT "/tasks/999999" '{"title":"ghost"}'
check "update missing -> 404" 404 "$STATUS" "$BODY"
req PUT "/tasks/xyz" '{"title":"ghost"}'
check "update bad id -> 400" 400 "$STATUS" "$BODY"

echo ""
echo "=== GET /api/stats ==="
req GET /stats
check "stats" 200 "$STATUS" "$BODY"
echo "   -> $BODY"

echo ""
echo "=== DELETE /api/tasks/{id} ==="
req DELETE "/tasks/$T1"
check "delete existing -> 204" 204 "$STATUS" "$BODY"
[ -z "$BODY" ] && { PASS=$((PASS+1)); echo "PASS delete body empty"; } || { FAIL=$((FAIL+1)); echo "FAIL delete body not empty: $BODY"; }
req DELETE "/tasks/$T1"
check "delete again -> 404" 404 "$STATUS" "$BODY"
req DELETE "/tasks/abc"
check "delete bad id -> 400" 400 "$STATUS" "$BODY"

echo ""
echo "=== newest-first ordering ==="
req GET /tasks
IDS=$(echo "$BODY" | grep -o '"id":[0-9]*' | cut -d: -f2)
echo "   ids (newest first): $(echo $IDS)"
if [ "$(echo $IDS | awk '{print $1}')" -gt "$(echo $IDS | awk '{print $NF}')" ]; then
  PASS=$((PASS+1)); echo "PASS newest first"
else
  FAIL=$((FAIL+1)); echo "FAIL ordering"
fi

echo ""
echo "=== RESULTS: $PASS passed, $FAIL failed ==="
exit $FAIL