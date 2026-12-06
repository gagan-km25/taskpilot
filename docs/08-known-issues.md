# 08 — Known Issues, Non-Goals & Future Improvements

## Known limitations (accepted trade-offs)

| # | Limitation | Why it exists | Impact |
| --- | --- | --- | --- |
| K1 | No pagination on `GET /api/tasks` | Out of scope for the assignment; index-backed `ORDER BY` keeps responses fast well past thousands of rows | Very large datasets transfer in full |
| K2 | Description has no length cap | `TEXT` column; trimming only — assignment specified no limit | A multi-megabyte payload would be stored verbatim |
| K3 | Search covers titles only | Spec: "case-insensitive title search" | Description text is not searched |
| K4 | No optimistic concurrency (no `If-Match`/version field) | Single-user scope makes edit collisions unrealistic | Two simultaneous editors of the same task last-write-wins |
| K5 | CORS allows all origins | No auth to protect; simplifies local development | Meaningless for a single-user local app; would be tightened if deployed publicly |
| K6 | No request body size limit beyond Gin defaults | Not required | Extremely large bodies rely on Gin's default limits |
| K7 | Frontend has no automated component tests | Manual matrix + strict TS cover the assignment's QA bar | UI regressions rely on the manual matrix in [06-test-plan.md](06-test-plan.md) |
| K8 | `GET /api/stats` fetch failures render dash tiles silently | The list fetch shares one error banner; stats alone failing is rare (same backend) | Tiles show `–` until the next successful fetch |

## Environment notes from development

- **Docker was unavailable on the initial dev machine (2026-12-04).** The
  compose stack was authored and YAML-validated, and the API was verified
  against a real PostgreSQL instance (40/40 assertions) plus a create/list/
  filter/search/stats/update/delete walkthrough through the `/api` proxy path.
  Docker Desktop was installed afterwards; the full container stack has been
  running and re-verified since (2026-12-06), including the in-place
  description migration on the existing volume.
- **Ports 5432/5433 were occupied** on that machine by other PostgreSQL
  services; testing used a disposable instance on port 15432. This affected
  only the dev machine, never the compose stack.

## Intentional non-goals

By assignment constraint — *not* missing features:

- Authentication, authorization, roles, multi-tenancy
- External integrations (email, calendar, webhooks, third-party APIs)
- Real-time push (WebSockets/SSE) — stats refresh on mutation instead
- Offline mode / browser persistence — all state must live in PostgreSQL
- Subtasks, tags, attachments, comments, recurring tasks

## Future improvements (if the product grew)

1. **Pagination** — `LIMIT/OFFSET` or keyset pagination on the list endpoint;
   the `tasks_created_at_idx` already supports keyset scans.
2. **Description search** — a `tsvector` column + GIN index would enable
   full-text search across descriptions cheaply.
3. **Go unit tests** — table-driven tests for the validators in
   `internal/models` (pure functions, trivial to test).
4. **Soft delete / trash** — `deleted_at` column plus a restore action.
5. **Request size limits & rate limiting** — if ever exposed beyond
   localhost.
6. **CI pipeline** — GitHub Actions running `go build`, `go vet`,
   `npm run build`, and the API suite against a throwaway compose stack.
7. **OpenAPI spec** — generate from the handlers to keep docs mechanical.

None of the above block the assignment's acceptance criteria — see
[13-acceptance-checklist.md](13-acceptance-checklist.md).
