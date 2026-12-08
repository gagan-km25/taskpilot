# 04 — System Architecture

## High-level view

```
                        ┌──────────────────────────────────────────────┐
                        │              Docker network                  │
                        │                                              │
 ┌──────────┐  HTTP     │  ┌─────────────┐   /api/*    ┌────────────┐   │
 │  Browser │ ─────────►│  │   Nginx     │ ───────────► │  Go / Gin  │   │
 │          │ :3000     │  │  (frontend) │  proxy_pass │  (backend) │   │
 └──────────┘           │  │   port 80   │             │  port 8080 │   │
                        │  └──────┬──────┘             └─────┬──────┘   │
                        │         │ static                    │          │
                        │         │ React bundle              │ SQL      │
                        │         ▼                           ▼          │
                        │  /usr/share/nginx/html        ┌──────────┐    │
                        │  (built by Vite,              │PostgreSQL│    │
                        │   multi-stage build)          │   :5432  │    │
                        │                              └──────────┘    │
                        │                               pgdata volume    │
                        └──────────────────────────────────────────────┘
```

## Request flow

1. **Browser → Nginx (`localhost:3000`)** — all traffic enters through the
   published frontend port.
2. **Nginx routing** (`frontend/nginx.conf`):
   - `/api/*` → `proxy_pass http://backend:8080` (path preserved, so Gin
     sees the original `/api/...` URI);
   - anything else → the static React bundle, with `try_files … /index.html`
   as the SPA fallback.
3. **Gin router** (`backend/internal/api/router.go`) — the `/api` group maps
   to handlers; middleware stack is `Logger → Recovery → CORS`.
4. **Handlers** (`backend/internal/api/handlers.go`) — parse and validate:
   `{id}` must be a positive integer (400 otherwise), JSON bodies must decode
   (400), field values must satisfy the rules in
   `backend/internal/models/task.go` (400). Validation failures return
   `{"error": "..."}`.
5. **Store** (`backend/internal/store/store.go`) — every query is
   parameterized SQL against PostgreSQL; filtering, search (`ILIKE` with
   escaped wildcards), newest-first ordering, and the stats aggregation all
   execute in the database. Unknown IDs surface as `ErrNotFound` → 404.
6. **Response** — models serialize directly to JSON; handlers attach the
   contract status code (201/200/204, 400, 404, or 500 on unexpected
   failure).

## Data flow example — filtered search

```
User types "groc" (debounced 300 ms in App.tsx)
  → GET /api/tasks?q=groc           (via Nginx proxy)
    → Gin ListTasks handler         (validates q — free text, no enum)
      → store.ListTasks             (SQL: WHERE title ILIKE '%groc%' ESCAPE '\'
                                     ORDER BY created_at DESC, id DESC)
        → PostgreSQL (index: tasks_title_lower_idx)
      ← []models.Task
    ← 200 OK, JSON array
  → React state → TaskList renders rows
```

## Service responsibilities

| Service | Image | Responsibility | Persists |
| --- | --- | --- | --- |
| `frontend` | nginx:1.27-alpine (from node:22-alpine build) | Serve static bundle; reverse-proxy `/api` | nothing |
| `backend` | alpine:3.21 (from golang:1.25-alpine build), non-root | REST API, validation, SQL | nothing (stateless) |
| `db` | postgres:16-alpine | Single source of truth for all state | `pgdata` volume |

## Startup & migration sequence

1. `docker compose up` starts `db`; its `pg_isready` healthcheck gates the
   rest (`service_healthy`).
2. `backend` starts: `store.Open` retries the connection up to 30×2s (tolerant
   of a slow first boot), then `store.Migrate` runs
   `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS
   description …`, and `CREATE INDEX IF NOT EXISTS` statements — idempotent,
   so existing volumes upgrade in place without data loss.
3. `frontend` starts; Nginx proxies to the backend service name.

## Cross-cutting decisions

- **Server-side everything:** the browser holds only rendered state; every
  filter, search, sort, and stat round-trips through PostgreSQL.
- **Partial PUT semantics:** omitted JSON fields are `nil` pointers, which
  become "don't touch this column" in the SQL update; explicit `""` empties
  `description` but is rejected for `due_date` (a due date cannot be
  cleared, only changed).
- **Two identical proxies:** the Vite dev proxy and Nginx expose the same
  `/api` contract, so the frontend code is identical in dev and prod.
- **No auth by design:** single-user scope means the API is intentionally
  open (see [12-security-review.md](12-security-review.md)).
