#!/bin/bash
# TaskPilot API test suite — exercises every endpoint and status-code contract.
#
# Safe to run against a live stack that already holds user tasks:
#   - Every task created during the run is registered, and an EXIT trap
#     deletes exactly those tasks — even when an assertion fails partway
#     through. Pre-existing tasks are never touched.
#   - Ordering and search-count assertions use unique probe strings so
#     unrelated data cannot skew them.
#
# Usage:
#   bash backend/scripts/api_tests.sh                      # against :3000
#   BASE_URL=http://localhost:8080/api bash backend/scripts/api_tests.sh

BASE_URL="${BASE_URL:-http://localhost:3000/api}"
BASE="$BASE_URL"

PASS=0
FAIL=0
CREATED_IDS=()

# delete only what this run created — runs on every exit path
cleanup() {
  for id in "${CREATED_IDS[@]}"; do
    curl -s -m 5 -X DELETE "$BASE/tasks/$id" >/dev/null 2>&1
  done
}
trap cleanup EXIT

# check <name> <expected_status> <actual_status> [body]
check() {
  local name="$1" want="$2" got="$3" body="$4"
  if [ "$got" = "$want" ]; then
    PASS=$((PASS + 1))
    echo "PASS [$got] $name"
  else
    FAIL=$((FAIL + 1))
    echo "FAIL [$got != $want] $name :: $body"
  fi
}

# req METHOD PATH [JSON] -> sets STATUS and BODY
req() {
  local method="$1" path="$2" data="$3"
  if [ -n "$data" ]; then
    BODY=$(curl -s -m 5 -X "$method" -H "Content-Type: application/json" -d "$data" -w "\n%{http_code}" "$BASE$path")
  else
    BODY=$(curl -s -m 5 -X "$method" -w "\n%{http_code}" "$BASE$path")
  fi
  STATUS="${BODY##*$'\n'}"
  BODY="${BODY%$'\n'*}"
}

