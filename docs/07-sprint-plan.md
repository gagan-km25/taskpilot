# 07 — Sprint Plan & Delivery Milestones

TaskPilot was delivered in iterative milestones; each maps to real commits in
the repository history (`git log --oneline`).

## Milestone timeline

### Sprint 0 — Environment & scaffolding *(2026-12-04)*

**Goal:** prove the toolchain and database before writing product code.

- Surveyed Go/Node/PostgreSQL availability; provisioned a disposable
  PostgreSQL instance for live testing on the dev machine.
- Defined the package layout (`cmd/server`, `internal/{api,models,store}`)
  before the first line of code.

**Exit criteria:** `go mod tidy` + `go build ./...` against a hello-world
server succeed; PostgreSQL reachable.

### Sprint 1 — Database & backend *(commit `7bc92a0`, 2026-12-04)*

**Goal:** the complete REST API with the exact status-code contract.

- Schema with CHECK constraints, defaults, and four indexes; idempotent
  startup migration; 30×2s connection retry loop.
- Validation rules centralized in `internal/models` (title ≤100 chars,
  enum-checked priority/status, strict `YYYY-MM-DD` dates).
- `api_tests.sh` v1 — 40 assertions; caught and fixed the empty-string
  `due_date` → `NULL` bug before anything shipped.

**Exit criteria:** 40/40 assertions green against live PostgreSQL; `go vet`
clean.

### Sprint 2 — Frontend *(commit `70847e8`, 2026-12-04)*

**Goal:** a clean, accessible UI over the API — no client-side state tricks.

- Typed API client; stats bar; filter chips; debounced, abortable search;
  modal with mirrored validation; mark-done toggle; delete confirmation;
  skeleton/empty/error states.
- Light/dark token system; hover/touch-aware action affordances.
- Verified with headless Chrome screenshots in all three data states.

**Exit criteria:** `npm run build` clean under strict TypeScript; UI verified
in dark and light paths via the `/api` proxy.

### Sprint 3 — Containerization & README *(commit `d991f4a`, 2026-12-04)*

**Goal:** one command runs everything.

- Multi-stage Dockerfiles (Go → non-root Alpine; Vite → Nginx with `/api`
  reverse proxy); compose with healthcheck-gated startup; port 3000.
- README: quickstart, full status-code tables, curl walkthrough, local-dev
  guide, data model.

**Exit criteria:** compose YAML validated; API re-verified through the proxy
path. (Docker itself was unavailable on the initial dev machine — first full
container run happened in Sprint 5; see
[08-known-issues.md](08-known-issues.md).)

### Sprint 4 — Description feature *(commit `eb917c1`, 2026-12-06)*

**Goal:** optional free-text details without breaking existing volumes.

- `description TEXT NOT NULL DEFAULT ''` + `ALTER TABLE … IF NOT EXISTS`
  migration for in-place upgrades.
- Backend: trim on write, preserve on omitted partial PUT, clear on explicit
  `""`.
- Frontend: modal textarea; card display under the title (pre-wrap).

**Exit criteria:** backend build/vet clean; frontend TS build clean;
migration proven on the live volume during Sprint 5's rebuild.

### Sprint 5 — Test hardening & README refresh *(commit `8d5487a`, 2026-12-06)*

**Goal:** make the suite deployment-safe and documentation exact.

- `BASE_URL` env override (default `http://localhost:3000/api`).
- Description assertions: create/echo, default, trim, omission preservation,
  explicit update/clear, type rejection.
- EXIT-trap cleanup deleting only this run's tasks; stats before/after
  equality proof; unique-probe ordering assertions.
- README: real clone URL, description in schemas + data model, `500` rows in
  every status table.

**Exit criteria:** suite green against the rebuilt compose stack; zero
residual data.

### Sprint 6 — Documentation suite *(commit: "Add complete docs/ suite …", 2026-12-06)*

**Goal:** evaluator-ready documentation grounded in the real code.

- 19 Markdown files under `docs/` (overview → requirements → stories →
  architecture → prompt log → test plan → sprints → known issues → SDLC
  traceability → API reference → database design → security review →
  acceptance checklists → execution commands → Claude Code usage → demo
  script → troubleshooting → evaluator checklist → API cheat sheet).
- README gains a `## Documentation` index.

**Exit criteria:** every doc cross-checked against the implementation; final
`docker compose up --build -d` + suite run; push to `origin/main`.

## Verification sprint discipline (applies to every sprint)

1. `go build ./...` && `go vet ./...`
2. `npm run build` (strict TypeScript)
3. `bash backend/scripts/api_tests.sh` against the live stack
4. Inspect `GET /api/stats` before/after — no residue
5. Commit with a message explaining *why*; push fast-forward only
