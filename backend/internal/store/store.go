// Package store owns all PostgreSQL access for TaskPilot: connection with
// startup retry, schema migration, and the task and stats queries.
package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"taskpilot/backend/internal/models"
)

// ErrNotFound is returned when a task ID does not exist.
var ErrNotFound = errors.New("task not found")

// Store wraps the PostgreSQL connection pool.
type Store struct{ db *sql.DB }

// schemaStatements are executed on startup, in order. CREATE ... IF NOT EXISTS
// makes repeated starts safe against an already-migrated database; the ALTER
// migrates the description column into existing PostgreSQL volumes without
// touching their rows.
var schemaStatements = []string{
	`CREATE TABLE IF NOT EXISTS tasks (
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
	)`,
	`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''`,
	`CREATE INDEX IF NOT EXISTS tasks_status_idx      ON tasks (status)`,
	`CREATE INDEX IF NOT EXISTS tasks_priority_idx    ON tasks (priority)`,
	`CREATE INDEX IF NOT EXISTS tasks_created_at_idx  ON tasks (created_at DESC, id DESC)`,
	`CREATE INDEX IF NOT EXISTS tasks_title_lower_idx ON tasks (lower(title))`,
}

const taskColumns = `id, title, description, priority, status, due_date::text, created_at, updated_at`

// Open connects to PostgreSQL, retrying until the database is reachable so
// the backend can start alongside a still-initializing postgres container.
func Open(ctx context.Context, dsn string, attempts int, interval time.Duration) (*Store, error) {
	if attempts < 1 {
		attempts = 1
	}
	var lastErr error
	for attempt := 1; attempt <= attempts; attempt++ {
		db, err := sql.Open("pgx", dsn)
		if err == nil {
			err = db.PingContext(ctx)
			if err == nil {
				db.SetMaxOpenConns(10)
				db.SetMaxIdleConns(5)
				db.SetConnMaxLifetime(time.Hour)
				return &Store{db: db}, nil
			}
			db.Close()
		}
		lastErr = err
		log.Printf("database not ready (attempt %d/%d): %v", attempt, attempts, err)
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(interval):
		}
	}
	return nil, fmt.Errorf("could not connect to database after %d attempts: %w", attempts, lastErr)
}

// Close releases the connection pool.
func (s *Store) Close() error { return s.db.Close() }

// Migrate creates the tasks table and its indexes if they do not exist.
func (s *Store) Migrate(ctx context.Context) error {
	for _, stmt := range schemaStatements {
		if _, err := s.db.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("schema migration failed: %w", err)
		}
	}
	return nil
}

// TaskFilter narrows ListTasks. Empty string means "no restriction".
// Search is matched against the title, case-insensitively, as a literal
// substring (LIKE wildcards in the search text are escaped).
type TaskFilter struct {
	Status   string
	Priority string
	Search   string
}

// likeEscaper neutralizes LIKE wildcards so user input matches literally.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func likePattern(s string) string { return "%" + likeEscaper.Replace(s) + "%" }

// ListTasks returns tasks newest first, with status, priority, and title
// search filtering all performed in SQL.
func (s *Store) ListTasks(ctx context.Context, f TaskFilter) ([]models.Task, error) {
	var (
		where []string
		args  []any
	)
	if f.Status != "" {
		args = append(args, f.Status)
		where = append(where, fmt.Sprintf("status = $%d", len(args)))
	}
	if f.Priority != "" {
		args = append(args, f.Priority)
		where = append(where, fmt.Sprintf("priority = $%d", len(args)))
	}
	if f.Search != "" {
		args = append(args, likePattern(f.Search))
		where = append(where, fmt.Sprintf("title ILIKE $%d ESCAPE '\\'", len(args)))
	}

	query := `SELECT ` + taskColumns + ` FROM tasks`
	if len(where) > 0 {
		query += ` WHERE ` + strings.Join(where, ` AND `)
	}
	query += ` ORDER BY created_at DESC, id DESC`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list tasks: %w", err)
	}
	defer rows.Close()

	tasks := []models.Task{}
	for rows.Next() {
		t, err := scanTask(rows)
		if err != nil {
			return nil, fmt.Errorf("list tasks: %w", err)
		}
		tasks = append(tasks, t)
	}
	return tasks, rows.Err()
}

