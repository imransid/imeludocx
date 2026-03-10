# imeluDocx Backend – API Reference

Base URL: `http://localhost:3847` (or `PORT` from env).

---

## Projects

| Method | Path | Description |
|--------|------|-------------|
| GET | `/projects` | List all projects |
| POST | `/projects` | Create project |
| GET | `/projects/:id` | Get one project |
| PATCH | `/projects/:id` | Update project |
| DELETE | `/projects/:id` | Delete project (cascades docs, memory, logs) |

### POST /projects

**Body (JSON):**

- `name` (string, required)
- `path` (string, required) – absolute path to project root
- `configJson` (object, optional) – imeluDocx doc config overrides (srcDir, docsDir, includePatterns, etc.)

**Response:** Project object (id, name, path, configJson, createdAt, updatedAt).

---

## Docs

| Method | Path | Description |
|--------|------|-------------|
| GET | `/projects/:id/docs` | List doc pages for project |
| GET | `/projects/:id/docs/by-path?path=api/auth/auth.service` | Get doc by docPath |
| GET | `/projects/:id/docs/:docId` | Get doc by UUID |
| POST | `/projects/:id/docs/generate` | Trigger imeluDocx AI doc generation/update |
| POST | `/docs/generate-by-path` | Generate docs for a folder path (creates project if needed) |

### POST /projects/:id/docs/generate

**Response:** `projectId`, `created`, `updated`, `skipped`, `errors` (string[])

### POST /docs/generate-by-path

**Body (JSON):** `path` (string, required – project root folder), `name` (string, optional)

**Response:** Same as POST /projects/:id/docs/generate. The backend finds or creates a project for that path, then runs doc generation. Use this when you only select a root folder and want docs generated in one step.

---

## Memory

| Method | Path | Description |
|--------|------|-------------|
| GET | `/memory` | List global memory (optional `?type=preference`) |
| POST | `/memory` | Set global memory (upsert by key) |
| GET | `/memory/by-project/:projectId` | List project memory |
| POST | `/memory/by-project/:projectId` | Set project memory |

### POST /memory and POST /memory/by-project/:projectId

**Body (JSON):**

- `key` (string), `value` (string), `type` (string, e.g. `preference`, `feedback`, `rule`)

---

## Improvement log

| Method | Path | Description |
|--------|------|-------------|
| POST | `/improvement-log` | Append an event |
| GET | `/improvement-log` | List events (optional `?projectId=`, `?limit=`) |
| POST | `/improvement-log/daily-run` | Run day-by-day self-improvement job |

### POST /improvement-log

**Body (JSON):**

- `projectId` (string, optional)
- `action` (string, required), e.g. `doc_generated`, `user_feedback`, `prompt_updated`
- `details` (object, optional)

---

## Health

No dedicated health endpoint; use `GET /projects` to verify backend is up.
