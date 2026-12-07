# 05 — Prompt Log

Complete, chronological log of **every user prompt sent to Claude Code while
building TaskPilot**, quoted verbatim from the session transcript. No prompt
is paraphrased, merged, or invented; each entry also records the resulting
work and the Git commits it produced (`git log --oneline`).

## Session metadata

| Field | Value |
| --- | --- |
| Tool | Claude Code (Anthropic's CLI coding agent) |
| Model | GLM-5.3 (`glm-5.3`), as recorded in the session transcript |
| Session transcript | `~/.claude/projects/C--Users-kmgag-taskpilot/7d06b256-505c-4b62-8b6a-9a065c5de9d1.jsonl` (single session file; 1,420 records) |
| Repository | https://github.com/gagan-km25/taskpilot.git — branch `main` |
| Workspace | `C:\Users\kmgag\taskpilot` — Windows 11 + Git Bash |
| Timespan | 2026-12-04 → 2026-12-07 (UTC timestamps shown per prompt; local time is IST, UTC+5:30) |

**How this log was produced:** the session `.jsonl` transcript was parsed and
every `type: "user"` record with user-authored text was extracted — tool
results, system reminders, queued task notifications, and IDE auto-injected
notices (e.g. `<ide_opened_file>`) were excluded, as none of those are user
prompts. **Four user prompts were sent in total; all four are logged below.**
Prompts delivered through the terminal's paste wrapper (`<pasted_content>`)
are shown here with the wrapper stripped; the text itself is byte-identical to
what was sent.

Companion document: [15-claude-code-usage.md](15-claude-code-usage.md)
describes *how* the agent worked through these prompts; this file records
*what* it was asked.

---

## Prompt 1 — initial build specification

**Sent:** 2026-12-04 11:08:09 UTC (16:38 IST)

```text
Build the complete "TaskPilot" personal task tracker application in the current directory according to these exact specifications:

1. MANDATORY STACK & CONSTRAINTS
- Frontend: React + TypeScript (Vite)
- Backend: Go + Gin
- Database: PostgreSQL
- Single-user only: NO authentication, NO roles, NO external integrations.
- All state, filtering, and search must execute in PostgreSQL (no in-memory or browser-only persistence).
- Make meaningful Git commits after completing each major phase (DB/Backend, Frontend, Docker/README).

2. BACKEND (Go + Gin + PostgreSQL in ./backend)
- Expose REST endpoints:
  - POST /api/tasks (returns 201 Created; validates title required & <=100 chars, priority in low/medium/high, optional due_date YYYY-MM-DD, status defaults to todo; returns 400 on validation errors)
  - GET /api/tasks?status=&priority=&q= (returns 200 OK, ordered newest first, server-side SQL filtering on status/priority and case-insensitive title search on q; 400 on invalid filter values)
  - GET /api/tasks/{id} (200 OK, 400 invalid ID, 404 not found)
  - PUT /api/tasks/{id} (200 OK, 400 invalid ID/validation, 404 not found)
  - DELETE /api/tasks/{id} (204 No Content, 400 invalid ID, 404 not found)
  - GET /api/stats (200 OK returning total, todo, in_progress, done counts from SQL)
- Auto-create the PostgreSQL table and indexes on startup with a connection retry loop.
- Run `go mod tidy` and verify `go build ./...` succeeds.
- Commit backend changes to Git.

3. FRONTEND (React + TypeScript in ./frontend)
- Build a clean UI with:
  - Stats bar displaying total, todo, in-progress, and done counts from GET /api/stats
  - Filter chips for status (All, todo, in-progress, done) and priority (All, low, medium, high), plus a debounced search box wired to GET /api/tasks
  - Add/Edit task modal form with client-side validation mirroring backend rules (title required, max 100 chars)
  - Quick "mark done" checkbox toggle (calls PUT) and delete button with confirmation dialog (calls DELETE)
  - Distinct loading, empty ("No tasks yet — add your first!"), and API error banner states with retry
- Configure Vite/Nginx so `/api` proxies cleanly to the Go backend.
- Verify `npm install && npm run build` succeeds without TypeScript errors.
- Commit frontend changes to Git.

4. CONTAINERIZATION & DOCS
- Create `backend/Dockerfile`, `frontend/Dockerfile` (multi-stage build served via Nginx with `/api` reverse proxy), and root `docker-compose.yml` starting `db` (postgres:16-alpine with healthcheck), `backend`, and `frontend` on port 3000.
- Write a clear `README.md` with HTTP status code documentation and a <10-minute quickstart using `docker compose up --build -d`.
- Test `docker compose up --build -d` and verify the API endpoints using `curl` (create, list, filter, stats, update, delete), then clean up test data.
- Commit Docker and README files to Git.
```

**Resulting work.** The response began the full build and was cut off
mid-task by an output-token limit (the session resumed seamlessly with
Prompt 2 below; together they produced the original application):

- Environment survey: Go 1.27.3, Node 24 / npm 12 present; **Docker absent
  from the machine at that time**; PostgreSQL 14 & 19 installed as Windows
  services (unknown credentials, ports 5432/5433 occupied).
- Provisioned a disposable PostgreSQL 19 cluster (trust auth, port 15432) for
  live end-to-end testing of the exact code that would run in containers.
- **Backend** (`backend/`): `internal/models` validation, `internal/store`
  SQL + retry loop + idempotent schema migration, `internal/api` handlers and
  router with the exact status-code contract, `cmd/server` entrypoint;
  `go mod tidy`, `go build ./...`, `go vet` all clean.
- **Test suite v1** (`backend/scripts/api_tests.sh`, 40 assertions): caught a
  real bug — `PUT {"due_date": ""}` wrote an empty string instead of SQL
  `NULL` — fixed and re-verified before the first commit.
- **Frontend** (`frontend/`): typed API client, stats bar, filter chips,
  300 ms-debounced abortable search, modal with mirrored validation,
  mark-done toggle, delete confirmation, skeleton/empty/error states,
  light/dark token styling; strict-TypeScript build clean; UI visually
  verified in headless Chrome.
- **Docker + README**: multi-stage Dockerfiles, Nginx `/api` proxy, compose
  stack, README with status-code tables; compose could not be *executed* on
  that machine (no Docker) — the API was instead curl-verified against real
  PostgreSQL, and the limitation was recorded honestly in the commit message.
- **Commits:** `7bc92a0` (backend), `70847e8` (frontend), `d991f4a`
  (Docker + README).

---

## Prompt 2 — resume re-send of the build specification

**Sent:** 2026-12-04 11:13:25 UTC (16:43 IST)

A byte-identical re-send of Prompt 1 (delivered as a pasted block), sent to
resume after the first response hit an output-token limit mid-build. The
verbatim text is identical to Prompt 1 above — the same 39-line
specification, beginning "Build the complete "TaskPilot" personal task
tracker application…" and ending "…Commit Docker and README files to Git." —
so it is not duplicated in full here; a diff of the transcript's two payloads
confirms they differ only in the paste wrapper.

**Resulting work.** The build continued from where it stopped and was
completed in this pass: backend finished and verified (40/40 assertions
against the live scratch PostgreSQL), frontend written, built, and
screenshot-verified, Docker artifacts and README authored, and the three
phase commits landed:

- **Commits:** `7bc92a0` (backend), `70847e8` (frontend), `d991f4a`
  (Docker + README) — all pushed later with Prompt 3's batch.

---

## Between prompts — workspace changes outside the session

No prompts were sent between 2026-12-04 11:13 UTC and 2026-12-06 17:34 UTC.
Workspace state nevertheless changed outside the Claude Code session during
that window, as observed and verified at the start of Prompt 3:

- Docker Desktop was installed on the machine (engine v29.10.1) and
  `docker compose up --build -d` had been run — all three services were up,
  the db healthy, for ~2 days by Prompt 3.
- The branch was renamed `master` → `main`, the remote
  `https://github.com/gagan-km25/taskpilot.git` was added as `origin`, and
  the three Prompt-1/2 commits were pushed to GitHub.

---

## Prompt 3 — description feature, test/README hardening, docs suite, verify & push

**Sent:** 2026-12-06 17:34:21 UTC (23:04 IST) — delivered as a pasted block

```text
Complete all remaining code, test, Git, README, and documentation work for TaskPilot in the current Linux workspace (Docker is already available; skip the demo video):

1. VERIFY GIT REPOSITORY SAFELY
- Inspect `git status`, `git log --oneline`, and `git remote -v` first.
- If `.git` is missing in this workspace, initialize Git and add remote `https://github.com/gagan-km25/taskpilot.git`, then fetch `origin` and inspect branches before syncing.
- NEVER overwrite local work or force-push (`git push --force` is forbidden). If remote and local histories conflict or cannot be safely fast-forwarded/merged, stop immediately and report the exact conflict state.
- Make meaningful Git commits after each logical milestone below.

2. ADD OPTIONAL TASK DESCRIPTION END-TO-END
- Inspect the actual backend/frontend codebase first and adapt to its existing shared task/input structs and TypeScript interfaces (do not assume separate CreateTaskInput and UpdateTaskInput types exist).
- Database (`store.go`): Add `description TEXT NOT NULL DEFAULT ''` to the `tasks` schema and run `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';` on startup so existing PostgreSQL volumes migrate cleanly.
- Backend (`task.go`, handlers, and SQL queries): Add `Description` (`json:"description"`) to the task model and input/patch structs. Trim whitespace on provided values, persist/return `description` across `INSERT`, `SELECT`, and `UPDATE`, and ensure partial `PUT` updates preserve the existing stored `description` when the `description` field is omitted from the request payload.
- Frontend (`TaskModal.tsx`, `types.ts`, `api.ts`, and task list item component): Add an optional `Description` textarea to the Add/Edit Task modal and display the task description under the title on task cards when non-empty.
- Commit the description feature to Git.

3. UPDATE API TEST SUITE & README
- `backend/scripts/api_tests.sh`: Make `BASE_URL` configurable via environment variable defaulting to `http://localhost:3000/api` (`BASE_URL="${BASE_URL:-http://localhost:3000/api}"`). Add assertions verifying `description` creation, omission preservation on partial `PUT`, and explicit `description` updates. Track every task ID created during the test run and register an `EXIT` trap so ONLY the tasks created by that test run are deleted—even if an assertion fails partway through—leaving any pre-existing user tasks untouched.
- `README.md`:
  1. Replace `<this-repository>` with `https://github.com/gagan-km25/taskpilot.git`.
  2. Document the optional `description` field in the `POST /api/tasks` and `PUT /api/tasks/{id}` request/response schemas and in the Data Model table.
  3. Document `500 Internal Server Error` in every endpoint's HTTP status table.
- Commit the test and README updates to Git.

4. GENERATE COMPLETE `docs/` SUITE
- Inspect the actual codebase and generate these 19 Markdown files inside `./docs/` grounded in the real implementation:
  1. `docs/01-assignment-overview.md` — Problem statement, mandatory stack, single-user scope, and deliverables.
  2. `docs/02-requirements.md` — Functional (Q1–Q4) and non-functional requirements mapped to implementation.
  3. `docs/03-user-stories.md` — User stories with acceptance criteria for all task operations.
  4. `docs/04-architecture.md` — System architecture diagram and request flow (Browser -> Nginx `:3000` -> Go/Gin `:8080` -> PostgreSQL `:5432`).
  5. `docs/05-prompt-log.md` — Chronological log of prompts used to scaffold, refine, test, and document the project.
  6. `docs/06-test-plan.md` — API test cases (`api_tests.sh`), validation edge cases, and manual UI test matrix.
  7. `docs/07-sprint-plan.md` — Iterative delivery milestones aligned with Git commit history.
  8. `docs/08-known-issues.md` — Known limitations, intentional non-goals, and future improvements.
  9. `docs/09-sdlc-deliverables.md` — SDLC phase-to-artifact traceability matrix.
  10. `docs/10-api-reference.md` — Full REST API specification including `description`, validation rules, and `200`/`201`/`204`/`400`/`404`/`500` status codes.
  11. `docs/11-database-design.md` — PostgreSQL `tasks` table DDL (including `description`), constraints, indexes, and SQL queries.
  12. `docs/12-security-review.md` — Parameterized SQL queries, `ILIKE` escaping, input validation, and non-root container hardening.
  13. `docs/13-acceptance-checklist.md` — Complete Q1–Q4 and Constraints verification checklist with evidence paths.
  14. `docs/14-execution-commands.md` — Commands for Docker Compose, local dev, `api_tests.sh`, and database inspection.
  15. `docs/15-claude-code-usage.md` — How Claude Code was used across implementation, debugging, testing, and documentation.
  16. `docs/16-demo-script.md` — 3–5 minute step-by-step demo video walkthrough script.
  17. `docs/17-troubleshooting-guide.md` — Troubleshooting guide for Docker, ports, database migrations, and container logs.
  18. `docs/ACCEPTANCE_CHECKLIST.md` — Concise evaluator sign-off checklist.
  19. `docs/API.md` — Quick-reference API endpoint and `curl` cheat sheet.
- Add a `## Documentation` index section in `README.md` linking to all files in `docs/`, then commit the documentation to Git.

5. REBUILD, VERIFY & PUSH
- Run `docker compose up --build -d`, wait for healthy/running services, and execute `bash backend/scripts/api_tests.sh` to verify all assertions pass without leaving test data behind.
- Push commits safely to `origin main` (only if fast-forward/clean merge succeeds without force).
```

*Factual note:* the prompt's preamble described the workspace as Linux, but
the actual workspace was Windows 11 + Git Bash; Docker Desktop *was* newly
available there (off the shell PATH, at
`%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin`). The work adapted:
git state was verified first (`main`, clean, in sync — no conflicts, nothing
to init or force), the compose stack was driven via the full Docker
executable path, and everything else proceeded per the specification.

**Resulting work.** Three milestones, each committed and verified:

1. **Description feature** (commit `eb917c1`): schema column +
   `ALTER TABLE … IF NOT EXISTS` in-place migration (proven on the live
   2-day-old volume via `\d tasks`); `Description` on the shared
   `Task`/`TaskInput`/`Patch` structs with trim-on-write,
   preserve-when-omitted on partial PUT, clear-on-`""`; carried through
   INSERT/SELECT/UPDATE and the row scan; modal textarea + description under
   the title on cards; `go build`/`go vet` and strict-TypeScript builds clean.
2. **Test suite + README hardening** (commit `8d5487a`):
   `BASE_URL="${BASE_URL:-http://localhost:3000/api}"`; description
   assertions (echo/default/trim/omission-preservation/explicit update and
   clear/type rejection); per-run ID tracking with an `EXIT` trap deleting
   only this run's tasks; unique-probe ordering assertions; stats
   before/after equality proof; README gained the real clone URL,
   description documentation, `500` rows in every status table, and updated
   curl examples.
3. **Documentation suite** (commit `a8ad04d`): all 19 `docs/` files written
   against the real implementation plus a `## Documentation` index in the
   README.

**Verification before push:** `docker compose up --build -d` (all services
up, db healthy), suite run **56 passed / 0 failed** against
`http://localhost:3000/api` with `stats restored to {"total":0,…}` (no
residue, pre-existing data untouched), description rendering
screenshot-verified in the served UI, demo tasks deleted. Pushed as a clean
fast-forward: `d991f4a..a8ad04d main -> main`, no force.

---

## Prompt 4 — update this log with verbatim prompts

**Sent:** 2026-12-07 04:04:55 UTC (09:34 IST) — delivered as a pasted block,
alongside an IDE-injected notice that `docs/05-prompt-log.md` was open in the
editor (auto-generated context, not user-authored text)

```text
Inspect the actual Claude Code session logs/transcripts for this workspace (check `~/.claude/projects/` for the `taskpilot` session `.jsonl` files, as well as our current session history and `git log`) and update `docs/05-prompt-log.md` so it contains a complete, accurate, chronological log of EVERY verbatim prompt I gave to Claude Code while building TaskPilot.

Requirements:
1. Extract all user prompts I sent to Claude Code in chronological order (from initial scaffolding through the description feature, test/README hardening, and documentation generation).
2. Format `docs/05-prompt-log.md` cleanly with:
   - Session metadata (tool/model used, repository, dates)
   - Numbered prompt entries (`Prompt 1`, `Prompt 2`, etc.) showing the exact verbatim user prompt in a blockquote or fenced block
   - A brief summary under each prompt noting the resulting actions, files created/modified, and corresponding Git commit hash (`git log --oneline`)
3. Do not invent or fabricate prompts—only include prompts verified from the session history or `~/.claude/projects/` logs.
4. Review the updated `docs/05-prompt-log.md`, commit it with `git add docs/05-prompt-log.md && git commit -m "docs: update prompt log with verbatim Claude Code prompts"`, and push safely to `origin main`.
```

**Resulting work.** This file is that update. The session transcript
(`7d06b256-505c-4b62-8b6a-9a065c5de9d1.jsonl`) was parsed for every
user-authored message — exactly four were found, all logged above — with
tool results, system reminders, queued task notifications, and IDE-injected
notices excluded; commit references were cross-checked against
`git log --oneline`. Prompt 4 is committed with the message
`docs: update prompt log with verbatim Claude Code prompts` (the commit
immediately following `a8ad04d` on `main`, carrying this file) and pushed to
`origin main` as a fast-forward.

---

## Verification trail

Anyone can re-derive this log from the artifacts:

```bash
# The transcript this log was extracted from:
ls ~/.claude/projects/C--Users-kmgag-taskpilot/*.jsonl

# Milestone-to-commit mapping:
git log --oneline
# 7bc92a0 backend · 70847e8 frontend · d991f4a Docker/README  (Prompts 1–2)
# eb917c1 description · 8d5487a tests/README · a8ad04d docs    (Prompt 3)
# docs: update prompt log …                                   (Prompt 4)
```
