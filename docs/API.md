# API — Quick Reference

Cheat sheet for the TaskPilot REST API. Full specification:
[10-api-reference.md](10-api-reference.md).

**Base URL:** `http://localhost:3000/api` (compose stack) ·
`http://localhost:8080/api` (bare Go server)
**Auth:** none · **Errors:** `{"error": "..."}` · **All list results are
newest first.**

## Endpoints at a glance

| Method & path | Purpose | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/tasks` | Create | `201` + task | `400` invalid input · `500` |
| `GET /api/tasks?status=&priority=&q=` | List / filter / search | `200` + array | `400` invalid filter · `500` |
| `GET /api/tasks/{id}` | Fetch one | `200` + task | `400` bad id · `404` missing · `500` |
| `PUT /api/tasks/{id}` | Update (partial OK) | `200` + task | `400` bad id/input · `404` missing · `500` |
| `DELETE /api/tasks/{id}` | Delete | `204` empty | `400` bad id · `404` missing · `500` |
| `GET /api/stats` | Counts | `200` + stats | `500` |

## Task shape

```json
{
  "id": 1,
  "title": "Buy groceries",
  "description": "Milk, eggs, bread",
  "priority": "medium",        // low | medium | high   (default medium)
  "status": "todo",            // todo | in_progress | done (default todo)
  "due_date": "2026-12-10",    // required on create; YYYY-MM-DD
  "created_at": "…", "updated_at": "…"
}
```

**Rules:** title required, ≤100 chars; description optional free text
(trimmed, `""` default); **due_date required**, a real `YYYY-MM-DD` calendar
date.
**Partial PUT:** omitted fields keep their stored values — `description` and
`due_date` included; `"description": ""` empties it; `"due_date": ""` is
rejected with 400 (a date can be changed, never cleared).

## curl walkthrough

```bash
BASE=http://localhost:3000/api

# --- Create (201) ---
curl -s -X POST "$BASE/tasks" -H "Content-Type: application/json" \
  -d '{"title":"Buy groceries","description":"Milk, eggs","due_date":"2026-12-10"}'

# --- List newest first (200) ---
curl -s "$BASE/tasks"

# --- Filter + search, all in SQL (200) ---
curl -s "$BASE/tasks?status=todo&priority=high"
curl -s "$BASE/tasks?q=groc"                 # case-insensitive

# --- Stats (200) ---
curl -s "$BASE/stats"
# {"total":1,"todo":1,"in_progress":0,"done":0}

# --- Partial update: only status changes; description etc. preserved (200) ---
curl -s -X PUT "$BASE/tasks/1" -H "Content-Type: application/json" \
  -d '{"status":"done"}'

# --- Update only the description (200) ---
curl -s -X PUT "$BASE/tasks/1" -H "Content-Type: application/json" \
  -d '{"description":"Also coffee"}'

# --- Delete (204, empty body) ---
curl -si -X DELETE "$BASE/tasks/1"
```

## Error examples

```bash
curl -s -X POST "$BASE/tasks" -H "Content-Type: application/json" -d '{}'
# 400 {"error":"title: is required; due_date: is required"}

curl -s -X POST "$BASE/tasks" -H "Content-Type: application/json" \
  -d '{"title":"x","due_date":""}'
# 400 {"error":"due_date: is required"}

curl -s -X POST "$BASE/tasks" -H "Content-Type: application/json" \
  -d '{"title":"x","priority":"urgent"}'
# 400 {"error":"priority: must be one of low, medium, high"}

curl -s "$BASE/tasks/999999"
# 404 {"error":"task not found"}

curl -s "$BASE/tasks/abc"
# 400 {"error":"invalid task ID: must be a positive integer"}

curl -s "$BASE/tasks?status=weird"
# 400 {"error":"invalid status filter: must be one of todo, in_progress, done"}
```

## Run the full assertion suite

```bash
bash backend/scripts/api_tests.sh
# → RESULTS: 64 passed, 0 failed  (cleans up after itself)
```
