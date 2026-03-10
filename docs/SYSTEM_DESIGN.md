# imeluDocx – System Design

## 1. Overview

**imeluDocx** is a project documentation orchestration system with three pillars:

1. **Project election (selection)** – Users choose which codebase to document via a desktop app.
2. **imeluDocx AI** – An AI layer that reads the selected project and creates or updates **world-class documentation** for every module and endpoint; if docs exist and are up-to-date, they are preserved or updated only when needed.
3. **Memory and self-improvement** – The system uses **PostgreSQL** as persistent memory and improves itself day by day (preferences, feedback, and improvement logs).

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     IMELUDOCX DESKTOP APP (Electron)                      │
│  • List / Add / Select projects (by path)                                 │
│  • Trigger "Generate / Update docs" for selected project                  │
│  • View doc status and open docs folder                                   │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTP (REST)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       IMELUDOCX BACKEND (NestJS)                          │
│  • Projects API (CRUD)                                                    │
│  • Docs API (list, get, trigger generation)                              │
│  • Memory API (store/retrieve feedback & preferences)                     │
│  • imeluDocx AI Service: scan → diff → Ollama → upsert docs + DB         │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
            ┌───────────┐   ┌─────────────┐   ┌──────────────┐
            │ PostgreSQL │   │  File system │   │ Ollama (LLM) │
            │ (memory,   │   │ (project     │   │ (doc         │
            │  projects, │   │  src +       │   │  generation) │
            │  docs meta)│   │  docs/)      │   │              │
            └───────────┘   └─────────────┘   └──────────────┘
```

---

## 3. Core Concepts

### 3.1 Project election

- **Project** = a codebase on disk (path). The user adds projects and selects one to “work on.”
- The desktop app sends the **selected project path** (or project id) to the backend when requesting doc generation.

### 3.2 imeluDocx AI documentation flow

- **Scan** – Backend scans the project’s source (e.g. `src/`) using configurable patterns (e.g. `*.controller.ts`, `*.service.ts`, `*.resolver.ts`, `app.module.ts`).
- **Diff** – For each candidate file, compute a content hash. If the doc is missing in DB or the hash changed, the file is marked “needs doc.”
- **Generate / update** – For each “needs doc” file, imeluDocx AI (Ollama) generates or updates Markdown docs. Prompts can be refined over time using **memory** (e.g. style preferences, project-specific rules).
- **Persist** – Docs are stored in PostgreSQL (metadata + content) and written to the project’s `docs/` directory (e.g. `docs/api/<module>/<file>.md`). Existing docs are updated only when source changed or explicitly requested.

### 3.3 Memory and self-improvement (PostgreSQL)

- **Memory** – Key/value or structured records: e.g. “prefer short summaries,” “this project uses NestJS + GraphQL,” “avoid documenting internal helpers.”
- **Improvement log** – Events such as: “doc generated for X,” “user feedback: doc was wrong,” “prompt template updated.”
- **Day-by-day improvement** – A daily (or on-demand) job can:
  - Aggregate feedback and preferences from **Memory** and **ImprovementLog**.
  - Adjust imeluDocx AI behavior (e.g. system prompt, path patterns, or which files to exclude).
  - Write back learned preferences into **Memory** and log actions in **ImprovementLog**.

---

## 4. Data Model (PostgreSQL)

### 4.1 Project

| Field       | Type     | Description                |
|------------|----------|----------------------------|
| id         | UUID     | Primary key                |
| name       | String   | Display name               |
| path       | String   | Absolute path to project   |
| configJson | JSON     | Optional doc-agent config  |
| createdAt  | DateTime |                            |
| updatedAt  | DateTime |                            |

### 4.2 DocPage (per-project doc metadata + content)

| Field      | Type     | Description                          |
|-----------|----------|--------------------------------------|
| id        | UUID     | Primary key                          |
| projectId | UUID     | FK → Project                         |
| docPath   | String   | e.g. `api/auth/auth.service`         |
| sourceFile| String   | e.g. `src/auth/auth.service.ts`     |
| contentHash| String  | Hash of source when doc was generated|
| content   | Text     | Markdown content                     |
| createdAt | DateTime |                                      |
| updatedAt | DateTime |                                      |

Unique: `(projectId, docPath)`.

### 4.3 Memory (global or per-project)

| Field      | Type     | Description                          |
|-----------|----------|--------------------------------------|
| id        | UUID     | Primary key                          |
| projectId | UUID?    | Null = global memory                 |
| key       | String   | e.g. `doc_style`, `framework`        |
| value     | Text/JSON| Stored value                         |
| type      | String   | e.g. `preference`, `feedback`, `rule`|
| createdAt | DateTime |                                      |
| updatedAt | DateTime |                                      |

### 4.4 ImprovementLog

| Field      | Type     | Description                          |
|-----------|----------|--------------------------------------|
| id        | UUID     | Primary key                          |
| projectId | UUID?    | Null = global                        |
| action    | String   | e.g. `doc_generated`, `prompt_updated`|
| details   | JSON     | Extra context                        |
| createdAt | DateTime |                                      |

---

## 5. API (Backend)

- **Projects**: `GET/POST /projects`, `GET/PATCH/DELETE /projects/:id`
- **Docs**: `GET /projects/:id/docs`, `GET /projects/:id/docs/:docPath`, `POST /projects/:id/docs/generate` (trigger imeluDocx AI)
- **Memory**: `GET/POST /memory`, `GET/POST /projects/:id/memory`
- **Improvement**: `POST /improvement-log` (internal or admin), `GET /improvement-log` (optional, for UI)

---

## 6. Desktop App (Electron)

- **Main process** – Window management, optional menu; calls backend API (e.g. `http://localhost:3xxx`).
- **Renderer** – UI to:
  - List projects, add (by path), select default/current project.
  - Button: “Generate / Update docs” for selected project.
  - Show last run status and link to open `docs/` folder.

---

## 7. Quality Assurance (QA)

- **Unit tests** – Services: scan logic, hash diff, memory read/write.
- **Integration tests** – API: create project, trigger generate (mock Ollama), assert DocPage and files.
- **E2E (optional)** – Desktop: add project, trigger generate, check backend response.

---

## 8. Documentation Standards (World-Class)

Generated docs will:

- Use clear **headings** (e.g. Purpose, Endpoints/Methods, Parameters, Examples).
- Include **code blocks** for signatures and examples.
- Be **concise** and **accurate**; no filler.
- For REST: method, path, request/response.
- For GraphQL: operations, arguments, return types.
- imeluDocx AI prompts will be versioned and improved using **Memory** and **ImprovementLog**.

---

## 9. Deployment and Run Order

1. PostgreSQL running; backend env `DATABASE_URL`, `OLLAMA_BASE_URL` (optional).
2. Ollama running locally (or remote) with chosen model (e.g. `llama3.2`).
3. Start **imeluDocx Backend** (`npm run start:dev`).
4. Start **imeluDocx Desktop** (`npm run start`); ensure it points to backend URL.
