# 06 — Test Plan

Three layers of testing: automated API assertions, validation edge cases, and
a manual UI matrix.

## 1 — Automated API suite: `backend/scripts/api_tests.sh`

Runs against any live deployment. Default target is the compose stack:

```bash
bash backend/scripts/api_tests.sh
# or against the bare Go server:
BASE_URL=http://localhost:8080/api bash backend/scripts/api_tests.sh
```

**Safety design:** every task the run creates is registered and deleted by an
`EXIT` trap — even when assertions fail partway through — so the suite is safe
on a stack holding real data. A stats snapshot before/after the run proves no
residue ("no test data left behind"). Ordering and search-count assertions use
unique probe strings (`ZZPROBE`) so pre-existing tasks can't skew them.

**Coverage:**

| Area | Assertions |
| --- | --- |
| `POST /api/tasks` | Minimal create (defaults: priority `medium`, status `todo`, description `""`); full create; description echoed and trimmed; absent description defaults empty; **missing due_date → 400; empty/whitespace due_date → 400; valid due_date echoed**; non-string description → 400; missing/blank title → 400; 101-char title → 400; bad priority → 400; bad status → 400; impossible date (Feb 30) → 400; wrong date format → 400; malformed JSON → 400 |
| `GET /api/tasks` | List all; `?status=todo`; `?priority=high`; `q=ship` returns exactly 1; `q=GROCERIES` case-insensitive returns exactly 1; `q=100%` literal wildcard match; invalid status filter → 400; invalid priority filter → 400 |
| Ordering | Three unique-probe tasks return newest-first |
| `GET /api/tasks/{id}` | Existing → 200; missing → 404; non-numeric/zero/negative ID → 400 |
| `PUT /api/tasks/{id}` | Full update; partial (status only) preserves title **and due_date**; explicit description update; **omitted description preserved on partial PUT**; explicit `""` clears description; **empty/whitespace due_date → 400; due_date replaced explicitly**; blank title → 400; bad priority → 400; missing task → 404; bad ID → 400 |
| `GET /api/stats` | 200 + shape |
| `DELETE /api/tasks/{id}` | Existing → 204 with empty body; repeat → 404; bad ID → 400 |
| Cleanup | Stats identical before/after (no test data left) |

Exit code is non-zero when any assertion fails; the summary line reports
`RESULTS: N passed, M failed`.

## 2 — Validation edge cases (design notes)

These behaviors are exercised by the suite or covered by unit-level logic in
`internal/models/task.go`:

| Edge case | Expected behavior |
| --- | --- |
| Title exactly 100 chars | Accepted (boundary) |
| Title 101 chars | 400 |
| Title whitespace-only `"   "` | 400 — treated as missing |
| Title with surrounding spaces | Trimmed, stored without spaces |
| Unicode title (e.g., "Płatć rachunki 🧾") | Accepted; length counted in characters, not bytes |
| `due_date: "2026-02-30"` | 400 — parsed with strict `YYYY-MM-DD` calendar rules |
| `due_date: "12/31/2026"` | 400 — format enforced |
| POST without `due_date` | 400 — `due_date: is required` |
| POST/PUT with `due_date: ""` or `"   "` | 400 — create: `is required`; update: `cannot be empty` |
| PUT omitting `due_date` | 200 — stored date preserved (no clearing) |
| `priority: "HIGH"` (uppercase) | 400 — values are exact |
| Unknown JSON fields (e.g., `{"foo":1}`) | Ignored (Gin binding) — create still requires a valid title |
| `description: 123` (wrong type) | 400 — JSON must decode into the typed struct |
| Malformed JSON body | 400 |
| `q` containing `%` or `_` | Matched literally (LIKE wildcards escaped) |
| `id` = `0`, `-5`, `abc`, `1.5` | 400 (must be a positive integer) |
| Very long description | Accepted — TEXT column, no cap by design |

## 3 — Manual UI test matrix

Run with the stack up (`http://localhost:3000`):

| # | Scenario | Steps | Expected |
| --- | --- | --- | --- |
| M1 | First load | Open app with empty DB | Skeleton, then "No tasks yet — add your first!" with Add button; stats all 0 |
| M2 | Create | **+ New task** → type title → Add | Modal closes; task appears at top; Total/To-do increment |
| M3 | Validation | Modal → submit with empty title | Inline "Title is required."; no request sent |
| M4 | Character counter | Type 101+ chars in title | Counter red, `>100/100`; submit blocked |
| M4b | Due date required | Modal → submit without picking a due date | Inline "Due date is required."; no request sent; field carries `*` and `required` |
| M5 | Description round-trip | Create task with multi-line description | Card shows description under title with line breaks preserved |
| M6 | Mark done | Click checkbox | Row turns struck-through, checkbox green; Done count +1, To-do −1 |
| M7 | Reopen | Click checkbox on done task | Reverts to todo |
| M8 | Edit | Pencil → change title/priority/due date → Save | Card updates in place; stats correct |
| M9 | Delete | Trash → Cancel | Nothing removed |
| M10 | Delete (confirm) | Trash → Delete task | Row disappears; Total −1 |
| M11 | Filter chips | Click **To do**, then **High** | Only matching rows; stats unchanged (global) |
| M12 | Search | Type "groc" slowly | Results update ~300 ms after typing stops |
| M13 | No-match search | Search gibberish | "No tasks match your filters" + Clear filters button |
| M14 | Error banner | Stop backend (`docker compose stop backend`), reload | Red error banner with "Try again"; restart backend, click Try again → recovers |
| M15 | Persistence | `docker compose restart` | All tasks still present (pgdata volume) |
| M16 | Dark mode | Toggle OS dark preference | Entire UI re-themes; colors keep contrast |
| M17 | Mobile | Narrow window to ≤640px | Stats tiles 2×2; filters wrap; actions always visible |
| M18 | Keyboard | Tab through chips/modal; Esc closes modal/dialog | Visible focus rings; Escape works |

## 4 — Regression checkpoints

Before every push: `go build ./...` + `go vet ./...` clean, `npm run build`
clean (strict TS), and the API suite green against the compose stack.
