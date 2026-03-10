# imeluDocx Backend — Enterprise Technical Documentation

**Document Version:** 1.0  
**Repository:** imeludocx  
**Backend Package:** imeludocx-backend v1.0.0  
**Last Updated:** 2025-03-10  
**Classification:** Internal Engineering

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Overview](#2-product-overview)
3. [System Architecture Overview](#3-system-architecture-overview)
4. [Backend Architecture](#4-backend-architecture)
5. [Repository Structure](#5-repository-structure)
6. [Technology Stack](#6-technology-stack)
7. [Database Architecture](#7-database-architecture)
8. [API Architecture](#8-api-architecture)
9. [Authentication and Authorization](#9-authentication-and-authorization)
10. [Request Processing Flow](#10-request-processing-flow)
11. [Environment Configuration](#11-environment-configuration)
12. [Local Development Setup](#12-local-development-setup)
13. [Docker and Containerization](#13-docker-and-containerization)
14. [Deployment Guide](#14-deployment-guide)
15. [Monitoring and Logging](#15-monitoring-and-logging)
16. [Backup and Disaster Recovery](#16-backup-and-disaster-recovery)
17. [Performance and Scalability](#17-performance-and-scalability)
18. [Security Architecture](#18-security-architecture)
19. [Testing Strategy](#19-testing-strategy)
20. [Known Limitations](#20-known-limitations)
21. [Recommended Future Improvements](#21-recommended-future-improvements)
22. [Maintenance Guide](#22-maintenance-guide)
23. [Operational Runbook](#23-operational-runbook)
24. [Developer Onboarding Guide](#24-developer-onboarding-guide)
25. [Appendix](#25-appendix)

---

## 1. Executive Summary

### 1.1 System Purpose

The **imeluDocx** platform is an AI-powered documentation orchestration system. Its backend (imeluDocx Backend) serves as the central service that:

- Manages **projects** (codebases selected for documentation).
- Orchestrates **AI-generated documentation** by scanning source code, diffing against stored content hashes, and invoking a local LLM (Ollama) to produce or update Markdown documentation.
- Maintains **persistent memory** (preferences, feedback, rules) in PostgreSQL to improve documentation quality over time.
- Supports **self-improvement** via a daily job that aggregates feedback and doc-generation outcomes to refine agent behaviour.

### 1.2 Business Goals

| Goal | Description |
|------|-------------|
| **Automated documentation** | Generate and maintain world-class API, frontend, and release handover documentation from source code with minimal manual effort. |
| **Consistency and quality** | Use configurable prompts and memory so documentation follows organisational style and project-specific rules. |
| **Continuous improvement** | Learn from user feedback and doc-generation results to improve prompts and behaviour day by day. |
| **Operational handover** | Produce a single, formal Project Handover Document per project (Release DOC) for client or team handover. |

### 1.3 Role of the Backend

The **imeluDocx Backend** is the core of the platform. It exposes a REST API used by the imeluDocx Desktop application (Electron) and can be used by other clients (CLI, CI, external tools). It owns:

- Project CRUD and doc metadata (PostgreSQL).
- Doc generation workflow: scan → hash → Ollama → upsert DocPage → write files.
- Memory and improvement-log storage and retrieval.
- Daily self-improvement job execution (on-demand or via cron).

---

## 2. Product Overview

### 2.1 Who Uses the System

| User Type | Interaction |
|-----------|--------------|
| **Developers / Technical writers** | Use the Desktop app to select projects and trigger "Generate / Update docs"; optionally provide feedback via API to train the agent. |
| **DevOps / Automation** | Call `POST /docs/generate-by-path` or `POST /projects/:id/docs/generate` from scripts or CI; schedule `POST /improvement-log/daily-run` via cron. |
| **New engineering teams** | Consume generated Release DOC (handover) and API docs for onboarding and maintenance. |

### 2.2 Problems It Solves

- **Manual doc drift:** Source code changes often leave documentation outdated; imeluDocx regenerates or updates docs when source hashes change.
- **Inconsistent style:** Memory and feedback allow organisation-wide and per-project preferences (e.g. "always include curl examples", "use British English").
- **Handover overhead:** The Release DOC provides a single, structured handover artifact (17-section format) derived from package.json, README, Prisma, Docker, and config files.

### 2.3 Main Platform Capabilities

- **Project election:** Register projects by name and absolute path; optional per-project `configJson` for scan/docs paths and patterns.
- **Doc categories:** **BE Endpoint DOC** (controllers/gateways only), **Release DOC** (one handover doc per project), **FE DOC** (frontend components/pages).
- **Scan and diff:** Configurable include/exclude patterns; content hashes; skip unchanged files unless `force=true`.
- **Ollama integration:** Category-specific system prompts; memory context injected into prompts; truncation to avoid context overflow (e.g. ~8k chars per file, ~24k for release handover).
- **Memory:** Global and per-project key/value store (types: preference, feedback, rule); used on every doc generation.
- **Improvement log:** Append-only events (e.g. `doc_generated`, `user_feedback`, `daily_improvement_run`); daily job applies feedback and can add learned hints (e.g. context-limit guidance).

---

## 3. System Architecture Overview

### 3.1 Architecture Layers

The system is structured in five logical layers:

| Layer | Components | Responsibility |
|-------|-------------|----------------|
| **Client Layer** | imeluDocx Desktop (Electron), CLI/scripts, CI | Project selection, trigger doc generation, display status, optional feedback. |
| **API Layer** | NestJS controllers (Projects, Docs, Memory, Improvement, Health) | REST endpoints; validation (class-validator); global exception filter and validation pipe. |
| **Application Layer** | NestJS services (ProjectsService, ImeluDocxService, MemoryService, ImprovementService, ImprovementJobService, OllamaService) | Business logic: scan, hash, diff, Ollama calls, DB upserts, file writes, memory/improvement logging. |
| **Data Layer** | Prisma ORM, PostgreSQL | Projects, DocPage, Memory, ImprovementLog; transactional persistence. |
| **Infrastructure Layer** | File system (project `src/`, `docs/`, `release/`), Ollama (LLM) | Source read; doc and handover file write; LLM inference. |

### 3.2 System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Desktop[imeluDocx Desktop]
        CLI[CLI / Scripts]
    end

    subgraph API["API Layer"]
        ProjectsAPI[Projects API]
        DocsAPI[Docs API]
        MemoryAPI[Memory API]
        ImprovementAPI[Improvement API]
        HealthAPI[Health API]
    end

    subgraph App["Application Layer"]
        ProjectsSvc[ProjectsService]
        ImeluDocxSvc[ImeluDocxService]
        MemorySvc[MemoryService]
        ImprovementSvc[ImprovementService]
        ImprovementJobSvc[ImprovementJobService]
        OllamaSvc[OllamaService]
    end

    subgraph Data["Data Layer"]
        Prisma[Prisma ORM]
        PostgreSQL[(PostgreSQL)]
    end

    subgraph Infra["Infrastructure Layer"]
        FS[File System]
        Ollama[Ollama LLM]
    end

    Desktop --> ProjectsAPI
    Desktop --> DocsAPI
    CLI --> DocsAPI
    CLI --> ImprovementAPI

    ProjectsAPI --> ProjectsSvc
    DocsAPI --> ImeluDocxSvc
    MemoryAPI --> MemorySvc
    ImprovementAPI --> ImprovementSvc
    ImprovementAPI --> ImprovementJobSvc

    ProjectsSvc --> Prisma
    ImeluDocxSvc --> Prisma
    ImeluDocxSvc --> OllamaSvc
    ImeluDocxSvc --> MemorySvc
    ImeluDocxSvc --> ImprovementSvc
    MemorySvc --> Prisma
    ImprovementSvc --> Prisma
    ImprovementJobSvc --> Prisma
    ImprovementJobSvc --> MemorySvc
    OllamaSvc --> Ollama

    Prisma --> PostgreSQL
    ImeluDocxSvc --> FS
```

---

## 4. Backend Architecture

### 4.1 NestJS Modular Architecture

The backend is a single NestJS application with a clear module boundary per domain. There is **no CQRS** (no `@nestjs/cqrs`); no GraphQL. All access is REST via HTTP controllers.

| Module | Path | Responsibility |
|--------|------|----------------|
| **AppModule** | `src/app.module.ts` | Root module; imports ConfigModule (global), PrismaModule, ProjectsModule, DocsModule, MemoryModule, ImprovementModule; registers HealthController. |
| **PrismaModule** | `src/prisma/` | Global module; provides PrismaService (PrismaClient); lifecycle connect/disconnect. |
| **ProjectsModule** | `src/projects/` | CRUD for Project; exports ProjectsService for DocsModule. |
| **DocsModule** | `src/docs/` | Doc listing, status, by-path, by-id; doc generation; uses ImeluDocxService, OllamaService; imports ProjectsModule, MemoryModule, ImprovementModule. |
| **MemoryModule** | `src/memory/` | Global and per-project memory; exports MemoryService for Docs and Improvement. |
| **ImprovementModule** | `src/improvement/` | Improvement log and feedback endpoints; daily-run job; imports MemoryModule. |

### 4.2 Service Layer Responsibilities

| Service | Responsibility |
|---------|----------------|
| **PrismaService** | Database connection; all Prisma model access. |
| **ProjectsService** | findAll, findOne, findOneOrFail, create, findByPath, findOrCreateByPath, update, remove. |
| **ImeluDocxService** | getDocsStatus (scan + hash vs DB); generateDocs (scan → Ollama → upsert DocPage + write files); release handover as single doc; p-limit concurrency (2) for Ollama. |
| **OllamaService** | getSystemPromptForCategory; generateDoc (HTTP to Ollama `/api/generate`); buildSystemPromptWithMemory; truncation and stream fallback on 500. |
| **MemoryService** | getGlobalMemory, getProjectMemory, setGlobalMemory, setProjectMemory, getContextForProject. |
| **ImprovementService** | log, list (improvement logs). |
| **ImprovementJobService** | runDailyImprovement (last 24h logs; apply feedback to memory; optional learned hint from doc_generated errors). |

Supporting logic (no HTTP): **scanner.service** (scanProject, walkDir, category detection), **endpoint-extractor** (extractEndpoints from controller source), **imeludocx.config** (DocCategory, mergeConfig, detectCategory).

### 4.3 Command and Query Handling

The system does **not** use CQRS. All operations are implemented as synchronous service methods invoked directly from controllers. "Commands" (e.g. create project, generate docs, set memory) and "queries" (list projects, get doc status) are handled in the same service layer.

### 4.4 Prisma ORM Layer

- **PrismaModule** is `@Global()`; **PrismaService** extends `PrismaClient` and is injected wherever database access is needed.
- All persistence goes through Prisma (Project, DocPage, Memory, ImprovementLog). No raw SQL in the codebase.
- Migrations: `prisma migrate dev`; schema in `backend/prisma/schema.prisma`.

---

## 5. Repository Structure

### 5.1 Directory Tree (Backend and Key Repo Areas)

```
imeludocx/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma          # Database schema
│   ├── src/
│   │   ├── main.ts                # Bootstrap: NestFactory, CORS, ValidationPipe, AllExceptionsFilter, PORT
│   │   ├── app.module.ts          # Root module
│   │   ├── common/
│   │   │   ├── health.controller.ts
│   │   │   └── http-exception.filter.ts
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts
│   │   │   └── prisma.service.ts
│   │   ├── projects/
│   │   │   ├── projects.module.ts
│   │   │   ├── projects.controller.ts
│   │   │   ├── projects.service.ts
│   │   │   └── dto/
│   │   │       ├── create-project.dto.ts
│   │   │       └── update-project.dto.ts
│   │   ├── docs/
│   │   │   ├── docs.module.ts
│   │   │   ├── docs.controller.ts
│   │   │   ├── docs-by-path.controller.ts
│   │   │   ├── imeludocx.service.ts
│   │   │   ├── ollama.service.ts
│   │   │   ├── scanner.service.ts
│   │   │   ├── endpoint-extractor.ts
│   │   │   └── imeludocx.config.ts
│   │   ├── memory/
│   │   │   ├── memory.module.ts
│   │   │   ├── memory.controller.ts
│   │   │   ├── memory.service.ts
│   │   │   └── dto/
│   │   │       └── create-memory.dto.ts
│   │   └── improvement/
│   │       ├── improvement.module.ts
│   │       ├── improvement.controller.ts
│   │       ├── improvement.service.ts
│   │       └── improvement-job.service.ts
│   ├── dist/                      # Compiled output (nest build)
│   ├── .env.example
│   ├── package.json
│   ├── nest-cli.json
│   └── tsconfig.json
├── desktop/                       # Electron app (project selection, trigger generate)
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── SYSTEM_DESIGN.md
│   ├── QA.md
│   └── ENTERPRISE_TECHNICAL_DOCUMENTATION.md  # This document
└── README.md
```

### 5.2 Folder Responsibilities

| Folder | Responsibility |
|--------|----------------|
| **backend/prisma** | Prisma schema and migrations; `prisma generate` produces client in `node_modules/.prisma/client`. |
| **backend/src/common** | Shared HTTP concerns: health check, global exception filter. |
| **backend/src/prisma** | Database module and PrismaService. |
| **backend/src/projects** | Project CRUD and DTOs. |
| **backend/src/docs** | Doc listing, status, generation; scan, Ollama, config, endpoint extraction. |
| **backend/src/memory** | Memory API and service; DTO for create/update memory. |
| **backend/src/improvement** | Improvement log and feedback API; daily improvement job. |
| **docs** | Project-level documentation (API, architecture, QA, this enterprise doc). |

---

## 6. Technology Stack

Dependencies are taken from `backend/package.json`. Versions below reflect the declared ranges.

### 6.1 Core Dependencies

| Package | Version (range) | Purpose |
|---------|------------------|---------|
| @nestjs/common | ^11.0.1 | NestJS core (decorators, pipes, filters, HTTP) |
| @nestjs/config | ^4.0.3 | Environment configuration (ConfigService) |
| @nestjs/core | ^11.0.1 | NestJS application kernel |
| @nestjs/platform-express | ^11.0.1 | Express adapter for HTTP |
| @prisma/client | ^6.0.0 | Prisma client for PostgreSQL |
| class-transformer | ^0.5.1 | DTO transformation (used with ValidationPipe) |
| class-validator | ^0.15.1 | DTO validation decorators |
| p-limit | ^3.1.0 | Concurrency limit for Ollama doc-generation calls |
| reflect-metadata | ^0.2.2 | Metadata for decorators |
| rxjs | ^7.8.1 | Reactive utilities (NestJS dependency) |

### 6.2 Dev Dependencies

| Package | Version (range) | Purpose |
|---------|------------------|---------|
| @nestjs/cli | ^11.0.0 | Nest CLI (build, watch) |
| @types/express | ^5.0.0 | Express type definitions |
| @types/node | ^22.0.0 | Node.js type definitions |
| prisma | ^6.0.0 | Prisma CLI (migrate, generate, studio) |
| typescript | ^5.7.0 | TypeScript compiler |

### 6.3 Runtime and External Services

| Component | Version / Note |
|-----------|----------------|
| Node.js | ES2021 target; recommend LTS (18+) |
| PostgreSQL | Required for Prisma datasource |
| Ollama | Local or remote; model e.g. llama3.2 (configurable) |

---

## 7. Database Architecture

### 7.1 Schema Overview

The datasource is PostgreSQL; the schema is defined in `backend/prisma/schema.prisma`. Four models are used: **Project**, **DocPage**, **Memory**, **ImprovementLog**.

### 7.2 Models and Relationships

**Project**

- `id` (UUID, PK), `name`, `path` (absolute project root), `configJson` (optional JSON), `createdAt`, `updatedAt`.
- Relations: `docPages`, `memories`, `improvementLogs`.

**DocPage**

- `id` (UUID, PK), `projectId` (FK → Project, onDelete: Cascade), `docPath`, `sourceFile`, `category` (default `"backend"`), `contentHash`, `content` (Text), `createdAt`, `updatedAt`.
- Unique: `(projectId, docPath)`.
- Indexes: `projectId`, `(projectId, category)`.

**Memory**

- `id` (UUID, PK), `projectId` (optional FK → Project, onDelete: Cascade), `key`, `value` (Text), `type` (e.g. preference, feedback, rule), `createdAt`, `updatedAt`.
- Indexes: `projectId`, `(projectId, key)`.

**ImprovementLog**

- `id` (UUID, PK), `projectId` (optional FK → Project, onDelete: SetNull), `action`, `details` (optional JSON), `createdAt`.
- Indexes: `projectId`, `createdAt`.

### 7.3 ER Diagram

```mermaid
erDiagram
    Project ||--o{ DocPage : "has"
    Project ||--o{ Memory : "has"
    Project ||--o{ ImprovementLog : "has"

    Project {
        uuid id PK
        string name
        string path
        json configJson
        datetime createdAt
        datetime updatedAt
    }

    DocPage {
        uuid id PK
        uuid projectId FK
        string docPath
        string sourceFile
        string category
        string contentHash
        text content
        datetime createdAt
        datetime updatedAt
    }

    Memory {
        uuid id PK
        uuid projectId FK "nullable"
        string key
        text value
        string type
        datetime createdAt
        datetime updatedAt
    }

    ImprovementLog {
        uuid id PK
        uuid projectId FK "nullable"
        string action
        json details
        datetime createdAt
    }
```

### 7.4 Constraints

- **Project.path**: Application enforces uniqueness (ProjectsService create/update); Prisma schema does not define a unique constraint on `path`.
- **DocPage**: Unique `(projectId, docPath)`; cascade delete when Project is deleted.
- **Memory**: `projectId` null = global memory; cascade delete when Project is deleted.
- **ImprovementLog**: `projectId` set to null on Project delete (SetNull).

---

## 8. API Architecture

### 8.1 Controllers and Route Prefixes

| Controller | Route Prefix | File |
|------------|--------------|------|
| HealthController | `/health` | `src/common/health.controller.ts` |
| ProjectsController | `/projects` | `src/projects/projects.controller.ts` |
| DocsController | `/projects` (nested under project `:id`) | `src/docs/docs.controller.ts` |
| DocsByPathController | `/docs` | `src/docs/docs-by-path.controller.ts` |
| MemoryController | `/memory` | `src/memory/memory.controller.ts` |
| ImprovementController | `/improvement-log` | `src/improvement/improvement.controller.ts` |

### 8.2 API Endpoints Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check; returns `{ status, timestamp, service }`. |
| GET | `/projects` | List all projects (ordered by updatedAt desc). |
| POST | `/projects` | Create project (body: name, path, optional configJson). |
| GET | `/projects/:id` | Get one project by ID. |
| PATCH | `/projects/:id` | Update project (partial: name, path, configJson). |
| DELETE | `/projects/:id` | Delete project (cascades DocPage, Memory; ImprovementLog.projectId set null). |
| GET | `/projects/:id/docs` | List doc pages (optional `?category=`). |
| GET | `/projects/:id/docs/status` | Doc status: total, documented, missing, outdated, upToDate, byCategory (optional `?category=`). |
| GET | `/projects/:id/docs/by-path` | Get doc by query `?path=<docPath>`. |
| GET | `/projects/:id/docs/:docId` | Get doc by UUID. |
| POST | `/projects/:id/docs/generate` | Trigger doc generation (optional `?force=true`, `?category=`). |
| POST | `/docs/generate-by-path` | Generate docs by body `path` (and optional name, force, category); find or create project by path. |
| GET | `/memory` | List global memory (optional `?type=`). |
| POST | `/memory` | Set global memory (body: key, value, type). |
| GET | `/memory/by-project/:projectId` | List project memory (optional `?type=`). |
| POST | `/memory/by-project/:projectId` | Set project memory (body: key, value, type). |
| POST | `/improvement-log` | Append log (body: projectId?, action, details?). |
| GET | `/improvement-log` | List logs (optional `?projectId=`, `?limit=`). |
| POST | `/improvement-log/feedback` | Store preference in memory and log (body: preference, key?, projectId?). |
| POST | `/improvement-log/daily-run` | Run daily improvement job (apply feedback, optional learned hint). |

### 8.3 Request/Response Conventions

- **Validation:** All DTOs use class-validator; global ValidationPipe with `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`.
- **Errors:** AllExceptionsFilter returns JSON `{ message, statusCode }`; 500 errors log stack.
- **CORS:** Enabled for all origins (`app.enableCors()`).

---

## 9. Authentication and Authorization

### 9.1 Current State

The backend **does not implement authentication or authorization**. There are no JWT guards, no session middleware, and no role-based access control. All endpoints are publicly accessible once the server is reachable.

### 9.2 Implications

- Suitable for **local or trusted network** use (e.g. desktop app talking to localhost).
- **Not** suitable for exposure on the public internet without adding an auth layer (e.g. API key, JWT, or reverse proxy with auth).

### 9.3 Recommended Approach (Future)

For enterprise deployment:

1. **API key or JWT:** Add a guard that validates API key header or Bearer JWT; inject user/tenant if needed.
2. **NestJS guards:** Use `@UseGuards(AuthGuard)` on controllers or routes that must be protected.
3. **Role-based access:** If roles are introduced (e.g. admin, operator), use a roles guard and restrict destructive or sensitive endpoints (e.g. DELETE project, daily-run, memory overwrite).

### 9.4 Authentication Flow (Target State)

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Guard
    participant Service

    Client->>API: Request + Authorization header
    API->>Guard: Validate token / API key
    alt Valid
        Guard->>API: Attach user/context
        API->>Service: Business logic
        Service->>API: Result
        API->>Client: 200 + body
    else Invalid / Missing
        Guard->>API: Unauthorized
        API->>Client: 401
    end
```

---

## 10. Request Processing Flow

### 10.1 Lifecycle

1. **HTTP request** hits Express (NestJS platform-express).
2. **ValidationPipe** (global): Transforms and validates body/query/param per DTO; throws BadRequestException on failure.
3. **Route handler** in controller: Invokes service method(s).
4. **Service** may use PrismaService, OllamaService, file system; throws domain or HTTP exceptions as needed.
5. **AllExceptionsFilter** (global): Catches any unhandled exception; maps to HTTP status and JSON `{ message, statusCode }`; logs 500s.
6. **Response** sent to client.

### 10.2 API Request Lifecycle Diagram

```mermaid
sequenceDiagram
    participant Client
    participant Express
    participant ValidationPipe
    participant Controller
    participant Service
    participant Prisma
    participant Ollama

    Client->>Express: HTTP Request
    Express->>ValidationPipe: Body/Query/Params
    alt Validation fails
        ValidationPipe->>Client: 400 + validation errors
    else Valid
        ValidationPipe->>Controller: DTO
        Controller->>Service: Method call
        Service->>Prisma: DB read/write
        Prisma-->>Service: Result
        opt Doc generation
            Service->>Ollama: Generate doc
            Ollama-->>Service: Markdown
        end
        Service-->>Controller: Result
        Controller-->>Express: Response body
        Express->>Client: 200 + JSON
    end

    Note over Express,Client: Any unhandled exception → AllExceptionsFilter → JSON error + status
```

### 10.3 Doc Generation Flow (Core Workflow)

```mermaid
flowchart LR
    A[POST /projects/:id/docs/generate] --> B[Load Project]
    B --> C[Scan source files]
    C --> D[Hash vs DocPage]
    D --> E{Need doc?}
    E -->|No| F[Skip / write existing file]
    E -->|Yes| G[Load memory context]
    G --> H[Build system prompt]
    H --> I[Call Ollama]
    I --> J[Upsert DocPage + write .md]
    J --> K[Log improvement]
    F --> L[Return created/updated/skipped/errors]
    K --> L
```

---

## 11. Environment Configuration

Variables are loaded via `@nestjs/config` from `process.env` (e.g. `.env` in backend root). No built-in schema validation; missing required vars cause runtime failures (e.g. Prisma connect).

### 11.1 Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| DATABASE_URL | Yes | — | PostgreSQL connection string (e.g. `postgresql://user:password@localhost:5432/imeludocx`). |
| PORT | No | 3847 | HTTP server port. |
| OLLAMA_BASE_URL | No | http://localhost:11434 | Ollama API base URL. |
| OLLAMA_MODEL | No | llama3.2 | Model name (must be pulled: `ollama pull llama3.2`). |
| OLLAMA_MAX_TOKENS | No | 2048 | Max tokens per generate request. |
| OLLAMA_NUM_CTX | No | (unset) | Context window size; set if Ollama returns 500 (e.g. 4096 or 8192). |

### 11.2 Example .env

See `backend/.env.example`:

```bash
DATABASE_URL="postgresql://user:password@localhost:5432/imeludocx"
PORT=3847
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="llama3.2"
OLLAMA_MAX_TOKENS=2048
# OLLAMA_NUM_CTX=4096
```

---

## 12. Local Development Setup

### 12.1 Prerequisites

- Node.js (LTS 18+ recommended)
- npm (or yarn/pnpm)
- PostgreSQL (running, database created)
- Ollama (optional for doc generation; run `ollama serve` and `ollama pull llama3.2`)

### 12.2 Steps

1. **Clone repository** (if applicable) and open `backend/`.
2. **Create database:**
   - `createdb imeludocx` or `psql -U postgres -c "CREATE DATABASE imeludocx;"`
3. **Configure env:**
   - `cp .env.example .env`
   - Set `DATABASE_URL` to your PostgreSQL connection string.
4. **Install and generate:**
   - `npm install`
   - `npx prisma generate`
5. **Apply schema:**
   - `npx prisma db push` or `npx prisma migrate dev`
6. **Start backend:**
   - `npm run start:dev` (watch mode)
   - Server: `http://localhost:3847` (or PORT from .env)
7. **Verify:** `curl http://localhost:3847/health`

### 12.3 Useful Commands

| Command | Purpose |
|---------|---------|
| `npm run build` | `prisma generate` + `nest build` |
| `npm run start:dev` | Nest in watch mode |
| `npm run start:prod` | `node dist/main` |
| `npx prisma db push` | Sync schema to DB without migration files |
| `npx prisma migrate dev` | Create and apply migration |
| `npx prisma studio` | Open Prisma Studio for DB inspection |

---

## 13. Docker and Containerization

### 13.1 Current State

The repository **does not include Dockerfile or docker-compose** files. The following is a recommended containerization approach.

### 13.2 Recommended Dockerfile (Multi-stage)

```dockerfile
# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/prisma ./prisma
ENV NODE_ENV=production
EXPOSE 3847
CMD ["node", "dist/main.js"]
```

### 13.3 Recommended docker-compose

- **backend:** Build from Dockerfile above; env_file: `.env` or environment section; depends_on: postgres; ports: 3847:3847.
- **postgres:** image postgres:16-alpine; environment POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB; volume for data.
- **ollama:** Optional service if running Ollama in Docker; backend OLLAMA_BASE_URL would point to service name.

Ollama is typically run on the host or a separate GPU-capable host; the backend only needs network access to OLLAMA_BASE_URL.

### 13.4 Container Orchestration

For production, the backend can be run as a single service (e.g. Docker Compose or Kubernetes Deployment). No built-in clustering; scale by running multiple instances behind a load balancer if needed (stateless except for DB and file writes; project paths must be accessible from each instance or replaced by shared storage).

---

## 14. Deployment Guide

### 14.1 Production Deployment Process

1. **Build:** `npm ci && npx prisma generate && npm run build`.
2. **Environment:** Set DATABASE_URL, PORT, OLLAMA_* in production env (no .env in image if using secrets).
3. **Migrations:** Run `npx prisma migrate deploy` (or ensure schema applied) before or during startup.
4. **Start:** `node dist/main.js` or `npm run start:prod`.
5. **Process manager:** Use PM2 or systemd for restarts and logging (see Operational Runbook).

### 14.2 Deployment Architecture Diagram

```mermaid
flowchart TB
    subgraph External
        Users[Users / Desktop App]
    end

    subgraph "Production Environment"
        LB[Load Balancer / Reverse Proxy]
        BE1[imeluDocx Backend 1]
        BE2[imeluDocx Backend 2]
        PostgreSQL[(PostgreSQL)]
        Ollama[Ollama LLM]
    end

    Users --> LB
    LB --> BE1
    LB --> BE2
    BE1 --> PostgreSQL
    BE2 --> PostgreSQL
    BE1 --> Ollama
    BE2 --> Ollama
```

### 14.3 Notes

- Backend is stateless; shared state is PostgreSQL and (if used) shared file storage for project paths.
- Ollama can be a single instance or dedicated host; ensure network connectivity and sufficient resources for the chosen model.

---

## 15. Monitoring and Logging

### 15.1 Logging Strategy

- **NestJS Logger** is used in services (e.g. ImeluDocxService, OllamaService, ImprovementJobService) for warnings and errors.
- **AllExceptionsFilter** logs full stack for 500 responses.
- **Bootstrap** logs once at startup (e.g. "imeluDocx backend running at http://localhost:PORT").
- No structured JSON logging or request-id propagation in the current codebase.

### 15.2 Recommended Monitoring

| Area | Recommendation |
|------|-----------------|
| **Health** | Expose GET /health; use in load balancer or orchestrator health checks. |
| **Metrics** | Add Prometheus/metrics endpoint (e.g. request count, latency, Ollama call duration) if needed. |
| **Errors** | Send 500 and unhandled errors to Sentry or similar. |
| **Process** | PM2 or systemd for restarts and log rotation. |
| **Database** | Monitor PostgreSQL connections and slow queries. |
| **Ollama** | Monitor availability and latency; alert on repeated 500s. |

---

## 16. Backup and Disaster Recovery

### 16.1 Database Backup

- **PostgreSQL:** Use pg_dump (or managed backup) for full or incremental backups. Recommended: daily automated backups, retention 30–90 days.
- **Critical data:** Projects (paths, configJson), DocPage (content and metadata), Memory, ImprovementLog.

### 16.2 Restoration

- Restore PostgreSQL from backup to a new or existing instance.
- Point DATABASE_URL to restored DB; run migrations if needed.
- Regenerated docs can be recreated by re-running doc generation for each project; file system docs under project paths can be restored from backup if those paths are backed up.

### 16.3 File System

- Project `docs/` and `release/` directories are written by the backend; back them up if doc files are considered source of truth alongside DB. Otherwise they can be regenerated from source and DB metadata.

---

## 17. Performance and Scalability

### 17.1 Potential Bottlenecks

| Bottleneck | Mitigation |
|------------|------------|
| **Ollama** | Single LLM process; rate limit (p-limit 2) already in place; use faster/smaller model or more powerful host. |
| **Large projects** | Many files → many Ollama calls; consider category filter or batching; truncation already limits input size. |
| **PostgreSQL** | Connection pool (Prisma default); ensure indexes (projectId, docPath, etc.) are used. |
| **Disk I/O** | Writing many .md files; acceptable for typical project sizes. |

### 17.2 Optimization Recommendations

- **Ollama:** Tune OLLAMA_NUM_CTX and model size; consider dedicated GPU host.
- **Concurrency:** OLLAMA_CONCURRENCY (2) in ImeluDocxService can be increased cautiously if Ollama can handle it.
- **Caching:** Doc status and list endpoints are read-heavy; add short TTL cache if needed.
- **Horizontal scaling:** Run multiple backend instances behind a load balancer; ensure project paths are on shared storage or each instance has access to the same paths if doc generation is triggered from any instance.

---

## 18. Security Architecture

### 18.1 Current Practices

- **Validation:** All incoming body/query/params validated via class-validator; whitelist and forbidNonWhitelisted reduce injection of unknown fields.
- **CORS:** Enabled (all origins); tighten for production if needed.
- **No secrets in code:** DATABASE_URL and OLLAMA_* come from environment.
- **Errors:** Stack traces only in server logs; client receives generic message for 500.

### 18.2 Gaps and Recommendations

- **Authentication:** Add API key or JWT for production (see §9).
- **Authorization:** Restrict destructive endpoints (delete project, daily-run) to authorised callers.
- **Input sanitisation:** Paths and docPath are used in file system and DB; ensure no path traversal (normalize and validate paths).
- **HTTPS:** Use TLS in front of the backend (reverse proxy or Node TLS).
- **Secrets:** Use a secrets manager or inject env from orchestrator; avoid committing .env.

---

## 19. Testing Strategy

### 19.1 Current State

- **No automated tests** are present in the repository (no Jest/Supertest or test scripts in package.json).
- QA.md describes **manual testing** (curl for projects, docs, memory, improvement-log, daily-run) and a checklist before release.

### 19.2 Recommended Testing

| Type | Scope |
|------|--------|
| **Unit** | ProjectsService (create, findOne, update, remove); MemoryService (get/set global and project, getContextForProject); ImprovementService (log, list); ImprovementJobService (runDailyImprovement with mocked Prisma/Memory). |
| **Integration** | API tests with in-memory or test DB: create project, POST docs/generate (mock Ollama), assert DocPage and file writes; memory and improvement-log endpoints. |
| **E2E** | Optional: Desktop add project → trigger generate → verify response and docs on disk. |

---

## 20. Known Limitations

- **No authentication/authorization:** All endpoints are open.
- **No CQRS or GraphQL:** REST only; no event sourcing or GraphQL layer.
- **Single-region/file access:** Project paths are local to the host; multi-instance deployment requires shared storage or per-instance path mapping.
- **Ollama dependency:** Doc generation fails if Ollama is down or model missing; no fallback.
- **Context limits:** Large files truncated (~8k chars); release handover ~24k; very large codebases may need chunking or different strategy.
- **No automated tests:** Quality relies on manual QA and code review.
- **No rate limiting:** API can be hammered; consider adding rate limiter for production.

---

## 21. Recommended Future Improvements

- **Auth:** JWT or API key guard; optional RBAC for admin-only endpoints.
- **Rate limiting:** Throttle by IP or API key.
- **Structured logging:** JSON logs with request id; integrate with log aggregation.
- **Metrics:** Prometheus endpoint (request count, latency, Ollama duration).
- **Unit and integration tests:** Jest + Supertest; CI pipeline.
- **Docker:** Add Dockerfile and docker-compose to repo.
- **Chunking:** For very large files or release context, split and merge doc generation.
- **Caching:** Short TTL cache for GET docs/status and list endpoints.

---

## 22. Maintenance Guide

- **Dependencies:** Run `npm audit` and update dependencies periodically; test after major Nest/Prisma upgrades.
- **Prisma:** When schema changes, create migration (`prisma migrate dev`), review SQL, apply in production with `prisma migrate deploy`.
- **Ollama:** Keep model updated; re-pull if model format changes.
- **Database:** Vacuum and analyze PostgreSQL periodically; monitor growth of DocPage and ImprovementLog (archive or prune old logs if needed).
- **Documentation:** Keep API.md and this document in sync with code and env vars.

---

## 23. Operational Runbook

### 23.1 Restarting the Backend

- **Development:** Stop (Ctrl+C) and run `npm run start:dev` again.
- **Production (PM2):** `pm2 restart imeludocx-backend` (or app name).
- **Production (systemd):** `systemctl restart imeludocx-backend`.

### 23.2 Database Migration

```bash
cd backend
npx prisma migrate deploy   # Apply pending migrations
# Or for new migration (dev):
npx prisma migrate dev --name descriptive_name
```

### 23.3 Log Inspection

- **NestJS/Console:** stdout/stderr; redirect to file or use PM2/systemd logging.
- **Errors:** Search for "Error", "Exception", "Ollama" in logs; 500 responses are logged with stack by AllExceptionsFilter.

### 23.4 Troubleshooting

| Symptom | Check |
|---------|--------|
| Backend won’t start | DATABASE_URL set and PostgreSQL reachable; port not in use. |
| Doc generation fails | Ollama running (`ollama serve`); model pulled (`ollama pull llama3.2`); OLLAMA_BASE_URL correct. |
| Ollama 500 | Reduce prompt/code size; try smaller model or increase OLLAMA_NUM_CTX. |
| "Project not found" | Valid project ID; project exists in DB. |
| "Source directory not found" | Project path exists on server and is readable. |

---

## 24. Developer Onboarding Guide

1. **Read** README.md, docs/SYSTEM_DESIGN.md, docs/ARCHITECTURE.md, docs/API.md.
2. **Set up** local environment (PostgreSQL, .env, Ollama optional); run backend and verify GET /health and GET /projects.
3. **Explore** with curl or Postman: create project, list docs, trigger generate (with a real project path that has `src/`), add memory, run daily-run.
4. **Code:** Follow existing patterns (module → controller → service → Prisma); use DTOs and class-validator for new endpoints.
5. **Schema changes:** Edit prisma/schema.prisma, run `prisma migrate dev`, update services as needed.
6. **Run** manual QA checklist (docs/QA.md) before submitting changes.

---

## 25. Appendix

### 25.1 Glossary

| Term | Definition |
|------|------------|
| **DocPage** | A single documentation artifact (Markdown) tied to a project and docPath; stores content hash and category. |
| **Doc category** | One of: release (handover), backend (BE Endpoint DOC), frontend (FE DOC). |
| **Memory** | Key/value store (global or per-project) for preferences, feedback, rules; injected into Ollama system prompt. |
| **Improvement log** | Append-only event log (e.g. doc_generated, user_feedback, daily_improvement_run). |
| **Daily run** | Job that applies recent feedback to memory and optionally adds learned hints from doc_generated errors. |
| **Ollama** | Local (or remote) LLM server used to generate documentation from code and prompts. |
| **docPath** | Logical path for a doc (e.g. `api/auth/auth.service`); unique per project with DocPage. |
| **contentHash** | Hash of source content used to decide if doc needs regeneration. |

### 25.2 Reference Commands

```bash
# Backend
cd backend && npm install && npx prisma generate && npm run start:dev

# Health
curl http://localhost:3847/health

# Create project
curl -X POST http://localhost:3847/projects -H "Content-Type: application/json" \
  -d '{"name":"My Project","path":"/absolute/path/to/repo"}'

# Generate docs
curl -X POST "http://localhost:3847/projects/<id>/docs/generate"

# Feedback (train agent)
curl -X POST http://localhost:3847/improvement-log/feedback \
  -H "Content-Type: application/json" \
  -d '{"preference":"Always include curl examples."}'

# Daily improvement
curl -X POST http://localhost:3847/improvement-log/daily-run

# Prisma
npx prisma studio
npx prisma migrate dev
npx prisma db push
```

### 25.3 Troubleshooting Checklist

- [ ] DATABASE_URL correct and PostgreSQL running
- [ ] PORT free and .env loaded
- [ ] For doc generation: project path exists and contains expected structure (e.g. src/)
- [ ] Ollama: `ollama serve` and `ollama pull <OLLAMA_MODEL>`
- [ ] OLLAMA_BASE_URL and OLLAMA_MODEL match environment
- [ ] If Ollama 500: try OLLAMA_NUM_CTX or smaller model
- [ ] Check backend logs for stack traces on 500 errors
- [ ] Prisma: run `prisma generate` after schema or dependency change

---

*End of Enterprise Technical Documentation.*
