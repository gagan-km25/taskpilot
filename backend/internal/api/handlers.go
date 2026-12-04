// Package api exposes the TaskPilot REST endpoints via Gin.
package api

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"

	"taskpilot/backend/internal/models"
	"taskpilot/backend/internal/store"
)

// Handler carries the store into the Gin route closures.
type Handler struct{ store *store.Store }

// New builds a Handler over the given store.
func New(s *store.Store) *Handler { return &Handler{store: s} }

// errorJSON writes the uniform {"error": "..."} failure body.
func errorJSON(c *gin.Context, status int, msg string) {
	c.JSON(status, gin.H{"error": msg})
}

// parseID reads the numeric {id} path parameter. Malformed, zero, or negative
// IDs are rejected with 400 before the database is touched.
func parseID(c *gin.Context) (int64, bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		errorJSON(c, http.StatusBadRequest, "invalid task ID: must be a positive integer")
		return 0, false
	}
	return id, true
}

// bindJSON decodes the request body, mapping malformed JSON to 400.
func bindJSON(c *gin.Context, in *models.TaskInput) bool {
	if err := c.ShouldBindJSON(in); err != nil {
		errorJSON(c, http.StatusBadRequest, "request body must be valid JSON")
		return false
	}
	return true
}

// CreateTask handles POST /api/tasks.
func (h *Handler) CreateTask(c *gin.Context) {
	var in models.TaskInput
	if !bindJSON(c, &in) {
		return
	}
	patch, vErrs := in.ValidateForCreate()
	if vErrs != nil {
		errorJSON(c, http.StatusBadRequest, vErrs.Error())
		return
	}
	task, err := h.store.CreateTask(c.Request.Context(), *patch)
	if err != nil {
		errorJSON(c, http.StatusInternalServerError, "could not create task")
		return
	}
	c.JSON(http.StatusCreated, task)
}

// ListTasks handles GET /api/tasks?status=&priority=&q=.
// All filtering happens in SQL; invalid filter values are rejected with 400.
func (h *Handler) ListTasks(c *gin.Context) {
	filter := store.TaskFilter{
		Status:   strings.TrimSpace(c.Query("status")),
		Priority: strings.TrimSpace(c.Query("priority")),
		Search:   strings.TrimSpace(c.Query("q")),
	}
	if filter.Status != "" && !models.ValidStatuses[filter.Status] {
		errorJSON(c, http.StatusBadRequest, "invalid status filter: must be one of todo, in_progress, done")
		return
	}
	if filter.Priority != "" && !models.ValidPriorities[filter.Priority] {
		errorJSON(c, http.StatusBadRequest, "invalid priority filter: must be one of low, medium, high")
		return
	}
	tasks, err := h.store.ListTasks(c.Request.Context(), filter)
	if err != nil {
		errorJSON(c, http.StatusInternalServerError, "could not list tasks")
		return
	}
	c.JSON(http.StatusOK, tasks)
}

// GetTask handles GET /api/tasks/{id}.
func (h *Handler) GetTask(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	task, err := h.store.GetTask(c.Request.Context(), id)
	if errors.Is(err, store.ErrNotFound) {
		errorJSON(c, http.StatusNotFound, "task not found")
		return
	}
	if err != nil {
		errorJSON(c, http.StatusInternalServerError, "could not get task")
		return
	}
	c.JSON(http.StatusOK, task)
}

// UpdateTask handles PUT /api/tasks/{id}. Only fields present in the payload
// are changed; every provided field must pass the same rules as create.
func (h *Handler) UpdateTask(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in models.TaskInput
	if !bindJSON(c, &in) {
		return
	}
	patch, vErrs := in.ValidateForUpdate()
	if vErrs != nil {
		errorJSON(c, http.StatusBadRequest, vErrs.Error())
		return
	}
	task, err := h.store.UpdateTask(c.Request.Context(), id, *patch)
	if errors.Is(err, store.ErrNotFound) {
		errorJSON(c, http.StatusNotFound, "task not found")
		return
	}
	if err != nil {
		errorJSON(c, http.StatusInternalServerError, "could not update task")
		return
	}
	c.JSON(http.StatusOK, task)
}

// DeleteTask handles DELETE /api/tasks/{id}.
func (h *Handler) DeleteTask(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	err := h.store.DeleteTask(c.Request.Context(), id)
	if errors.Is(err, store.ErrNotFound) {
		errorJSON(c, http.StatusNotFound, "task not found")
		return
	}
	if err != nil {
		errorJSON(c, http.StatusInternalServerError, "could not delete task")
		return
	}
	c.Status(http.StatusNoContent)
}

// GetStats handles GET /api/stats.
func (h *Handler) GetStats(c *gin.Context) {
	stats, err := h.store.GetStats(c.Request.Context())
	if err != nil {
		errorJSON(c, http.StatusInternalServerError, "could not get stats")
		return
	}
	c.JSON(http.StatusOK, stats)
}
