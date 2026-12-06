# 01 — Assignment Overview

## Problem statement

Build **TaskPilot**, a complete personal task tracker: a single-user web
application for creating, editing, completing, filtering, searching, and
deleting tasks, with live statistics.

The application must be a real full-stack product — not a prototype. All state
lives in PostgreSQL, all filtering and search execute in SQL, and the whole
system runs with one command via Docker Compose.

## Mandatory stack

| Layer | Technology | Location |
| --- | --- | --- |
| Frontend | React + TypeScript (Vite) | `frontend/` |
| Backend | Go + Gin | `backend/` |
| Database | PostgreSQL 16 | `docker-compose.yml` (service `db`) |
| Packaging | Docker + Docker Compose | root + per-service Dockerfiles |

## Scope constraints

- **Single-user only.** No authentication, no roles, no external
  integrations, no multi-tenancy.
- **All state, filtering, and search execute in PostgreSQL.** No in-memory or
  browser-only persistence; the client is a thin rendering layer over the
  REST API.
- Git history must show meaningful commits after each major phase
  (DB/backend, frontend, Docker/README, and follow-up milestones).

## Deliverables

1. **Go + Gin REST backend** (`backend/`) exposing
   `POST/GET/PUT/DELETE /api/tasks`, `GET /api/tasks/{id}`, and
   `GET /api/stats`, with a documented status-code contract, startup schema
   creation, and a connection retry loop.
2. **React + TypeScript frontend** (`frontend/`) with a stats bar, status and
   priority filter chips, a debounced search box, an add/edit modal with
   client-side validation, quick mark-done toggle, delete-with-confirmation,
   and distinct loading / empty / error states.
3. **Containerization** — multi-stage Dockerfiles for both services, an
   Nginx reverse proxy for `/api`, and a `docker-compose.yml` starting
   `db` (with healthcheck), `backend`, and `frontend` published on port 3000.
4. **Documentation** — a README with a sub-10-minute quickstart, HTTP status
   code documentation, and a full `docs/` suite (see
   [README § Documentation](../README.md#documentation)).
5. **Verification** — an API test suite
   (`backend/scripts/api_tests.sh`) that runs against the live compose stack,
   verifies every status code, cleans up after itself, and leaves pre-existing
   tasks untouched.

## Extension delivered after the base build

An optional free-text **description** field, added end to end: database
column (with in-place migration for existing volumes), backend model and
validation (trim on write, preserve-on-omit for partial updates), and a
frontend textarea plus card display.

See [02-requirements.md](02-requirements.md) for the requirement-to-implementation
map and [13-acceptance-checklist.md](13-acceptance-checklist.md) for the
verification evidence.
