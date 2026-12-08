# 02 — Requirements

Functional requirements are grouped Q1–Q4 following the four numbered sections
of the assignment; each maps to the code that implements it.

## Q1 — Stack & constraints

| # | Requirement | Implementation |
| --- | --- | --- |
| Q1.1 | React + TypeScript (Vite) frontend | `frontend/package.json` (Vite 8, React 19), `vite.config.ts`, strict `tsconfig.app.json` |
| Q1.2 | Go + Gin backend | `backend/go.mod` (Gin v1.12), `backend/internal/api/` |
| Q1.3 | PostgreSQL database | `docker-compose.yml` service `db` (postgres:16-alpine); pgx driver in `internal/store/` |
| Q1.4 | Single-user: no auth, roles, or integrations | No auth middleware anywhere in `internal/api/router.go`; the API is deliberately open |
| Q1.5 | All state, filtering, search in PostgreSQL | No browser storage or in-memory caches; every query in `internal/store/store.go` is SQL (`ListTasks` builds `WHERE`/`ORDER BY` server-side; stats use `COUNT(*) FILTER`) |
| Q1.6 | Meaningful Git commits per phase | Commits `7bc92a0` (backend), `70847e8` (frontend), `d991f4a` (Docker/README), `eb917c1` (description), plus test/docs commits |

## Q2 — Backend

| # | Requirement | Implementation |
| --- | --- | --- |
| Q2.1 | `POST /api/tasks` → 201; title required, ≤100 chars; priority in low/medium/high; due_date required `YYYY-MM-DD`; status defaults `todo`; 400 on validation errors | `internal/api/handlers.go CreateTask` + `internal/models/task.go ValidateForCreate` (also: non-string types and malformed JSON → 400) |
| Q2.2 | `GET /api/tasks?status=&priority=&q=` → 200; newest first; server-side filtering; case-insensitive title search; 400 on invalid filters | `ListTasks` handler validates filter values; `store.ListTasks` parameterizes `status`, `priority`, `ILIKE` with escaped wildcards; `ORDER BY created_at DESC, id DESC` |
| Q2.3 | `GET /api/tasks/{id}` → 200 / 400 invalid ID / 404 not found | `parseID` + `store.GetTask` (`ErrNotFound` → 404) |
| Q2.4 | `PUT /api/tasks/{id}` → 200 / 400 invalid ID or validation / 404 | `UpdateTask` handler; partial updates preserve omitted fields; explicit `""` clears `description` but is rejected (400) for `due_date` |
| Q2.5 | `DELETE /api/tasks/{id}` → 204 / 400 / 404 | `DeleteTask` handler + `RowsAffected` check |
| Q2.6 | `GET /api/stats` → 200 with total/todo/in_progress/done from SQL | `store.GetStats` — one `COUNT(*) FILTER (WHERE …)` query |
| Q2.7 | Auto-create table and indexes on startup with retry loop | `schemaStatements` in `store.go` (CREATE TABLE/INDEX IF NOT EXISTS, ALTER TABLE for the description migration); `store.Open` retries 30×2s |
| Q2.8 | `go mod tidy` and `go build ./…` succeed | Verified during development; both clean |

## Q3 — Frontend

| # | Requirement | Implementation |
| --- | --- | --- |
| Q3.1 | Stats bar from `GET /api/stats` | `components/StatsBar.tsx` — four tiles (total / to do / in progress / done) |
| Q3.2 | Filter chips for status and priority + debounced search wired to `GET /api/tasks` | `components/FilterBar.tsx`; 300 ms debounce in `App.tsx`; in-flight requests aborted so stale responses can't win |
| Q3.3 | Add/Edit modal with client-side validation mirroring backend (title required, ≤100 chars) | `components/TaskModal.tsx` — live character counter, inline errors |
| Q3.4 | Quick mark-done checkbox (PUT) and delete with confirmation dialog (DELETE) | `TaskList.tsx` checkbox → `App.handleToggle`; `ConfirmDialog.tsx` → `api.deleteTask` |
| Q3.5 | Distinct loading, empty ("No tasks yet — add your first!"), and API error banner with retry | `Skeleton.tsx`, `EmptyState.tsx` (exact string), `ErrorBanner.tsx` (Try again button) |
| Q3.6 | `/api` proxies cleanly to the backend | Dev: `vite.config.ts` proxy → :8080. Prod: `frontend/nginx.conf` reverse-proxies `/api` to the `backend` service |
| Q3.7 | `npm install && npm run build` succeeds without TypeScript errors | Verified — strict mode, `tsc -b && vite build` clean |

## Q4 — Containerization & docs

| # | Requirement | Implementation |
| --- | --- | --- |
| Q4.1 | `backend/Dockerfile` | Multi-stage: golang:1.25-alpine build → static binary → non-root alpine:3.21 |
| Q4.2 | `frontend/Dockerfile` (multi-stage, Nginx, `/api` reverse proxy) | node:22-alpine build → nginx:1.27-alpine + `nginx.conf` |
| Q4.3 | `docker-compose.yml`: `db` (postgres:16-alpine, healthcheck), `backend`, `frontend` on port 3000 | `pg_isready` healthcheck; backend waits for `service_healthy`; frontend publishes `3000:80` |
| Q4.4 | README with HTTP status documentation and a <10-minute quickstart | `README.md` — quickstart, per-endpoint status tables, curl walkthrough |
| Q4.5 | Test `docker compose up --build -d` and verify endpoints with curl, then clean up test data | Live stack verified; `backend/scripts/api_tests.sh` (64 assertions) runs against the stack and deletes only the tasks it created |

## Extension — optional description field

| # | Requirement | Implementation |
| --- | --- | --- |
| E1 | `description TEXT NOT NULL DEFAULT ''` in schema + `ALTER TABLE … IF NOT EXISTS` migration for existing volumes | `schemaStatements` in `internal/store/store.go` |
| E2 | Model/input/patch fields, trimmed on write, preserved when omitted on partial PUT | `internal/models/task.go` (`TaskInput.Description`, both validators); `store.go` INSERT/UPDATE/SELECT |
| E3 | Modal textarea + card display when non-empty | `TaskModal.tsx`, `TaskList.tsx` (`.task-description`, pre-wrap) |

## Non-functional requirements

| Category | Requirement | Implementation |
| --- | --- | --- |
| Correctness | Status codes exactly per contract on every path | Handler-level mapping; 60+ curl assertions |
| Performance | Filter/search paths indexed | Indexes on `status`, `priority`, `lower(title)`, `created_at DESC` |
| Portability | One command runs everything | `docker compose up --build -d`; volumes persist data |
| Accessibility | Keyboard operable, labeled controls, visible focus, reduced-motion support | Native controls, `aria-*` labels, `:focus-visible`, `prefers-reduced-motion` |
| Maintainability | Strict TypeScript, `go vet` clean, small focused packages | `internal/{api,models,store}`, `src/components/` |
