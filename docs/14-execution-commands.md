# 14 — Execution Commands

Copy-paste command reference for every TaskPilot workflow. Assumes the repo
root as the working directory and Docker with the Compose plugin.

## 1 — Docker Compose lifecycle

```bash
# Build and start everything (first run: a few minutes; later: cached)
docker compose up --build -d

# Check status — db should show (healthy)
docker compose ps

# Watch logs
docker compose logs -f backend          # one service
docker compose logs -f                   # everything

# Stop / restart (data survives in the pgdata volume)
docker compose stop
docker compose start
docker compose restart backend

# Stop and remove containers (volume persists)
docker compose down

# Stop and remove containers AND data volume (full reset)
docker compose down -v
```

The app: **http://localhost:3000** — API at `/api/*` behind the same port.

## 2 — API test suite

```bash
# Against the compose stack (default target)
bash backend/scripts/api_tests.sh

# Against a bare Go server on :8080
BASE_URL=http://localhost:8080/api bash backend/scripts/api_tests.sh

# Expected final line:
# == RESULTS: 56 passed, 0 failed ==
```

The suite is safe on a stack with real data: it deletes only tasks it
created (EXIT trap) and asserts stats are unchanged when it finishes.

## 3 — Manual curl against the stack

```bash
BASE=http://localhost:3000/api

curl -s -X POST "$BASE/tasks" -H "Content-Type: application/json" \
     -d '{"title":"Try TaskPilot","description":"curl-created","priority":"high"}'
curl -s "$BASE/tasks"
curl -s "$BASE/tasks?status=todo&priority=high"
curl -s "$BASE/tasks?q=taskpilot"
curl -s "$BASE/stats"
curl -s -X PUT "$BASE/tasks/1" -H "Content-Type: application/json" -d '{"status":"done"}'
curl -si -X DELETE "$BASE/tasks/1"        # expect HTTP/1.1 204
```

## 4 — Database inspection

```bash
# Interactive psql inside the db container
docker compose exec db psql -U taskpilot -d taskpilot

# One-off queries
docker compose exec db psql -U taskpilot -d taskpilot -c "\d tasks"
docker compose exec db psql -U taskpilot -d taskpilot -c "SELECT id, title, status FROM tasks ORDER BY id;"
docker compose exec db psql -U taskpilot -d taskpilot -c \
  "SELECT status, count(*) FROM tasks GROUP BY status;"

# Full reset of task data (keeps containers)
docker compose exec db psql -U taskpilot -d taskpilot -c "TRUNCATE tasks RESTART IDENTITY;"
```

## 5 — Local development without Docker

Any PostgreSQL 14+ works. Backend listens on :8080, Vite dev server on :5173
with `/api` proxied to :8080.

```bash
# Backend
cd backend
DATABASE_URL="postgres://<user>:<password>@localhost:5432/taskpilot?sslmode=disable" \
  go run ./cmd/server
# (or individual env vars: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSLMODE)

# Frontend (separate shell)
cd frontend
npm install
npm run dev          # → http://localhost:5173
```

## 6 — Build & static checks

```bash
# Backend
cd backend
go mod tidy
go build ./...
go vet ./...

# Frontend (strict TypeScript + production build)
cd frontend
npm install
npm run build        # tsc -b && vite build
npm run preview      # serve the built bundle locally
```

## 7 — Inside the containers

```bash
# Backend health (Nginx-proxied and direct)
curl -s http://localhost:3000/api/stats
docker compose exec backend sh -c "wget -qO- http://localhost:8080/healthz"

# Shell into services
docker compose exec backend sh
docker compose exec frontend sh
docker compose exec db sh

# Verify the schema in the live DB
docker compose exec db psql -U taskpilot -d taskpilot -c "\d tasks"
```

## 8 — Git workflow used for delivery

```bash
git log --oneline                 # milestone history
git status                        # should be clean between milestones
git fetch origin                  # sync remote state
git push origin main              # fast-forward only; never force-push
```
