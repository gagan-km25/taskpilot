# 09 — SDLC Deliverables Traceability

Phase-to-artifact matrix: each SDLC phase, the deliverable that satisfies it,
and where it lives.

| SDLC phase | Deliverable | Artifact (path) |
| --- | --- | --- |
| **Planning** | Problem statement, scope, constraints | [01-assignment-overview.md](01-assignment-overview.md) |
| **Requirements** | Functional (Q1–Q4) + non-functional requirements | [02-requirements.md](02-requirements.md) |
| **Analysis** | User stories with acceptance criteria | [03-user-stories.md](03-user-stories.md) |
| **Design — architecture** | System architecture & request flow | [04-architecture.md](04-architecture.md) |
| **Design — database** | Schema, constraints, indexes, query catalog | [11-database-design.md](11-database-design.md) |
| **Design — API** | REST contract, validation rules, status codes | [10-api-reference.md](10-api-reference.md), [API.md](API.md) |
| **Design — security** | Threat considerations & mitigations | [12-security-review.md](12-security-review.md) |
| **Implementation — backend** | Go + Gin API over PostgreSQL | `backend/cmd/server/main.go`, `backend/internal/{api,models,store}` |
| **Implementation — frontend** | React + TypeScript UI | `frontend/src/` (`App.tsx`, `api.ts`, `components/`) |
| **Implementation — packaging** | Dockerfiles, Nginx proxy, compose | `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml` |
| **Testing — automated** | API assertion suite (56 checks) | `backend/scripts/api_tests.sh` |
| **Testing — plan & matrix** | Test plan, edge cases, manual UI matrix | [06-test-plan.md](06-test-plan.md) |
| **Deployment** | One-command bring-up & operations | [14-execution-commands.md](14-execution-commands.md), README quickstart |
| **Maintenance** | Troubleshooting & known issues | [17-troubleshooting-guide.md](17-troubleshooting-guide.md), [08-known-issues.md](08-known-issues.md) |
| **Project management** | Sprint milestones aligned to commits | [07-sprint-plan.md](07-sprint-plan.md) |
| **Process record** | Prompt log & AI-tooling usage | [05-prompt-log.md](05-prompt-log.md), [15-claude-code-usage.md](15-claude-code-usage.md) |
| **Demo / handover** | Walkthrough script | [16-demo-script.md](16-demo-script.md) |
| **Acceptance** | Verification checklist with evidence + evaluator sign-off | [13-acceptance-checklist.md](13-acceptance-checklist.md), [ACCEPTANCE_CHECKLIST.md](ACCEPTANCE_CHECKLIST.md) |

## Requirement → code → test traceability chain

Example chain (one per requirement group, same pattern holds for all):

```
Q2.1 (POST validation)                     [02-requirements.md]
  → models.ValidateForCreate               [backend/internal/models/task.go]
  → handlers.CreateTask 400 paths          [backend/internal/api/handlers.go]
  → suite: "missing title", "101-char title",
    "bad priority", "impossible date", …    [backend/scripts/api_tests.sh]
```

```
E2 (description preserved on partial PUT)   [02-requirements.md, Extension]
  → models.ValidateForUpdate nil-skip       [backend/internal/models/task.go]
  → store.UpdateTask nil-column-skip        [backend/internal/store/store.go]
  → suite: "omitted description preserved on partial PUT"
                                            [backend/scripts/api_tests.sh]
```

```
Q3.5 (empty state)                         [02-requirements.md]
  → EmptyState.tsx exact copy requirement   [frontend/src/components/EmptyState.tsx]
  → manual matrix M1                        [06-test-plan.md]
```