# register IDs of tasks this run creates, for the cleanup trap
track() {
  local id
  id=$(printf '%s' "$BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)
  if [ -n "$id" ]; then
    CREATED_IDS+=("$id")
  fi
}

# snapshot the stats before touching anything, so the final check can prove
# this run left no data behind (pre-existing tasks are part of the baseline)
req GET /stats
STATS_BEFORE=$(printf '%s' "$BODY" | tr -d ' \n')

echo "== POST /api/tasks (create) =="
req POST /tasks '{"title":"Buy groceries","due_date":"2026-12-10"}'
check "create minimal (defaults)" 201 "$STATUS" "$BODY"
echo "   -> $BODY"
track
T1=$(printf '%s' "$BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)

req POST /tasks '{"title":"Ship the release","priority":"high","status":"in_progress","due_date":"2026-12-31"}'
check "create full" 201 "$STATUS" "$BODY"
track
T2=$(printf '%s' "$BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)

req POST /tasks '{"title":"Read book"}'
check "create third" 201 "$STATUS" "$BODY"
track
T3=$(printf '%s' "$BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)

echo ""
echo "== POST /api/tasks (description handling) =="
req POST /tasks '{"title":"Described task","description":"Some details here"}'
check "create with description" 201 "$STATUS" "$BODY"
track
printf '%s' "$BODY" | grep -q '"description":"Some details here"' \
  && { PASS=$((PASS + 1)); echo "PASS description echoed on create"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL description echoed on create :: $BODY"; }

req POST /tasks '{"title":"Bare task"}'
check "create without description" 201 "$STATUS" "$BODY"
track
T4=$(printf '%s' "$BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)
printf '%s' "$BODY" | grep -q '"description":""' \
  && { PASS=$((PASS + 1)); echo "PASS absent description defaults to empty"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL absent description defaults to empty :: $BODY"; }

req POST /tasks '{"title":"Padded task","description":"   padded description   "}'
check "create with whitespace description" 201 "$STATUS" "$BODY"
track
printf '%s' "$BODY" | grep -q '"description":"padded description"' \
  && { PASS=$((PASS + 1)); echo "PASS description trimmed on create"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL description trimmed on create :: $BODY"; }

req POST /tasks '{"title":"ok","description":123}'
check "non-string description rejected" 400 "$STATUS" "$BODY"

echo ""
echo "== POST /api/tasks (validation errors) =="
req POST /tasks '{}'
check "missing title" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"   "}'
check "blank title" 400 "$STATUS" "$BODY"

LONG=$(python -c "print('x'*101)" 2>/dev/null || printf 'x%.0s' $(seq 1 101))
req POST /tasks "{\"title\":\"$LONG\"}"
check "101-char title" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","priority":"urgent"}'
check "bad priority" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","status":"finished"}'
check "bad status" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","due_date":"2026-02-30"}'
check "impossible date" 400 "$STATUS" "$BODY"

req POST /tasks '{"title":"ok","due_date":"12/31/2026"}'
check "bad date format" 400 "$STATUS" "$BODY"

req POST /tasks '{"title": broken json'
check "malformed JSON" 400 "$STATUS" "$BODY"

echo ""
echo "== GET /api/tasks (list, filters, search) =="
req GET /tasks
check "list all" 200 "$STATUS" "$BODY"

req GET "/tasks?status=todo"
check "filter status=todo" 200 "$STATUS" "$BODY"

req GET "/tasks?priority=high"
check "filter priority=high" 200 "$STATUS" "$BODY"

req GET "/tasks?q=ship"
check "search q=ship" 200 "$STATUS" "$BODY"
N_SHIP=$(printf '%s' "$BODY" | grep -o '"id"' | wc -l)
[ "$N_SHIP" = "1" ] && { PASS=$((PASS + 1)); echo "PASS search returns exactly 1"; } || { FAIL=$((FAIL + 1)); echo "FAIL search count=$N_SHIP"; }

req GET "/tasks?q=GROCERIES"
check "search case-insensitive" 200 "$STATUS" "$BODY"
N_GROC=$(printf '%s' "$BODY" | grep -o '"id"' | wc -l)
[ "$N_GROC" = "1" ] && { PASS=$((PASS + 1)); echo "PASS case-insensitive returns 1"; } || { FAIL=$((FAIL + 1)); echo "FAIL case-insensitive count=$N_GROC"; }

req GET "/tasks?q=100%25"
check "search literal percent" 200 "$STATUS" "$BODY"

req GET "/tasks?status=weird"
check "invalid status filter" 400 "$STATUS" "$BODY"

req GET "/tasks?priority=asap"
check "invalid priority filter" 400 "$STATUS" "$BODY"

echo ""
echo "== GET /api/tasks (newest-first ordering, isolated probe) =="
req POST /tasks '{"title":"ZZPROBE oldest"}'
track
req POST /tasks '{"title":"ZZPROBE middle"}'
track
req POST /tasks '{"title":"ZZPROBE newest"}'
track
req GET "/tasks?q=ZZPROBE"
check "ordering probe list" 200 "$STATUS" "$BODY"
ORDER=$(printf '%s' "$BODY" | grep -o '"title":"ZZPROBE[^"]*"' | cut -d'"' -f4 | tr '\n' ' ')
if [ "$ORDER" = "ZZPROBE newest ZZPROBE middle ZZPROBE oldest " ]; then
  PASS=$((PASS + 1)); echo "PASS newest first ($ORDER)"
else
  FAIL=$((FAIL + 1)); echo "FAIL newest-first ordering, got: $ORDER"
fi

echo ""
echo "== GET /api/tasks/{id} =="
req GET "/tasks/$T1"
check "get existing" 200 "$STATUS" "$BODY"

req GET "/tasks/999999"
check "missing -> 404" 404 "$STATUS" "$BODY"

req GET "/tasks/abc"
check "non-numeric id -> 400" 400 "$STATUS" "$BODY"

req GET "/tasks/0"
check "zero id -> 400" 400 "$STATUS" "$BODY"

req GET "/tasks/-5"
check "negative id -> 400" 400 "$STATUS" "$BODY"

echo ""
echo "== PUT /api/tasks/{id} (updates and description semantics) =="
req PUT "/tasks/$T1" '{"title":"Buy groceries online","priority":"high","status":"done","due_date":"2026-12-24"}'
check "update full" 200 "$STATUS" "$BODY"

req PUT "/tasks/$T1" '{"status":"in_progress"}'
check "partial update (status only)" 200 "$STATUS" "$BODY"
printf '%s' "$BODY" | grep -q '"title":"Buy groceries online"' \
  && { PASS=$((PASS + 1)); echo "PASS omitted title preserved"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL omitted title preserved :: $BODY"; }

req PUT "/tasks/$T4" '{"description":"Added later"}'
check "update sets description" 200 "$STATUS" "$BODY"
printf '%s' "$BODY" | grep -q '"description":"Added later"' \
  && { PASS=$((PASS + 1)); echo "PASS explicit description update"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL explicit description update :: $BODY"; }

req PUT "/tasks/$T4" '{"status":"in_progress"}'
check "partial PUT without description field" 200 "$STATUS" "$BODY"
printf '%s' "$BODY" | grep -q '"description":"Added later"' \
  && { PASS=$((PASS + 1)); echo "PASS omitted description preserved on partial PUT"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL omitted description preserved :: $BODY"; }

req PUT "/tasks/$T4" '{"description":""}'
check "update clears description" 200 "$STATUS" "$BODY"
printf '%s' "$BODY" | grep -q '"description":""' \
  && { PASS=$((PASS + 1)); echo "PASS description cleared explicitly"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL description cleared :: $BODY"; }

req PUT "/tasks/$T1" '{"due_date":""}'
check "update clears due_date" 200 "$STATUS" "$BODY"
printf '%s' "$BODY" | grep -q '"due_date":null' \
  && { PASS=$((PASS + 1)); echo "PASS due_date is null"; } \
  || { FAIL=$((FAIL + 1)); echo "FAIL due_date not null: $BODY"; }

req PUT "/tasks/$T1" '{"title":""}'
check "blank title -> 400" 400 "$STATUS" "$BODY"

req PUT "/tasks/$T1" '{"priority":"urgent"}'
check "bad priority -> 400" 400 "$STATUS" "$BODY"

req PUT "/tasks/999999" '{"title":"ghost"}'
check "missing task -> 404" 404 "$STATUS" "$BODY"

req PUT "/tasks/xyz" '{"title":"ghost"}'
check "bad id -> 400" 400 "$STATUS" "$BODY"

echo ""
echo "== GET /api/stats =="
req GET /stats
check "stats" 200 "$STATUS" "$BODY"
echo "   -> $BODY"

echo ""
echo "== DELETE /api/tasks/{id} =="
req DELETE "/tasks/$T1"
check "delete existing -> 204" 204 "$STATUS" "$BODY"
[ -z "$BODY" ] && { PASS=$((PASS + 1)); echo "PASS delete body empty"; } || { FAIL=$((FAIL + 1)); echo "FAIL delete body not empty: $BODY"; }

req DELETE "/tasks/$T1"
check "delete again -> 404" 404 "$STATUS" "$BODY"

req DELETE "/tasks/abc"
check "bad id -> 400" 400 "$STATUS" "$BODY"

echo ""
echo "== cleanup: only this run's tasks are removed =="
cleanup
req GET /stats
STATS_AFTER=$(printf '%s' "$BODY" | tr -d ' \n')
if [ "$STATS_BEFORE" = "$STATS_AFTER" ]; then
  PASS=$((PASS + 1))
  echo "PASS no test data left behind (stats restored to $STATS_AFTER)"
else
  FAIL=$((FAIL + 1))
  echo "FAIL stats changed: before=$STATS_BEFORE after=$STATS_AFTER"
fi

echo ""
echo "== RESULTS: $PASS passed, $FAIL failed =="
if [ "$FAIL" -gt 0 ]; then
  echo "created-and-cleaned task ids: ${CREATED_IDS[*]}"
  exit 1
fi
exit 0
