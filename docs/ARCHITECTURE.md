# imeluDocx – Architecture

## Module and Endpoint Overview

This document describes the backend modules and their endpoints for the imeluDocx system.

---

## Backend Modules

### 1. AppModule (Root)

- **Responsibility**: Bootstrap NestJS, import ConfigModule, PrismaModule, ProjectsModule, DocsModule, MemoryModule, ImprovementModule.
- **Files**: `app.module.ts`, `main.ts`.

---

### 2. PrismaModule

- **Responsibility**: Database connection and PrismaService.
- **Exports**: PrismaService (used by all data-access layers).
- **No HTTP endpoints**.

---

### 3. ProjectsModule

- **Responsibility**: CRUD for projects (name, path, optional config).
- **Controller**: `ProjectsController`
  - `GET /projects` – List all projects.
  - `POST /projects` – Create project (body: `{ name, path }`).
  - `GET /projects/:id` – Get one project.
  - `PATCH /projects/:id` – Update project.
  - `DELETE /projects/:id` – Delete project (and cascade docs/memory/logs if desired).

---

### 4. DocsModule

- **Responsibility**: List and get docs for a project; trigger imeluDocx AI doc generation.
- **Controller**: `DocsController`
  - `GET /projects/:id/docs` – List doc pages for project.
  - `GET /projects/:id/docs/:docPath` – Get single doc (content + meta); `docPath` is path-like (e.g. `api/auth/auth.service`).
  - `POST /projects/:id/docs/generate` – Trigger full scan + generate/update docs for this project (calls ImeluDocxService).

- **ImeluDocxService** (core AI logic):
  - Reads project path and optional `doc-agent.config.json` (or defaults).
  - Scans source files, hashes, compares with stored DocPage records.
  - For new/changed files: calls Ollama with code + system prompt (prompt can be enriched from Memory).
  - Upserts DocPage in PostgreSQL and writes Markdown to project `docs/` directory.

---

### 5. MemoryModule

- **Responsibility**: Store and retrieve key/value memory (global or per-project) for self-improvement.
- **Controller**: `MemoryController`
  - `GET /memory` – List global memory (optional query: `?type=preference`).
  - `POST /memory` – Create or update global memory (body: `{ key, value, type }`).
  - `GET /projects/:id/memory` – List memory for project.
  - `POST /projects/:id/memory` – Create or update project memory.

---

### 6. ImprovementModule

- **Responsibility**: Append-only log of improvement events (doc runs, prompt updates, feedback).
- **Controller**: `ImprovementController`
  - `POST /improvement-log` – Append event (body: `{ projectId?, action, details }`).
  - `GET /improvement-log` – List recent events (optional `projectId`, `limit`).

---

## Data Flow: Generate Docs

1. User selects project in desktop app and clicks “Generate / Update docs.”
2. Desktop sends `POST /projects/:id/docs/generate` to backend.
3. Backend loads Project by id, reads path and config.
4. ImeluDocxService scans project path (e.g. `src/`), builds list of candidates (e.g. `*.controller.ts`, `*.service.ts`).
5. For each candidate: compute content hash; if no DocPage or hash differs, add to “needs doc” list.
6. Optionally load Memory (global + project) to enrich Ollama system prompt.
7. For each “needs doc”: call Ollama with code + prompt; parse Markdown response.
8. Upsert DocPage (projectId, docPath, sourceFile, contentHash, content); write file to `docs/<docPath>.md`.
9. Append ImprovementLog entry (e.g. `doc_generated`, count).
10. Return summary (e.g. created/updated count) to desktop.

---

## Technology Stack

- **Backend**: NestJS, Prisma, PostgreSQL, TypeScript.
- **AI**: Ollama (local or remote) for doc generation.
- **Desktop**: Electron, renderer (React or vanilla) for project selection and actions.
