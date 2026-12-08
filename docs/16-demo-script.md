# 16 — Demo Script (3–5 minutes)

Step-by-step walkthrough for demonstrating TaskPilot. The demo video itself
was skipped; this script is the full narrative.

**Setup (before recording):** `docker compose up --build -d`, then
`bash backend/scripts/api_tests.sh` to prove green, then
`docker compose exec db psql -U taskpilot -d taskpilot -c "TRUNCATE tasks
RESTART IDENTITY;"` so the demo starts from a clean slate.

---

### [0:00] Intro — the problem (30s)

> "This is TaskPilot, a personal task tracker — React and TypeScript on the
> front, Go with Gin in the middle, PostgreSQL underneath, all up with one
> Docker Compose command. Everything you'll see — filtering, search, stats —
> happens in SQL, not in the browser."

*Terminal:* `docker compose ps` — three services, db healthy.

### [0:30] First look — empty state (30s)

*Browser:* open `http://localhost:3000`.

> "Fresh install: stats all zero, and a clear empty state — 'No tasks yet —
> add your first!' — with a call to action. Nothing is faked; this is the
> real API answering."

### [1:00] Creating tasks — validation included (1 min)

1. Click **+ New task**.
2. Submit empty → "Title is required." appears; submit with the date still
   empty → "Due date is required." *Say:* "Client-side validation mirrors
   the backend exactly — both fields are mandatory now."
3. Type "Ship v1.2 release", description "Tag, changelog, deploy",
   priority **High**, status **In progress**, due date a few days out. Show
   the `n/100` counter while typing. Save → appears instantly at top; stats
   tick to total 1.
4. Add two more quickly: "Buy groceries" (due today), "Book dentist" (past
   due date — shows red).

*Point out:* description text under the title, due-date colors (red overdue),
In-progress badge.

### [2:00] Stats & lifecycle (45s)

1. Click "Buy groceries" checkbox → done: strikethrough, green check, Done
   count +1, To-do −1.
2. Click again → reopens.

> "One click to complete — a partial PUT that sends only the status, so the
> description and everything else survive untouched."

### [2:45] Filter & search — server-side (1 min)

1. Click **To do** chip → list filters. *Say:* "That's a WHERE clause in
   PostgreSQL, not a client filter."
2. Click **High** → narrows further.
3. Type `GROC` in search (slowly) → results settle ~300 ms after typing
   stops.

> "Debounced, and case-insensitive — Postgres ILIKE under the hood, with
   LIKE wildcards escaped so a search for '100%' is literal."

4. Click **All / All**, clear the search box.

### [3:45] Edit & delete — confirmation (45s)

1. Pencil on "Ship v1.2 release" → change status to **Done**, Save.
2. Trash on "Book dentist" → dialog appears naming the task → **Cancel**
   first ("safe"), then **Delete task** → gone, Total −1.

### [4:30] Reliability & cleanup proof (30s)

*Terminal:*
```bash
docker compose stop backend      # error banner appears on refresh
```
*Browser:* reload → red "Something went wrong" banner with **Try again**.
```bash
docker compose start backend     # click Try again → recovers
```

Then run the suite live:
```bash
bash backend/scripts/api_tests.sh
```
> "64 assertions against the live API — every status code, validation rule,
> and the description semantics — and notice the last check: stats before
> equal stats after, because the suite deletes only the tasks it created.
> Zero mess left behind."

### [5:00] Close

> "Full stack, one command, real SQL everywhere, self-cleaning test suite.
> The README quickstart gets anyone running in under ten minutes."

---

**Demo data cleanup afterwards:**
`docker compose exec db psql -U taskpilot -d taskpilot -c "TRUNCATE tasks RESTART IDENTITY;"`
