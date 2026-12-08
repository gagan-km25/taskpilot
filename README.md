# TaskPilot — Personal Task Tracker

A fast, single-user personal task tracker. No accounts, no roles, no external
integrations — just your tasks, stored safely in PostgreSQL.

- **Frontend** — React 19 + TypeScript, built with Vite, served by Nginx
- **Backend** — Go REST API using the Gin framework
- **Database** — PostgreSQL 16 (all state, filtering, and search run in SQL —
  nothing is persisted or filtered in the browser)

## Quickstart (under 10 minutes)

Requirements: [Docker](https://docs.docker.com/get-docker/) with the Compose
plugin (Docker Desktop includes both).

```bash
git clone https://github.com/gagan-km25/taskpilot.git taskpilot
cd taskpilot
docker compose up --build -d
```

Wait for the three services to report healthy/running:

```bash
docker compose ps
```

Then open **http://localhost:3000** and start adding tasks.

> The first `up --build` takes a few minutes (base images + two builds).
> Subsequent starts are much faster because everything is cached.

When you're done:

```bash
docker compose down          # stop and remove containers
docker compose down -v       # also delete the task data volume
```

## What you get

| Feature | Details |
| --- | --- |
| Stats bar | Live totals from `GET /api/stats`: total / to-do / in-progress / done |
| Filters | Status and priority filter chips plus a debounced title search — all executed in SQL |
| Add / edit | Modal form with client-side validation mirroring the backend rules |
| Quick done | Checkbox on each row toggles the task's done state |
| Delete | Per-task delete with a confirmation dialog |
| States | Distinct loading skeleton, empty state, and API error banner with retry |
| Dark mode | Follows your OS preference automatically |

## HTTP API

Base URL: `/api` (the Nginx reverse proxy and the Vite dev proxy both forward
`/api` unchanged to the Go backend on port `8080`).

### `POST /api/tasks` — create a task

Request body (JSON):

```json
{
  "title": "Buy groceries",
  "description": "Milk, eggs, and the good bread from the bakery",
  "priority": "medium",
  "status": "todo",
  "due_date": "2026-12-10"
}
```

| Field | Rules |
| --- | --- |
| `title` | **Required**, trimmed, at most **100 characters** |
| `description` | Optional free-text details, trimmed; empty string when omitted |
| `priority` | Optional: `low` \| `medium` \| `high` (default `medium`) |
| `status` | Optional: `todo` \| `in_progress` \| `done` (default `todo`) |
| `due_date` | **Required**, format `YYYY-MM-DD`, must be a real calendar date |

Every response (create, get, list, update) includes `description` as a
string — empty when the task has none.

| Status | Meaning |
| --- | --- |
| `201 Created` | Task stored; the created task (with `id`, timestamps) is returned |
| `400 Bad Request` | Validation failed (missing/blank/overlong title, missing/blank/invalid `due_date`, invalid priority/status, non-string `description`, or malformed JSON); body is `{"error": "..."}` |
| `500 Internal Server Error` | Unexpected server or database failure; body is `{"error": "..."}` |

### `GET /api/tasks` — list tasks

Query parameters (all optional, combined with AND):

| Parameter | Rules |
| --- | --- |
| `status` | `todo` \| `in_progress` \| `done` |
| `priority` | `low` \| `medium` \| `high` |
| `q` | Case-insensitive substring search on the title (`%`/`_` matched literally) |

Tasks are always returned **newest first** (`created_at DESC, id DESC`).

| Status | Meaning |
| --- | --- |
| `200 OK` | JSON array of tasks (possibly empty) |
| `400 Bad Request` | Unknown `status` or `priority` filter value |
| `500 Internal Server Error` | Unexpected server or database failure |

### `GET /api/tasks/{id}` — fetch one task

| Status | Meaning |
| --- | --- |
| `200 OK` | The task |
| `400 Bad Request` | `{id}` is not a positive integer |
| `404 Not Found` | No task with that `{id}` |
| `500 Internal Server Error` | Unexpected server or database failure |

### `PUT /api/tasks/{id}` — update a task

Partial updates: send only the fields you want to change (same rules as
create). Omitted fields keep their stored values — including `description`
and `due_date` — so `{"status": "done"}` marks a task done without touching
anything else; sending `""` for `description` empties it, while sending `""`
for `due_date` is rejected with 400 (a due date, once set, cannot be
cleared — omit the field to keep it).

| Status | Meaning |
| --- | --- |
| `200 OK` | Updated task returned |
| `400 Bad Request` | Invalid `{id}` or a provided field fails validation |
| `404 Not Found` | No task with that `{id}` |
| `500 Internal Server Error` | Unexpected server or database failure |

### `DELETE /api/tasks/{id}` — delete a task

| Status | Meaning |
| --- | --- |
| `204 No Content` | Deleted (empty response body) |
| `400 Bad Request` | Invalid `{id}` |
| `404 Not Found` | No task with that `{id}` |
| `500 Internal Server Error` | Unexpected server or database failure |

### `GET /api/stats` — task counters

Aggregated by SQL in a single query.

| Status | Meaning |
| --- | --- |
| `200 OK` | `{"total": n, "todo": n, "in_progress": n, "done": n}` |
| `500 Internal Server Error` | Unexpected server or database failure |

### Error format

Every failure returns JSON: `{"error": "<human-readable message>"}`.

### Try it with curl

```bash
BASE=http://localhost:3000/api

# Create (with an optional description)
curl -s -X POST "$BASE/tasks" -H "Content-Type: application/json" \
  -d '{"title":"Buy groceries","description":"Milk, eggs, bread","due_date":"2026-12-10"}'

# List (newest first)
curl -s "$BASE/tasks"

# Filter and search — all server-side
curl -s "$BASE/tasks?status=todo&priority=high"
curl -s "$BASE/tasks?q=groc"        # case-insensitive

# Stats
curl -s "$BASE/stats"

# Update (partial: only the status changes — description and other
# omitted fields keep their stored values)
curl -s -X PUT "$BASE/tasks/1" -H "Content-Type: application/json" \
  -d '{"status":"done"}'

# Update just the description
curl -s -X PUT "$BASE/tasks/1" -H "Content-Type: application/json" \
  -d '{"description":"Also get coffee"}'

# Delete (204, no body)
curl -si -X DELETE "$BASE/tasks/1"
```

## Local development (without Docker)

Run the three pieces directly. Any PostgreSQL 14+ works.

```bash
# 1. Database — create a database, e.g.:
createdb taskpilot

# 2. Backend — the schema and indexes auto-create on startup.
cd backend
DATABASE_URL="postgres://<user>:<password>@localhost:5432/taskpilot?sslmode=disable" go run ./cmd/server
#   Listens on :8080. Retries the DB connection for 60s, so either order works.

# 3. Frontend — Vite dev server on :5173, /api proxied to :8080.
cd ../frontend
npm install
npm run dev
```

Open http://localhost:5173.

`DATABASE_URL` can be replaced by the individual `DB_HOST`, `DB_PORT`,
`DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_SSLMODE` variables — the same
defaults `docker-compose.yml` uses.

### Useful checks

```bash
cd backend && go build ./...     # compiles cleanly
cd frontend && npm run build     # TypeScript check + production build
bash backend/scripts/api_tests.sh  # 64-assertion curl suite against :3000 (BASE_URL overridable)
```

## Project structure

```
.
├── docker-compose.yml        # db + backend + frontend (app on port 3000)
├── backend/
│   ├── Dockerfile            # multi-stage Go build → Alpine runtime
│   ├── cmd/server/main.go    # config, startup retry loop, graceful shutdown
│   ├── internal/api/         # Gin routes + handlers (status-code contract)
│   ├── internal/models/      # Task entity + validation rules
│   ├── internal/store/       # PostgreSQL: schema, queries, filters, stats
│   └── scripts/api_tests.sh  # end-to-end API test suite
└── frontend/
    ├── Dockerfile            # multi-stage build → Nginx
    ├── nginx.conf            # static bundle + /api reverse proxy
    └── src/
        ├── App.tsx           # state, data fetching, mutations
        ├── api.ts            # typed API client
        └── components/       # stats bar, filters, list, modal, dialogs
```

## Data model

The `tasks` table (created automatically on startup):

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `BIGSERIAL` | primary key |
| `title` | `VARCHAR(100)` | not null |
| `description` | `TEXT` | not null, default `''`; optional free-text details |
| `priority` | `VARCHAR(6)` | `low`/`medium`/`high`, default `medium` (CHECK constraint) |
| `status` | `VARCHAR(11)` | `todo`/`in_progress`/`done`, default `todo` (CHECK constraint) |
| `due_date` | `DATE` | required at the API on create; column stays nullable so legacy rows with `NULL` are unaffected |
| `created_at` | `TIMESTAMPTZ` | default `now()` |
| `updated_at` | `TIMESTAMPTZ` | default `now()`, set on every update |

Indexes back each access path: status, priority, `lower(title)` for search,
and `created_at DESC` for the default ordering.

## Documentation

The [`docs/`](docs/) directory contains the full project documentation suite:

| Document | Contents |
| --- | --- |
| [01-assignment-overview.md](docs/01-assignment-overview.md) | Problem statement, mandatory stack, scope, deliverables |
| [02-requirements.md](docs/02-requirements.md) | Functional (Q1–Q4) and non-functional requirements mapped to code |
| [03-user-stories.md](docs/03-user-stories.md) | User stories with acceptance criteria for every task operation |
| [04-architecture.md](docs/04-architecture.md) | Architecture diagram; Browser → Nginx :3000 → Go/Gin :8080 → PostgreSQL :5432 |
| [05-prompt-log.md](docs/05-prompt-log.md) | Chronological log of the prompts that built the project |
| [06-test-plan.md](docs/06-test-plan.md) | API test suite coverage, validation edge cases, manual UI matrix |
| [07-sprint-plan.md](docs/07-sprint-plan.md) | Delivery milestones aligned with the Git commit history |
| [08-known-issues.md](docs/08-known-issues.md) | Known limitations, intentional non-goals, future improvements |
| [09-sdlc-deliverables.md](docs/09-sdlc-deliverables.md) | SDLC phase-to-artifact traceability matrix |
| [10-api-reference.md](docs/10-api-reference.md) | Full REST specification (incl. `description`, all status codes) |
| [11-database-design.md](docs/11-database-design.md) | DDL, constraints, indexes, and the SQL query catalog |
| [12-security-review.md](docs/12-security-review.md) | Parameterized SQL, LIKE escaping, validation, container hardening |
| [13-acceptance-checklist.md](docs/13-acceptance-checklist.md) | Q1–Q4 verification with evidence paths |
| [14-execution-commands.md](docs/14-execution-commands.md) | Compose, local dev, test suite, and database inspection commands |
| [15-claude-code-usage.md](docs/15-claude-code-usage.md) | How Claude Code was used across the lifecycle |
| [16-demo-script.md](docs/16-demo-script.md) | 3–5 minute step-by-step demo walkthrough script |
| [17-troubleshooting-guide.md](docs/17-troubleshooting-guide.md) | Docker, ports, migrations, and logs troubleshooting |
| [ACCEPTANCE_CHECKLIST.md](docs/ACCEPTANCE_CHECKLIST.md) | Concise evaluator sign-off checklist |
| [API.md](docs/API.md) | Quick-reference endpoint + curl cheat sheet |
