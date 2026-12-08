# 13 — Acceptance Checklist (Q1–Q4 + Constraints)

Every acceptance criterion with its evidence path. "Verified" means the check
was executed against the running system; commands to reproduce are in
[14-execution-commands.md](14-execution-commands.md).

## Q1 — Stack & constraints

| ✔ | Criterion | Evidence |
| --- | --- | --- |
| ✔ | React + TypeScript (Vite) frontend | `frontend/package.json` (Vite + React 19 + TS), `vite.config.ts` |
| ✔ | Go + Gin backend | `backend/go.mod` (gin v1.12), `backend/internal/api/` |
| ✔ | PostgreSQL database | `docker-compose.yml` `db: postgres:16-alpine`; all queries in `backend/internal/store/store.go` |
| ✔ | Single-user: no auth/roles/integrations | No auth code exists anywhere in `backend/` or `frontend/src/` |
| ✔ | All state, filtering, search in PostgreSQL | No browser persistence (no localStorage/indexedDB — `grep -r "localStorage" frontend/src` is empty); `ListTasks`/`GetStats` are SQL |
| ✔ | Meaningful commits per phase | `git log --oneline`: backend `7bc92a0`, frontend `70847e8`, Docker/README `d991f4a`, description `eb917c1`, tests/README `8d5487a`, docs (latest) |

## Q2 — Backend

| ✔ | Criterion | Evidence |
| --- | --- | --- |
| ✔ | POST /api/tasks → 201; title required & ≤100; priority enum; due_date required YYYY-MM-DD; status defaults todo | `handlers.CreateTask`, `models.ValidateForCreate`; suite: "create minimal (defaults)" through "malformed JSON" plus the due_date-required 400s — 201s and 400s all green |
| ✔ | GET /api/tasks?status=&priority=&q= → 200; newest first; server-side filtering; case-insensitive title search | `store.ListTasks` (SQL WHERE/ORDER/ILIKE); suite: filters, `q=GROCERIES` case-insensitive, ZZPROBE newest-first probe |
| ✔ | 400 on invalid filter values | Suite: "invalid status filter", "invalid priority filter" |
| ✔ | GET /api/tasks/{id} → 200 / 400 invalid / 404 missing | `parseID`, `store.ErrNotFound`; suite: five ID-path assertions |
| ✔ | PUT /api/tasks/{id} → 200 / 400 / 404; partial updates preserve omitted fields | `models.ValidateForUpdate`, `store.UpdateTask` nil-column skip; suite: "omitted title preserved", "omitted description preserved on partial PUT" |
| ✔ | DELETE /api/tasks/{id} → 204 / 400 / 404, empty body | Suite: "delete existing → 204", "delete body empty", "delete again → 404", "bad id → 400" |
| ✔ | GET /api/stats → 200 total/todo/in_progress/done from SQL | `store.GetStats` (`COUNT(*) FILTER`); suite: "stats" |
| ✔ | Table + indexes auto-created on startup with retry loop | `schemaStatements`, `store.Open` (30×2s); live volume shows all indexes (`\d tasks`) |
| ✔ | `go mod tidy` + `go build ./...` succeed | Both run clean (also `go vet ./...`) |

## Q3 — Frontend

| ✔ | Criterion | Evidence |
| --- | --- | --- |
| ✔ | Stats bar from GET /api/stats | `frontend/src/components/StatsBar.tsx` (Total / To do / In progress / Done tiles) |
| ✔ | Filter chips (status: All/todo/in-progress/done; priority: All/low/medium/high) | `frontend/src/components/FilterBar.tsx` |
| ✔ | Debounced search wired to GET /api/tasks | `App.tsx` — 300 ms debounce + AbortController on stale requests |
| ✔ | Add/Edit modal, client-side validation mirroring backend (title required, ≤100 chars) | `TaskModal.tsx` — required check, live `n/100` counter, inline errors |
| ✔ | Quick mark-done checkbox (PUT) | `TaskList.tsx` → `App.handleToggle` → `api.updateTask({status})` |
| ✔ | Delete button with confirmation dialog (DELETE) | `TaskList.tsx` → `ConfirmDialog.tsx` → `api.deleteTask` |
| ✔ | Distinct loading state | `Skeleton.tsx` (first fetch only) |
| ✔ | Empty state "No tasks yet — add your first!" | `EmptyState.tsx` — exact string; visually verified |
| ✔ | API error banner with retry | `ErrorBanner.tsx` ("Something went wrong" + "Try again"); visually verified with backend stopped |
| ✔ | /api proxies cleanly (Vite dev + Nginx prod) | `vite.config.ts` proxy → :8080; `frontend/nginx.conf` → `backend:8080` |
| ✔ | `npm install && npm run build` without TypeScript errors | Strict `tsc -b && vite build` — clean |

## Q4 — Containerization & docs

| ✔ | Criterion | Evidence |
| --- | --- | --- |
| ✔ | backend/Dockerfile | Multi-stage golang:1.25-alpine → non-root alpine:3.21 |
| ✔ | frontend/Dockerfile multi-stage + Nginx /api reverse proxy | node:22-alpine build → nginx:1.27-alpine + `nginx.conf` |
| ✔ | docker-compose.yml: db (postgres:16-alpine, healthcheck), backend, frontend on 3000 | `docker-compose.yml`; live: `docker compose ps` shows all three, db `(healthy)`, port `3000:80` |
| ✔ | README with HTTP status documentation + <10-min quickstart | `README.md` — quickstart, per-endpoint status tables (now incl. 500) |
| ✔ | `docker compose up --build -d` tested; endpoints verified with curl; test data cleaned | Suite run on the rebuilt stack (latest: 2026-12-08): **64/64 pass**, "no test data left behind" (stats before == after) |

## Constraints & quality

| ✔ | Criterion | Evidence |
| --- | --- | --- |
| ✔ | No authentication anywhere | Absence of auth code; deliberate (Q1 scope) |
| ✔ | No roles / external integrations | No third-party runtime calls in either codebase |
| ✔ | Description column migrated in place on existing volume | `\d tasks` on the 2-day-old live volume shows `description text NOT NULL DEFAULT ''` |
| ✔ | Suite safe on shared data | `api_tests.sh` EXIT-trap deletes only IDs it created; stats-equality assertion proves zero residue |
| ✔ | Accessibility basics | Labeled controls, `aria-*` on chips/checkbox/dialogs, visible focus rings, `prefers-reduced-motion` support (`frontend/src/index.css`) |

## How to re-verify everything in ~5 minutes

```bash
docker compose up --build -d && docker compose ps   # stack healthy
bash backend/scripts/api_tests.sh                    # expect: 64 passed, 0 failed
curl -s http://localhost:3000/api/stats              # {"total":0,...} — no residue
```
