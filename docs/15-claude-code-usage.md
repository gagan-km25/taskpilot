# 15 — Claude Code Usage

How Claude Code (Anthropic's CLI coding agent) produced TaskPilot, and the
working disciplines that kept the output verifiable rather than speculative.

## Role

Claude Code acted as the implementing engineer across the whole lifecycle:
environment survey, backend and frontend implementation, test authoring and
execution, containerization, documentation, and Git operations — driven by
the two prompts logged in [05-prompt-log.md](05-prompt-log.md). All product
code, tests, and docs in this repository were written by Claude Code; the
operator supplied the specifications, the machine, and the final push.

## Implementation

- **Environment-first approach.** Before writing code it surveyed the machine
  (Go, Node, PostgreSQL, Docker availability) and, when Docker was absent on
  the initial dev machine, provisioned a disposable PostgreSQL 19 instance to
  test against a *real* database instead of stubs.
- **Contract-first backend.** The status-code contract (201/200/204/400/404)
  was encoded directly in handlers (`internal/api/handlers.go`), with
  validation centralized in pure functions (`internal/models/task.go`) so
  create and update share one rule set.
- **SQL-in-the-database discipline.** Filtering, search, ordering, and stats
  were written as SQL from the first commit — no in-memory filtering anywhere,
  per the assignment constraint.
- **Frontend as a thin layer.** Typed API client (`api.ts`), abortable
  debounced search, mirrored client-side validation, and token-based
  light/dark styling; verified visually with headless Chrome screenshots.

## Debugging (agent-found issues)

- The v1 test suite caught a real persistence bug: `PUT {"due_date": ""}`
  wrote an empty string instead of SQL `NULL`, which PostgreSQL's `DATE`
  column rejected with a 500. Fixed in the store layer (bind `NULL`) and
  re-verified before the first commit.
- Headless-Chrome screenshot review flagged the filter-chip groups visually
  merging; a hairline divider was added and re-shot.
- On the continuation prompt, environment re-verification found Docker
  Desktop newly installed but off-PATH — the stack was driven via its full
  executable path rather than assuming absence.

## Testing

- Authored `backend/scripts/api_tests.sh` twice: v1 (40 assertions) and the
  hardened v2 (56 assertions; later extended to 64 with required-`due_date`
  coverage) with `BASE_URL` override, description coverage,
  per-run ID tracking, EXIT-trap cleanup, and a stats-equality proof that the
  run leaves no residue.
- Ran the suite against: a local disposable PostgreSQL + bare Go server, and
  the rebuilt Docker Compose stack through Nginx on `:3000` — the exact
  configuration evaluators will use.
- Used live SQL introspection (`\d tasks`) to confirm the in-place
  `description` migration on the 2-day-old production volume.

## Documentation

- This `docs/` suite (19 files) was written against the real code — every
  file path, status code, SQL statement, and behavior cited was checked
  against the implementation, not inferred.
- README maintained in lockstep: quickstart, status tables (extended with
  `500` rows and the `description` field), curl walkthrough, docs index.

## Git discipline

- Meaningful, phase-aligned commits (backend → frontend → Docker/README →
  description → tests/README → docs), each message explaining the *why*.
- Safety rules honored: `git status`/`log`/`remote -v` inspected before any
  work; fetch before sync; **no force-push ever**; verification (builds +
  suite) before commit.

## Honest-reporting pattern

When something could not be verified, it was stated rather than papered
over — e.g., the original commit for Docker packaging explicitly noted the
compose stack could not be executed on the then-current machine, and the
verification that *was* possible (real-PostgreSQL curl suite, proxy-path
walkthrough) was documented. The continuation prompt later supplied Docker,
the stack was rebuilt, the migration exercised, and the gap closed.

## Reproducibility

Everything Claude Code verified can be re-verified mechanically:

```bash
docker compose up --build -d
bash backend/scripts/api_tests.sh     # expect: 64 passed, 0 failed
```
