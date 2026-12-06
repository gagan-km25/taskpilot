# 17 — Troubleshooting Guide

Symptom-first guide for Docker, ports, database migrations, and logs.

## Quick diagnostic ladder

1. `docker compose ps` — are all three services **Up**, db `(healthy)`?
2. `curl -s http://localhost:3000/api/stats` — does the API answer through
   Nginx?
3. `docker compose logs --tail 50 backend` — any startup errors?
4. `docker compose exec db psql -U taskpilot -d taskpilot -c "\d tasks"` —
   is the schema present?

---

## Docker / Compose

**`docker: command not found`**
- Docker Desktop isn't on your shell's PATH. On Windows installs it may live
  in `%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin` — add that
  directory to PATH or invoke the executable by full path.
- Also check the engine itself is running: `docker info`.

**`docker compose up` fails building the frontend (`npm ci` errors)**
- Most often stale caches or a Windows line-ending issue with
  `package-lock.json`. Try: `docker compose build --no-cache frontend`.
- Ensure no local `node_modules` is being sent as build context — the
  `frontend/.dockerignore` excludes it; keep it that way.

**Build fails on the backend stage (`go mod download` timeouts)**
- Network egress from the build container is blocked. Retry, or pull the
  `golang:1.25-alpine` image first: `docker pull golang:1.25-alpine`.

**Containers keep restarting**
- `docker compose logs <service>` — the message is usually the db connection
  retry loop (`database not ready (attempt n/30)`). That message during the
  first minute is *normal*; it clears once postgres accepts connections. If
  it exhausts 30 attempts, see the database section below.

## Ports

**`port is already allocated` on 3000 (or 5432)**
- Another service holds the host port. Find it:
  `netstat -ano | findstr :3000` (Windows) / `lsof -i :3000` (macOS/Linux).
- Either stop the other service, or change the compose mapping — edit
  `docker-compose.yml`:
  ```yaml
  frontend:
    ports:
      - "3001:80"        # host port 3001 → container 80
  ```
  Nothing else needs changing; Nginx proxies internally by service name.

**Note:** the db and backend are *not* published to the host in this stack —
only the frontend's port 3000 is. Host port 5432 conflicts come from other
PostgreSQL installations on your machine, not from TaskPilot.

## Database

**Backend log shows `could not connect to database after 30 attempts`**
- The db container must be healthy first: `docker compose ps`. If db shows
  `(health: starting)` forever:
  ```bash
  docker compose logs db
  docker compose exec db pg_isready -U taskpilot -d taskpilot
  ```
- A corrupted volume (e.g., after an abrupt shutdown) usually shows in
  `logs db` as a recovery message; let it finish, or as a last resort reset:
  ```bash
  docker compose down -v && docker compose up --build -d   # deletes ALL data
  ```

**Migration questions ("will my old tasks survive an upgrade?")**
- Yes. Migrations are idempotent and additive: `CREATE TABLE IF NOT
EXISTS`, `CREATE INDEX IF NOT EXISTS`, and
`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT NOT NULL
DEFAULT ''` — existing rows are backfilled with `''`, never dropped or
rewritten. The description upgrade was exercised against a live 2-day-old
volume during development.
- Verify what the backend did on startup:
  ```bash
  docker compose logs backend | grep -i "schema"
  docker compose exec db psql -U taskpilot -d taskpilot -c "\d tasks"
  ```

**Stats/list return 500s after a manual schema edit**
- The API expects the documented schema
  ([11-database-design.md](11-database-design.md)). If you altered columns
  by hand, restore them or reset the volume (`docker compose down -v`).

## Frontend / proxy

**UI loads but API calls fail (`Could not reach the server`)**
- The backend container is down or unhealthy:
  `docker compose ps` → `docker compose logs backend`.
- If you're running the *dev server* (`npm run dev`) instead of the compose
  frontend, it proxies `/api` to `http://localhost:8080` — the Go server must
  be running locally (see [14-execution-commands.md](14-execution-commands.md)
  §5).
- If you open the built bundle via `file://` or a wrong port, `/api` has
  nothing behind it — always go through `http://localhost:3000` (Nginx) or
  `http://localhost:5173` (Vite dev).

**Changes to frontend code don't show up**
- The compose frontend serves the *built* bundle. Rebuild:
  `docker compose up --build -d frontend`. (Or use the dev server for live
  reload.)

## Test suite

**`api_tests.sh` fails all requests with connection errors**
- The stack isn't up or the suite targets the wrong URL. Default is
  `http://localhost:3000/api`; override with
  `BASE_URL=http://localhost:8080/api bash backend/scripts/api_tests.sh` for
  a bare Go server.

**"stats changed" assertion fails**
- Another client (or a person) created/deleted tasks *during* the run — the
  before/after snapshot no longer matches. Re-run when the stack is quiet.
  The suite itself cannot leave data behind: it deletes exactly the IDs it
  created, on every exit path.

**Windows note:** the suite uses bash + curl; run it from Git Bash/WSL
(`bash backend/scripts/api_tests.sh`), not `cmd`.

## Full reset (last resort)

```bash
docker compose down -v        # stop, remove containers AND the data volume
docker compose up --build -d  # fresh database, schema auto-created
docker compose logs -f backend   # wait for "database schema is up to date"
```
