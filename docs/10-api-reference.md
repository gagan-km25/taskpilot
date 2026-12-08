# 10 — REST API Reference

Full specification of the TaskPilot API. Quick-reference version:
[API.md](API.md).

- **Base URL:** `/api` — on the compose stack via Nginx at
  `http://localhost:3000/api`; on the bare Go server at
  `http://localhost:8080/api`.
- **Content type:** `application/json` for all request bodies and responses
  (except `204`, which has no body).
- **Auth:** none — the API is intentionally open (single-user scope).
- **Error format:** every failure returns `{"error": "<message>"}`.

## Resource: Task

```json
{
  "id": 1,
  "title": "Buy groceries",
  "description": "Milk, eggs, and the good bread",
  "priority": "medium",
  "status": "todo",
  "due_date": "2026-12-10",
  "created_at": "2026-12-06T17:43:35.786484Z",
  "updated_at": "2026-12-06T17:43:35.786484Z"
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `id` | integer | Server-assigned, positive |
| `title` | string | Required on create; trimmed; ≤ **100 characters** |
| `description` | string | Optional free text; trimmed; `""` when absent or cleared |
| `priority` | string | `low` \| `medium` \| `high`; default `medium` |
| `status` | string | `todo` \| `in_progress` \| `done`; default `todo` |
| `due_date` | string \| null | **Required on create**; `YYYY-MM-DD`, must be a real calendar date; `null` appears only for legacy rows — the API never clears a date |
| `created_at` / `updated_at` | string | RFC 3339 timestamps (read-only); `updated_at` changes on every write |

## POST /api/tasks

Create a task. Absent optional fields take their defaults; `title` and
`due_date` are required.

Request:

```json
{
  "title": "Ship the release",
  "description": "Tag v1.2.0 and write the changelog",
  "priority": "high",
  "status": "in_progress",
  "due_date": "2026-12-31"
}
```

| Status | When | Body |
| --- | --- | --- |
| `201 Created` | Task stored | The created task |
| `400 Bad Request` | Title missing/blank/over 100 chars; priority or status not in its enum; `due_date` missing/blank or not a real `YYYY-MM-DD` date; `description` not a string; body not valid JSON | `{"error": "..."}` |
| `500 Internal Server Error` | Unexpected server/database failure | `{"error": "could not create task"}` |

Example 400:

```
POST /api/tasks  →  400
{"error":"title: is required; due_date: is required"}
```

## GET /api/tasks

List tasks. All filtering executes in SQL; results are **always newest first**
(`ORDER BY created_at DESC, id DESC`).

Query parameters (optional, combined with AND):

| Parameter | Values | Invalid value → |
| --- | --- | --- |
| `status` | `todo` \| `in_progress` \| `done` | `400` |
| `priority` | `low` \| `medium` \| `high` | `400` |
| `q` | any text — case-insensitive substring match on title; `%` and `_` match literally | (free text — cannot be invalid) |

| Status | When | Body |
| --- | --- | --- |
| `200 OK` | Query executed (possibly empty result) | JSON **array** of tasks |
| `400 Bad Request` | Unknown `status`/`priority` value | `{"error": "..."}` |
| `500 Internal Server Error` | Unexpected failure | `{"error": "could not list tasks"}` |

Examples:

```
GET /api/tasks?status=todo&priority=high   → 200, array
GET /api/tasks?q=GROCERIES                → 200, array (case-insensitive)
GET /api/tasks?status=weird               → 400 {"error":"invalid status filter: must be one of todo, in_progress, done"}
```

## GET /api/tasks/{id}

Fetch one task.

| Status | When | Body |
| --- | --- | --- |
| `200 OK` | Task exists | The task |
| `400 Bad Request` | `{id}` not a positive integer (`abc`, `0`, `-5`, `1.5`) | `{"error": "invalid task ID: must be a positive integer"}` |
| `404 Not Found` | No task with that ID | `{"error": "task not found"}` |
| `500 Internal Server Error` | Unexpected failure | `{"error": "could not get task"}` |

## PUT /api/tasks/{id}

Update a task. **Partial semantics:** send only the fields to change.

| Payload | Effect |
| --- | --- |
| Field omitted (or JSON `null`) | Stored value **preserved** (including `description` and `due_date`) |
| `description` present | Replaced with the trimmed value; `""` empties it |
| `due_date` present | Replaced; `""` or blank → **400** (`due_date: cannot be empty` — a date cannot be cleared) |
| Any other field present | Validated and replaced |

| Status | When | Body |
| --- | --- | --- |
| `200 OK` | Updated | The updated task |
| `400 Bad Request` | Invalid `{id}`; or a provided field fails its create-time rule; or body not valid JSON | `{"error": "..."}` |
| `404 Not Found` | No task with that ID | `{"error": "task not found"}` |
| `500 Internal Server Error` | Unexpected failure | `{"error": "could not update task"}` |

Examples:

```
PUT /api/tasks/7  {"status":"done"}            → 200  (title, description, priority, due_date untouched)
PUT /api/tasks/7  {"description":"Updated"}    → 200
PUT /api/tasks/7  {"due_date":"2027-01-15"}    → 200  (date replaced)
PUT /api/tasks/7  {"due_date":""}              → 400  (due_date: cannot be empty)
PUT /api/tasks/999 {"title":"ghost"}           → 404
PUT /api/tasks/0   {"title":"x"}               → 400
```

## DELETE /api/tasks/{id}

Delete a task permanently.

| Status | When | Body |
| --- | --- | --- |
| `204 No Content` | Deleted | *(empty)* |
| `400 Bad Request` | `{id}` not a positive integer | `{"error": "invalid task ID: must be a positive integer"}` |
| `404 Not Found` | No task with that ID (including already deleted) | `{"error": "task not found"}` |
| `500 Internal Server Error` | Unexpected failure | `{"error": "could not delete task"}` |

## GET /api/stats

Aggregate counters, computed in one SQL query
(`COUNT(*) FILTER (WHERE status = …)`).

| Status | When | Body |
| --- | --- | --- |
| `200 OK` | Query executed | `{"total": n, "todo": n, "in_progress": n, "done": n}` |
| `500 Internal Server Error` | Unexpected failure | `{"error": "could not get stats"}` |

## Validation summary

| Rule | Where enforced |
| --- | --- |
| Title required, trimmed, ≤100 characters | `internal/models/task.go` `validateTitle` + DB `VARCHAR(100)` |
| Priority/status enums | Go validators + DB CHECK constraints (defense in depth) |
| `due_date` required on create, strict `YYYY-MM-DD` real date, non-clearable on update | `validateDueDate` (`time.Parse("2006-01-02")`) + create/update validators + DB `DATE` |
| Description trimmed; wrong JSON type → 400 | Gin typed binding + `ValidateForCreate/Update` |
| `{id}` positive integer | `parseID` in `handlers.go` |
| Filter values must be valid enums | `ListTasks` handler |
