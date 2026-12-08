# 03 — User Stories & Acceptance Criteria

A single user ("I") tracks their personal tasks. Each story lists verifiable
acceptance criteria, mapped to where the behavior lives.

## US-1 — Create a task

> As a user, I want to add a task with a title, optional details, priority,
> a required due date, and status, so I don't forget what matters.

**Acceptance criteria**

- Clicking **+ New task** opens a modal with Title (required), Description
  (optional), Priority (default Medium), Status (default To do), and a
  required due date (`*` marked, `required` attribute).
- Saving a valid task closes the modal, refetches the list and stats, and the
  new task appears at the top of the list (newest first).
- Submitting with a blank title shows "Title is required." inline; submitting
  without a due date shows "Due date is required." — neither reaches the
  server.
- The title counter shows `n/100` and turns red past 100 characters; the
  backend independently rejects titles over 100 characters with 400.
- The API returns `201 Created` with the stored task, defaulting status to
  `todo`, priority to `medium`, description to `""`, and echoing the trimmed
  values.
- Evidence: `TaskModal.tsx`; `POST /api/tasks` in
  [10-api-reference.md](10-api-reference.md).

## US-2 — View my tasks

> As a user, I want to see all my tasks at a glance, newest first, so I know
> what I've added recently.

**Acceptance criteria**

- All tasks are listed newest first (`created_at DESC, id DESC` — SQL
  `ORDER BY`, not client-side sorting).
- Each row shows the title, status badge, priority badge, and due date when
  present; a non-empty description renders under the title.
- While the first fetch is in flight, a skeleton placeholder shows.
- Evidence: `TaskList.tsx`, `store.ListTasks`.

## US-3 — Filter and search

> As a user, I want to filter by status and priority and search by title, so
> I can find tasks quickly.

**Acceptance criteria**

- Status chips: All / To do / In progress / Done. Priority chips: All / Low /
  Medium / High. Exactly one chip per group is active at a time.
- Typing in the search box triggers a request only after 300 ms of quiet
  (debounced); the input itself never lags.
- Filtering and search execute in PostgreSQL (`WHERE status = …`, `AND
  priority = …`, `AND title ILIKE '%q%' ESCAPE '\'`); `%`/`_` in the query
  match literally.
- Search is case-insensitive ("GROCERIES" finds "Buy groceries").
- With filters active and no matches, the empty state offers "Clear filters";
  with no filters and no tasks, it shows "No tasks yet — add your first!".
- Evidence: `FilterBar.tsx`, `App.tsx` debounce effect, `store.ListTasks`.

## US-4 — See live stats

> As a user, I want current counts of total, to-do, in-progress, and done
> tasks, so I can gauge my workload.

**Acceptance criteria**

- Four tiles show Total, To do, In progress, Done, computed by SQL
  (`COUNT(*) FILTER`) — never client-side.
- Counts refresh after every create, update, and delete.
- While stats load, tiles show a dash placeholder.
- Evidence: `StatsBar.tsx`, `store.GetStats`.

## US-5 — Edit a task

> As a user, I want to change any field of an existing task, so it stays
  accurate.

**Acceptance criteria**

- The pencil icon opens the same modal pre-filled with the task's current
  values; saving sends a full update and refreshes the list.
- Partial API updates preserve omitted fields: `PUT {"status":"done"}` leaves
  title, description, priority, and due date untouched (verified by the test
  suite's omission-preservation assertions).
- Sending `""` for `description` empties it; sending `""` for `due_date` is
  rejected with 400 — a due date cannot be cleared, only changed.
- Unknown IDs return `404`; invalid payloads return `400`.
- Evidence: `TaskModal.tsx`, `handlers.UpdateTask`, api_tests.sh "omitted
  description preserved on partial PUT".

## US-6 — Quickly mark a task done

> As a user, I want one click to mark a task done or reopen it, so tracking
> takes no effort.

**Acceptance criteria**

- Each row has a checkbox: checked = done (title struck through); clicking it
  toggles via `PUT {"status": "done"}` or `{"status": "todo"}`.
- The row dims while the request is in flight and the checkbox is disabled to
  prevent double submits.
- The toggle sends only the status field, so all other fields (including
  description) are preserved server-side.
- Stats refresh after the toggle completes.
- Evidence: `TaskList.tsx`, `App.handleToggle`.

## US-7 — Delete a task

> As a user, I want to remove a task I no longer need, without accidentally
> deleting the wrong one.

**Acceptance criteria**

- The trash icon opens a confirmation dialog naming the task ("*Buy
  groceries* will be permanently removed.").
- Confirming sends `DELETE` and refreshes; Cancel or Escape closes harmlessly.
- Success is `204 No Content` with an empty body; deleting a missing task
  returns `404`.
- Evidence: `ConfirmDialog.tsx`, `handlers.DeleteTask`.

## US-8 — Trust the app's state (quality signals)

> As a user, I want clear feedback when something is wrong, so I trust the
  app over my own memory.

**Acceptance criteria**

- If the API fails, a red banner appears ("Something went wrong" + the
  server's message) with a **Try again** button that re-runs the fetch.
- Validation errors are reported before submission (client) and re-checked
  server-side (defense in depth).
- Restarting the stack preserves data (PostgreSQL volume) and migrates the
  schema in place when the description column was added.
- Evidence: `ErrorBanner.tsx`, `store.Open`/`Migrate`, api_tests.sh
  "no test data left behind".
