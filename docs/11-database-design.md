# 11 — Database Design

PostgreSQL is the single source of truth: all state, filtering, search,
ordering, and statistics execute here.

## Schema (created automatically on startup)

Definition in `backend/internal/store/store.go` (`schemaStatements`), run
idempotently on every backend start:

```sql
CREATE TABLE IF NOT EXISTS tasks (
    id          BIGSERIAL PRIMARY KEY,
    title       VARCHAR(100) NOT NULL,
    description TEXT        NOT NULL DEFAULT '',
    priority    VARCHAR(6)  NOT NULL DEFAULT 'medium',
    status      VARCHAR(11) NOT NULL DEFAULT 'todo',
    due_date    DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT tasks_priority_check CHECK (priority IN ('low', 'medium', 'high')),
    CONSTRAINT tasks_status_check   CHECK (status   IN ('todo', 'in_progress', 'done'))
);
```

### In-place migration (existing volumes)

```sql
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
```

Ran automatically against the live compose volume when the description
feature shipped — existing rows backfilled to `''` with zero downtime. The
`IF NOT EXISTS` guard makes repeated starts no-ops.

## Columns

| Column | Type | Null | Default | Purpose |
| --- | --- | --- | --- | --- |
| `id` | `BIGSERIAL` | no | sequence | Stable identity; also the tie-breaker for ordering |
| `title` | `VARCHAR(100)` | no | — | Task title (validated ≤100 **characters** in Go; VARCHAR is byte-length in PG, so Go is the authoritative check) |
| `description` | `TEXT` | no | `''` | Optional free-text details |
| `priority` | `VARCHAR(6)` | no | `'medium'` | Enum: low/medium/high |
| `status` | `VARCHAR(11)` | no | `'todo'` | Enum: todo/in_progress/done |
| `due_date` | `DATE` | yes | `NULL` | Required at the API on create (`YYYY-MM-DD`); column stays nullable so pre-existing rows with `NULL` are unaffected — the API rejects clearing a date once set |
| `created_at` | `TIMESTAMPTZ` | no | `now()` | Insert time; drives newest-first ordering |
| `updated_at` | `TIMESTAMPTZ` | no | `now()` | Set to `now()` on every UPDATE |

## Constraints

| Constraint | Kind | Rule |
| --- | --- | --- |
| `tasks_pkey` | Primary key | `id` |
| `tasks_priority_check` | CHECK | `priority IN ('low','medium','high')` |
| `tasks_status_check` | CHECK | `status IN ('todo','in_progress','done')` |
| `title` / `description` / timestamps | `NOT NULL` | No missing values (description defaults to `''`) |

The CHECK constraints mirror the API validators on purpose: even a future
buggy caller cannot corrupt enum columns.

## Indexes

```sql
CREATE INDEX IF NOT EXISTS tasks_status_idx      ON tasks (status);
CREATE INDEX IF NOT EXISTS tasks_priority_idx    ON tasks (priority);
CREATE INDEX IF NOT EXISTS tasks_created_at_idx  ON tasks (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS tasks_title_lower_idx ON tasks (lower(title));
```

| Index | Serves |
| --- | --- |
| `tasks_status_idx` | `?status=` filter |
| `tasks_priority_idx` | `?priority=` filter |
| `tasks_created_at_idx` | Default newest-first ordering (matches `ORDER BY created_at DESC, id DESC` exactly) |
| `tasks_title_lower_idx` | Case-insensitive title search |

## Query catalog

**List with filters + search (parameterized, built in `ListTasks`):**

```sql
SELECT id, title, description, priority, status, due_date::text, created_at, updated_at
FROM tasks
WHERE status = $1                        -- only when ?status= given
  AND priority = $2                      -- only when ?priority= given
  AND title ILIKE $3 ESCAPE '\'          -- only when ?q= given; '%…%' with wildcards escaped
ORDER BY created_at DESC, id DESC;
```

The `ESCAPE '\'` clause makes `%` and `_` in user search text match literally
(`store.go` escapes `\`, `%`, `_` before interpolation — via a parameterized
argument, never string concatenation).

**Get one:**

```sql
SELECT … FROM tasks WHERE id = $1;
```

**Create:**

```sql
INSERT INTO tasks (title, description, priority, status, due_date)
VALUES ($1, $2, $3, $4, $5)
RETURNING id, title, description, priority, status, due_date::text, created_at, updated_at;
```

**Partial update (only provided columns get a SET; `updated_at` always):**

```sql
UPDATE tasks
SET status = $1, updated_at = now()      -- e.g. for {"status":"done"} only
WHERE id = $2
RETURNING …;
```

Omitted JSON fields produce no `SET` entry, which is what preserves stored
values (including `description` and `due_date`) on partial PUTs. An explicit
`""` for `description` binds `''`; validation rejects an explicit `""` for
`due_date` (400) before SQL runs — the stored date can be changed but never
cleared, and the column's nullable type exists only for legacy rows.

**Delete:**

```sql
DELETE FROM tasks WHERE id = $1;         -- 0 rows affected → 404
```

**Stats (single query):**

```sql
SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'todo'),
    COUNT(*) FILTER (WHERE status = 'in_progress'),
    COUNT(*) FILTER (WHERE status = 'done')
FROM tasks;
```

## Connection behavior

- Driver: `pgx` v5 via `database/sql` (`jackc/pgx/v5/stdlib`).
- Startup retry: up to 30 attempts × 2s (tolerates a cold postgres boot);
  respects context cancellation.
- Pool: max 10 open / 5 idle connections, 1h connection lifetime.
- DSN from `DATABASE_URL` or `DB_HOST/PORT/USER/PASSWORD/NAME/SSLMODE`
  (compose defaults: user/password/name `taskpilot`, host `db`, sslmode
  `disable`).

## Inspecting the live database

```bash
docker compose exec db psql -U taskpilot -d taskpilot
\d tasks                          -- table, constraints, indexes
SELECT * FROM tasks ORDER BY id;
SELECT status, count(*) FROM tasks GROUP BY status;
```
