# 12 — Security Review

TaskPilot is a single-user local application with **no authentication by
design** (an explicit assignment constraint). This review documents the
security posture that *is* in scope for such an app: injection resistance,
input validation, container hardening, and honest statements about what is
deliberately not defended.

## 1 — SQL injection: prevented by construction

Every query in `backend/internal/store/store.go` is **fully parameterized**
(`$1, $2, …` via `database/sql` + pgx). No SQL string ever concatenates user
input. Dynamic pieces are whitelist-safe by construction:

| Dynamic SQL piece | How it stays safe |
| --- | --- |
| Filter columns (`WHERE status = $n`) | Only added when the handler has already validated the value against the enum — the column name is a constant, never user data |
| Search pattern (`title ILIKE $n`) | User text goes in as a parameter; the `%…%` wrapper is added in Go, never from input |
| `UPDATE` SET list | Column names are constants chosen by which patch fields are non-nil; values are parameters |
| Order by | Fixed `ORDER BY created_at DESC, id DESC` — no user-controlled ordering |

## 2 — LIKE wildcard injection: escaped

A search for `100%` must not match "100 apples" or act as a wildcard. The
store escapes the LIKE metacharacters before wrapping the parameter:

```go
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
// pattern = "%" + likeEscaper.Replace(userQuery) + "%"  → passed as a parameter
// SQL uses: title ILIKE $n ESCAPE '\'
```

Verified by the suite's "search literal percent" assertion (`q=100%`).

## 3 — Input validation (defense in depth)

Two independent layers reject bad data:

1. **Go validators** (`internal/models/task.go`) — title required/trimmed/
   ≤100 *characters* (rune count, so multibyte titles can't sneak past);
   priority/status enum sets; strict `YYYY-MM-DD` calendar parsing (`Feb 30`
   rejected); description trimmed; wrong JSON types fail binding.
2. **Database constraints** — `NOT NULL` on title/description, `VARCHAR(100)`
   on title, CHECK constraints on both enums, `DATE` type on due_date.

A response-shaping rule completes the posture: handlers return uniform
`{"error": "…"}` messages that never echo raw input or stack traces, and
Gin's recovery middleware converts panics into 500s without leaking details.

## 4 — Path/ID handling

`{id}` is parsed with `strconv.ParseInt` and must be a positive integer — no
integer-overflow or format tricks reach SQL (the value becomes a bound
parameter regardless).

## 5 — Container hardening

| Control | Where |
| --- | --- |
| Backend runs as **non-root** (`adduser -D -u 10001 app`) | `backend/Dockerfile` |
| Static binary, `CGO_ENABLED=0`, `-trimpath -ldflags="-s -w"` (small, no toolchain) | `backend/Dockerfile` |
| Minimal base images: `alpine:3.21` (backend), `nginx:1.27-alpine` (frontend), `postgres:16-alpine` (db) | Dockerfiles + compose |
| Build caches excluded via `.dockerignore` (no node_modules/exe in build context) | `backend/.dockerignore`, `frontend/.dockerignore` |
| No host mounts of source code; only the named `pgdata` volume | `docker-compose.yml` |
| Dependencies pinned by lockfiles (`go.sum`, `package-lock.json` + `npm ci`) | builds |
| Backend never exposed to the host — only the frontend's Nginx publishes `3000:80`; backend and db are internal to the compose network | `docker-compose.yml` |

## 6 — Frontend

- React's JSX escaping prevents HTML injection of task content; no
  `dangerouslySetInnerHTML` anywhere.
- API errors surface as text in the banner/modal; server messages are the
  fixed strings the backend itself emits.

## 7 — Explicit non-goals (accepted by the assignment)

The following are **not** defended because the assignment forbids the
features that would need them:

- **No authentication/authorization** — anyone who can reach the port can use
  the API. This is the single-user scope. If ever exposed beyond localhost,
  add an auth layer *before* worrying about anything else in this document.
- **No rate limiting / request size tuning** beyond framework defaults —
  local single-user threat model.
- **CORS allows all origins** (`*`) — harmless without credentials; exists so
  the dev proxy and any local port work seamlessly.
- **HTTP only** — no TLS termination; appropriate for localhost, would be
  handled by a reverse proxy in a real deployment.

## 8 — Secrets posture

The compose database credentials (`taskpilot`/`taskpilot`) are deliberately
disposable local defaults, not secrets; they live in `docker-compose.yml` for
reproducibility. A production deployment would move them to an environment
file (`.env`, git-ignored) — nothing in the code hardcodes them beyond those
documented defaults.

## Summary

For its intended deployment (localhost, single user), TaskPilot's actual
attack surface is injection + malformed input, and both are closed: every
query is parameterized, LIKE wildcards are escaped, two validation layers
gate writes, and containers run least-privilege on minimal bases.
