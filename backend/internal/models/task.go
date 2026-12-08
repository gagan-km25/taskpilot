// Package models defines the Task entity shared by the API and storage
// layers, together with the validation rules enforced on create and update.
package models

import (
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

// Canonical task statuses and priorities. The same value sets are enforced by
// CHECK constraints in PostgreSQL and by input validation in the API layer.
const (
	StatusTodo       = "todo"
	StatusInProgress = "in_progress"
	StatusDone       = "done"

	PriorityLow    = "low"
	PriorityMedium = "medium"
	PriorityHigh   = "high"

	// MaxTitleLength is the maximum allowed title length, in characters.
	MaxTitleLength = 100
)

var (
	ValidStatuses   = map[string]bool{StatusTodo: true, StatusInProgress: true, StatusDone: true}
	ValidPriorities = map[string]bool{PriorityLow: true, PriorityMedium: true, PriorityHigh: true}
)

// Task is a single row of the tasks table, serialized directly as JSON.
// DueDate is "YYYY-MM-DD" or null when the task has no due date.
// Description is optional; absent means the empty string.
type Task struct {
	ID          int64     `json:"id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	Priority    string    `json:"priority"`
	Status      string    `json:"status"`
	DueDate     *string   `json:"due_date"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// TaskInput is the create/update request payload. JSON null and absent fields
// both unmarshal to nil; on create nil fields fall back to defaults, on update
// they leave the stored value unchanged. due_date is required on create (a
// missing or blank value is rejected); on update an explicit "" is rejected
// rather than clearing the stored date — omit the field to keep it.
type TaskInput struct {
	Title       *string `json:"title"`
	Description *string `json:"description"`
	Priority    *string `json:"priority"`
	Status      *string `json:"status"`
	DueDate     *string `json:"due_date"`
}

// Patch is the validated set of column assignments to write. On create every
// field is populated (defaults applied); on update only provided fields are.
// A nil DueDate on update leaves the column untouched; the column itself
// stays nullable in PostgreSQL for pre-existing rows.
type Patch struct {
	Title       *string
	Description *string
	Priority    *string
	Status      *string
	DueDate     *string
}

// ValidationError describes one invalid request field.
type ValidationError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// ValidationErrors collects all validation failures for one request.
type ValidationErrors struct {
	Errors []ValidationError `json:"errors"`
}

func (e *ValidationErrors) Error() string {
	parts := make([]string, len(e.Errors))
	for i, ve := range e.Errors {
		parts[i] = fmt.Sprintf("%s: %s", ve.Field, strings.TrimSpace(ve.Message))
	}
	return strings.Join(parts, "; ")
}

func (e *ValidationErrors) add(field, format string, args ...any) {
	e.Errors = append(e.Errors, ValidationError{Field: field, Message: fmt.Sprintf(format, args...)})
}

// ValidateForCreate checks every create rule and applies defaults. It returns
// a fully populated patch, or the list of validation failures.
func (in *TaskInput) ValidateForCreate() (*Patch, *ValidationErrors) {
	v := &ValidationErrors{}
	p := &Patch{}

	title := validateTitle(in.Title, v)

	// Description is optional free text; provided values are trimmed.
	description := ""
	if in.Description != nil {
		description = strings.TrimSpace(*in.Description)
	}

	priority := PriorityMedium
	if in.Priority != nil {
		priority = validateEnum("priority", in.Priority, ValidPriorities, "low, medium, high", v)
	}

	status := StatusTodo
	if in.Status != nil {
		status = validateEnum("status", in.Status, ValidStatuses, "todo, in_progress, done", v)
	}

	// due_date is required: present, non-blank, and a real YYYY-MM-DD date.
	var dueDate *string
	if in.DueDate == nil || strings.TrimSpace(*in.DueDate) == "" {
		v.add("due_date", "is required")
	} else {
		dueDate = validateDueDate(in.DueDate, v)
	}

	if len(v.Errors) > 0 {
		return nil, v
	}
	p.Title = &title
	p.Description = &description
	p.Priority = &priority
	p.Status = &status
	p.DueDate = dueDate
	return p, nil
}

// ValidateForUpdate checks only the fields present in the payload and returns
// a patch containing exactly those columns, or the list of failures.
func (in *TaskInput) ValidateForUpdate() (*Patch, *ValidationErrors) {
	v := &ValidationErrors{}
	p := &Patch{}

	if in.Title != nil {
		if title := validateTitle(in.Title, v); len(v.Errors) == 0 {
			p.Title = &title
		}
	}
	if in.Description != nil {
		// Omitted keeps the stored value; provided replaces it (trimmed).
		description := strings.TrimSpace(*in.Description)
		p.Description = &description
	}
	if in.Priority != nil {
		if priority := validateEnum("priority", in.Priority, ValidPriorities, "low, medium, high", v); len(v.Errors) == 0 {
			p.Priority = &priority
		}
	}
	if in.Status != nil {
		if status := validateEnum("status", in.Status, ValidStatuses, "todo, in_progress, done", v); len(v.Errors) == 0 {
			p.Status = &status
		}
	}
	if in.DueDate != nil {
		// Provided dates must be a real YYYY-MM-DD value; "" is rejected
		// rather than clearing the stored date. Omitting the field
		// preserves it.
		if strings.TrimSpace(*in.DueDate) == "" {
			v.add("due_date", "cannot be empty")
		} else if d := validateDueDate(in.DueDate, v); len(v.Errors) == 0 {
			p.DueDate = d
		}
	}

	if len(v.Errors) > 0 {
		return nil, v
	}
	return p, nil
}

// validateTitle enforces "required, at most 100 characters" and returns the
// trimmed title. nil or blank titles are reported as required errors.
func validateTitle(s *string, v *ValidationErrors) string {
	if s == nil {
		v.add("title", "is required")
		return ""
	}
	title := strings.TrimSpace(*s)
	if title == "" {
		v.add("title", "is required")
		return ""
	}
	if utf8.RuneCountInString(title) > MaxTitleLength {
		v.add("title", "must be at most %d characters", MaxTitleLength)
		return ""
	}
	return title
}

// validateEnum enforces membership in a fixed value set and returns the value.
func validateEnum(field string, s *string, valid map[string]bool, allowed string, v *ValidationErrors) string {
	value := strings.TrimSpace(*s)
	if !valid[value] {
		v.add(field, "must be one of %s", allowed)
		return ""
	}
	return value
}

// validateDueDate enforces the YYYY-MM-DD format and a real calendar date.
func validateDueDate(s *string, v *ValidationErrors) *string {
	value := strings.TrimSpace(*s)
	if t, err := time.Parse("2006-01-02", value); err != nil || t.Year() < 1 {
		v.add("due_date", "must be a valid date in YYYY-MM-DD format")
		return nil
	}
	return &value
}
