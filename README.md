# imeluDocx

**Project election + imeluDocx AI documentation + memory and self-improvement (PostgreSQL).**

- **Desktop app**: Choose a project; trigger “Generate / update docs.”
- **Omella AI**: Reads the selected project and creates or updates **world-class documentation** for every module and endpoint (via Ollama). If docs exist and source is unchanged, they are skipped or updated only when needed.
- **Memory**: Preferences and feedback stored in **PostgreSQL**; used to improve prompts over time.
- **Self-improvement**: Day-by-day improvement job (e.g. `POST /improvement-log/daily-run`) aggregates logs and can update global memory.

---

## Quick start

### 1. PostgreSQL

Create the database (if it doesn’t exist), then set `DATABASE_URL` in `.env`:

```bash
# Create database (pick one that matches your setup):
createdb imeludocx
# or, connecting as postgres:
psql -U postgres -c "CREATE DATABASE imeludocx;"
# or, with host/port:
psql -h localhost -p 5432 -U postgres -d postgres -c "CREATE DATABASE imeludocx;"
```

Then in `imeludocx/backend/.env`:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/imeludocx"
```

### 2. Ollama (for doc generation)

```bash
ollama serve
ollama pull llama3.2
```

### 3. Backend

```bash
cd imeludocx/backend
cp .env.example .env   # set DATABASE_URL and optional OLLAMA_*
npm install
npx prisma db push     # or prisma migrate dev
npm run start:dev
```

On first ER diagram PNG generation, the app will auto-install Chrome headless shell if needed (one-time, may take a minute).

Backend runs at **http://localhost:3847**.

### 4. Desktop app

```bash
cd imeludocx/desktop
npm install
npm start
```

In the app: **Add project** (name + absolute path to your codebase), **select** it, choose a category (**BE Endpoint DOC**, Release DOC, FE DOC, or **Technical Documentation**), then **Generate docs**. Docs are written under `<project-path>/docs/` and stored in the DB.

- **BE Endpoint DOC**: Only **controllers** (and gateways) are documented—no services, modules, or resolvers. Output is API-style: Overview, Table of Contents, API Endpoints (method, path, request/response examples), Usage Examples (curl), and Error Handling.
- **Release DOC**: One **Project Handover** doc per project in a formal 17-section format. Content is derived from `package.json`, README, `.env.example`, Prisma, Docker, and config files. Stored as a single artifact and improved day-by-day via memory and feedback.
- **Technical Documentation**: One **Enterprise Technical Documentation** doc per project (25-section format: Executive Summary, System Architecture, Database, API, Auth, Deployment, Runbook, etc.), plus a **Database ER Diagram** (Mermaid) generated from the project’s Prisma schema. Both are generated from the same codebase context (package.json, README, Prisma, config). The ER diagram is written to `docs/technical/database-er-diagram.md` and listed in the Technical Documentation tab.

---

## Docs

- [System design](docs/SYSTEM_DESIGN.md) – overview, data model, flows
- [Architecture](docs/ARCHITECTURE.md) – modules and endpoints
- [API reference](docs/API.md) – all HTTP endpoints
- [Database architecture](docs/database.md) – high-level domain diagram, full ER diagram, relationship summary, domain explanations
- [QA](docs/QA.md) – manual testing and checklist

---

## Environment (backend)

| Variable | Default | Description |
|----------|---------|-------------|
| DATABASE_URL | (required) | PostgreSQL connection string |
| PORT | 3847 | HTTP port |
| OLLAMA_BASE_URL | http://localhost:11434 | Ollama API |
| OLLAMA_MODEL | llama3.2 | Model name |
| OLLAMA_MAX_TOKENS | 2048 | Max tokens per request |
| OLLAMA_NUM_CTX | (optional) | Context window size (if your Ollama returns 500, try leaving unset or set 4096) |

**If Ollama returns 500** on `/api/generate`: large prompts can exceed context. The backend now truncates code to ~8k characters per file. You can also try a smaller/faster model (e.g. `ollama pull llama3.2:3b` and set `OLLAMA_MODEL=llama3.2:3b`), or increase context with `OLLAMA_NUM_CTX=8192` if your machine has enough RAM.

---

## Training the agent: memory and day-by-day improvement

The agent **uses memory** on every doc generation: global and per-project preferences are injected into the system prompt so the model follows your rules and style. The agent **improves itself day by day** when you add feedback and run the daily job.

### How memory is used

- **Global memory**: Applies to all projects (e.g. “Always include curl examples”, “Use British English”).
- **Project memory**: Applies only to one project (e.g. “This API uses UUIDs for all IDs”).
- Every time docs are generated, the prompt includes: *“Learned preferences (the agent improves day-by-day using this memory; follow these when generating docs):”* plus each stored key/value. The model is instructed to follow them.

### Train the agent with feedback

Send a preference so the agent uses it in **future** doc generation:

```bash
curl -X POST http://localhost:3847/improvement-log/feedback \
  -H "Content-Type: application/json" \
  -d '{"preference": "Always include request and response JSON examples for each endpoint."}'
```

Optional body fields:

- **`key`** – Memory key (default: `doc_preference`). Use different keys for different rules (e.g. `doc_style`, `doc_examples`).
- **`projectId`** – If set, the preference is stored for that project only; otherwise it is global.

Example (global rule):

```json
{ "preference": "For REST endpoints, always add a short curl example and document 400, 401, 403, 404, 500 in Error Handling." }
```

Example (project-specific):

```json
{ "preference": "This API uses UUID v4 for all IDs.", "projectId": "your-project-uuid" }
```

The preference is **saved to memory immediately** and also logged as `user_feedback`, so the daily improvement run can process it too.

### Daily self-improvement job

Call **POST /improvement-log/daily-run** (e.g. from a cron job) so the agent learns from the last 24 hours:

1. **Applies user feedback** – Any `user_feedback` or `feedback_applied` logs are written into global memory (so the agent follows them on the next run).
2. **Learns from doc runs** – If there were several doc generations with many errors (e.g. Ollama context limits), the job can add a one-time global hint such as: *“Prefer concise code snippets and shorter examples to avoid exceeding the model context limit.”*

Response shape: `{ applied, learned, summary }` (number of preferences applied, number of learned hints, and a short summary).

**Suggested cron** (run once per day):

```bash
0 2 * * * curl -s -X POST http://localhost:3847/improvement-log/daily-run
```

### Summary

- **Memory** = what the agent “knows”; it is used on every doc generation.
- **Feedback** = you train the agent by sending preferences to `POST /improvement-log/feedback`; they are stored in memory and used from the next run.
- **Daily run** = applies feedback into memory and can add learned hints from recent doc outcomes, so the agent improves day by day.
