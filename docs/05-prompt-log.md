# 05 — Prompt Log

Chronological log of the prompts that scaffolded, refined, tested, and
documented TaskPilot, with the concrete work each produced. Claude Code was
the implementing agent throughout (see
[15-claude-code-usage.md](15-claude-code-usage.md)).

---

## Prompt 1 — Full build specification (2026-12-04)

**Prompt (summary):** "Build the complete TaskPilot personal task tracker
according to these exact specifications: (1) mandatory stack — React +
TypeScript/Vite frontend, Go + Gin backend, PostgreSQL, single-user only, no
auth/roles/integrations, all state/filtering/search in PostgreSQL, commit
after each phase; (2) backend REST endpoints with exact status-code contract,
auto-create table + indexes with retry loop; (3) frontend with stats bar,
filter chips, debounced search, add/edit modal with mirrored validation,
mark-done toggle, delete confirmation, loading/empty/error states; (4)
Dockerfiles, compose stack on port 3000, README with status-code docs and
sub-10-minute quickstart, test with docker compose and curl, then clean up."

**Work produced:**

- Environment survey: Go 1.27, Node 24 present; Docker absent on that machine
  at the time; a disposable PostgreSQL 19 instance initialized on port 15432
  for live testing.
- Backend: `internal/models` (validation), `internal/store` (SQL, retry loop,
  migrations), `internal/api` (handlers + router), `cmd/server`.
- Test suite `backend/scripts/api_tests.sh` — 40 curl assertions covering
  every endpoint and status code; it caught one real bug (a partial PUT with
  `"due_date": ""` wrote an empty string instead of SQL `NULL`), which was
  fixed before commit.
- Frontend: typed API client, stats bar, filter chips, debounced search,
  modal with live validation, confirm dialog, skeleton/empty/error states,
  full light/dark token styling; verified visually via headless Chrome.
- Docker artifacts + README; compose stack authored but not runnable on that
  machine (Docker absent) — noted honestly at the time.
- **Commits:** `7bc92a0` (backend), `70847e8` (frontend), `d991f4a` (Docker +
  README).

## Interlude — operator actions (2026-12-04 → 2026-12-06)

Between prompts, the operator installed Docker Desktop, brought the stack up
(`docker compose up --build -d`, running 2 days), renamed the branch to
`main`, added remote `origin` (https://github.com/gagan-km25/taskpilot.git),
and pushed the three commits. No code changes.

## Prompt 2 — Description feature, test hardening, docs suite, verification (2026-12-06)

**Prompt (summary):** "Verify the git repository safely first (never
force-push; stop on irreconcilable conflicts). Add an optional task
description end to end: schema column + in-place ALTER migration, model/input
validation with trim, preservation on omitted partial PUT, frontend textarea
and card display. Update `api_tests.sh`: configurable `BASE_URL` defaulting
to `http://localhost:3000/api`, description assertions, track every created
ID with an EXIT trap that deletes only this run's tasks. Update README: real
clone URL, description in schemas and data model, `500` in every status
table. Generate a complete `docs/` suite (19 files) grounded in the real
implementation, plus a Documentation index in the README. Rebuild with
`docker compose up --build -d`, run the suite, verify no test data remains,
and push safely to `origin main`."

**Work produced:**

- Git state verified first: `main` clean and in sync with `origin/main`; no
  conflicts; nothing force-pushed.
- Description feature end to end (commit `eb917c1`).
- `api_tests.sh` rewritten: `BASE_URL` env override, description assertions
  (create/echo, default empty, trim, omission preservation on partial PUT,
  explicit update, explicit clear, type rejection), EXIT-trap cleanup of only
  this run's IDs, unique-probe ordering assertions, and a stats
  before/after equality check proving no residue.
- README updates (clone URL, description docs, 500 rows, curl examples).
- `docs/` suite (this directory).
- Rebuilt the compose stack and re-ran the suite against
  `http://localhost:3000/api`; pushed to `origin/main`.

**Prompt-to-artifact traceability:** each prompt's deliverables map to commits
in [07-sprint-plan.md](07-sprint-plan.md) and requirements in
[02-requirements.md](02-requirements.md).