// GetTask returns a single task by ID, or ErrNotFound.
func (s *Store) GetTask(ctx context.Context, id int64) (models.Task, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT `+taskColumns+` FROM tasks WHERE id = $1`, id)
	t, err := scanTask(row)
	if errors.Is(err, sql.ErrNoRows) {
		return models.Task{}, ErrNotFound
	}
	if err != nil {
		return models.Task{}, fmt.Errorf("get task: %w", err)
	}
	return t, nil
}

// CreateTask inserts a fully-validated patch and returns the stored task.
func (s *Store) CreateTask(ctx context.Context, p models.Patch) (models.Task, error) {
	row := s.db.QueryRowContext(ctx,
		`INSERT INTO tasks (title, description, priority, status, due_date)
		 VALUES ($1, $2, $3, $4, $5)
		 RETURNING `+taskColumns,
		*p.Title, *p.Description, *p.Priority, *p.Status, p.DueDate)
	t, err := scanTask(row)
	if err != nil {
		return models.Task{}, fmt.Errorf("create task: %w", err)
	}
	return t, nil
}

// UpdateTask applies only the columns present in the patch and returns the
// updated task, or ErrNotFound when the ID does not exist.
func (s *Store) UpdateTask(ctx context.Context, id int64, p models.Patch) (models.Task, error) {
	sets := []string{"updated_at = now()"}
	var args []any
	if p.Title != nil {
		args = append(args, *p.Title)
		sets = append(sets, fmt.Sprintf("title = $%d", len(args)))
	}
	if p.Description != nil {
		args = append(args, *p.Description)
		sets = append(sets, fmt.Sprintf("description = $%d", len(args)))
	}
	if p.Priority != nil {
		args = append(args, *p.Priority)
		sets = append(sets, fmt.Sprintf("priority = $%d", len(args)))
	}
	if p.Status != nil {
		args = append(args, *p.Status)
		sets = append(sets, fmt.Sprintf("status = $%d", len(args)))
	}
	if p.DueDate != nil {
		// An explicit empty string clears the date; bind NULL, not ''.
		var due any
		if *p.DueDate != "" {
			due = *p.DueDate
		}
		args = append(args, due)
		sets = append(sets, fmt.Sprintf("due_date = $%d", len(args)))
	}
	args = append(args, id)

	query := `UPDATE tasks SET ` + strings.Join(sets, `, `) +
		fmt.Sprintf(` WHERE id = $%d RETURNING `, len(args)) + taskColumns
	row := s.db.QueryRowContext(ctx, query, args...)
	t, err := scanTask(row)
	if errors.Is(err, sql.ErrNoRows) {
		return models.Task{}, ErrNotFound
	}
	if err != nil {
		return models.Task{}, fmt.Errorf("update task: %w", err)
	}
	return t, nil
}

// DeleteTask removes a task by ID, or returns ErrNotFound.
func (s *Store) DeleteTask(ctx context.Context, id int64) error {
	res, err := s.db.ExecContext(ctx, `DELETE FROM tasks WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("delete task: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

// Stats holds the aggregate task counts served by GET /api/stats.
type Stats struct {
	Total      int64 `json:"total"`
	Todo       int64 `json:"todo"`
	InProgress int64 `json:"in_progress"`
	Done       int64 `json:"done"`
}

// GetStats aggregates status counts in a single SQL query.
func (s *Store) GetStats(ctx context.Context) (Stats, error) {
	var st Stats
	err := s.db.QueryRowContext(ctx,
		`SELECT
			COUNT(*),
			COUNT(*) FILTER (WHERE status = 'todo'),
			COUNT(*) FILTER (WHERE status = 'in_progress'),
			COUNT(*) FILTER (WHERE status = 'done')
		 FROM tasks`,
	).Scan(&st.Total, &st.Todo, &st.InProgress, &st.Done)
	if err != nil {
		return Stats{}, fmt.Errorf("get stats: %w", err)
	}
	return st, nil
}

// scanTask reads one row via QueryRow or Rows into a Task. due_date is cast
// to text in the query, so it scans as "YYYY-MM-DD" or NULL.
func scanTask(row interface{ Scan(dest ...any) error }) (models.Task, error) {
	var t models.Task
	var due sql.NullString
	if err := row.Scan(&t.ID, &t.Title, &t.Description, &t.Priority, &t.Status, &due, &t.CreatedAt, &t.UpdatedAt); err != nil {
		return models.Task{}, err
	}
	if due.Valid {
		t.DueDate = &due.String
	}
	return t, nil
}
