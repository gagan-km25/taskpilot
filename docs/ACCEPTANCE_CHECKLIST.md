# ACCEPTANCE_CHECKLIST — Evaluator Sign-off

Concise checklist for evaluating TaskPilot. Full evidence detail:
[13-acceptance-checklist.md](13-acceptance-checklist.md).

## Bring-up (≤ 10 minutes)

- [ ] `git clone https://github.com/gagan-km25/taskpilot.git && cd taskpilot`
- [ ] `docker compose up --build -d` completes
- [ ] `docker compose ps` → `db` **(healthy)**, `backend` Up, `frontend` Up
- [ ] `curl -s http://localhost:3000/api/stats` → `{"total":0,"todo":0,"in_progress":0,"done":0}`

## Stack & constraints (Q1)

- [ ] Frontend is React + TypeScript (Vite): `frontend/package.json`
- [ ] Backend is Go + Gin: `backend/go.mod`, `internal/api/`
- [ ] Database is PostgreSQL: `db` service, postgres:16-alpine
- [ ] No authentication / roles / external integrations anywhere
- [ ] No browser-side persistence or filtering (`grep -r localStorage frontend/src` → empty; filtering/search are SQL in `internal/store/store.go`)
- [ ] Phase-aligned Git history: backend, frontend, Docker/README, description, tests, docs

## Backend (Q2) — `bash backend/scripts/api_tests.sh` ⇒ 64 passed, 0 failed

- [ ] POST creates with 201; validation 400s (title rules, enums, due_date required + format, malformed JSON)
- [ ] GET list: newest first; `?status=` / `?priority=` filters; case-insensitive `?q=`; invalid filters → 400
- [ ] GET/PUT/DELETE by id: 200/201/204 happy paths; 400 bad IDs; 404 unknown IDs
- [ ] Partial PUT preserves omitted fields (incl. `description`)
- [ ] GET /api/stats returns SQL-computed counts
- [ ] Table + indexes auto-created on startup (`\d tasks`); connection retry loop present
- [ ] `go build ./...` succeeds

## Frontend (Q3) — open http://localhost:3000

- [ ] Stats bar: Total / To do / In progress / Done tiles
- [ ] Status + priority filter chips; debounced search box
- [ ] Add/Edit modal: title required, ≤100 chars enforced client-side
- [ ] Checkbox toggles done (PUT); delete asks for confirmation (DELETE)
- [ ] Loading skeleton, empty state **"No tasks yet — add your first!"**, error banner with retry
- [ ] `/api` reaches the Go backend through Nginx (same origin, port 3000)
- [ ] `npm run build` succeeds without TypeScript errors

## Extension — description field

- [ ] Create returns `description` (defaults `""`)
- [ ] Modal has a Description textarea; cards show non-empty descriptions
- [ ] Omitted description survives a partial PUT; explicit `""` clears it
- [ ] Existing volumes migrate in place (`ALTER TABLE … IF NOT EXISTS`)

## Extension — due_date mandatory

- [ ] POST without/blank `due_date` → 400; valid dates echoed on create
- [ ] PUT with `due_date: ""` → 400; omitted `due_date` preserves the stored date
- [ ] Modal marks Due date required (`*`, inline validation blocks empty submit)
- [ ] `due_date` column stays `DATE` nullable for legacy rows

## Containerization & docs (Q4)

- [ ] Multi-stage Dockerfiles (Go→Alpine non-root; Vite→Nginx + `/api` proxy)
- [ ] README: quickstart, HTTP status tables (incl. 500), clone URL, docs index
- [ ] Test data cleanup proven: suite's final assertion "no test data left behind" passes
- [ ] `docs/` suite present and grounded in the implementation

## Sign-off

| Item | Result | Notes |
| --- | --- | --- |
| Brought up in < 10 min | ☐ | |
| All 64 API assertions pass | ☐ | |
| UI criteria met | ☐ | |
| Data survives restart | ☐ | `docker compose restart` keeps tasks |
| No residue after testing | ☐ | |
| Overall accept | ☐ | |
