# Database ER Diagram

Generated from Prisma schema: `backend/prisma/schema.prisma`.

This document is produced automatically by the Technical Documentation generator. Projects that use a **modular Prisma schema** (e.g. `prisma/schema/users.prisma`, `prisma/schema/programs.prisma`, etc.) are combined into one logical schema and the same structure below is generated.

---

## 1. Mermaid ER Diagram

```mermaid
erDiagram
    Project ||--o{ DocPage : "project"
    Project ||--o{ Memory : "project"
    Project ||--o{ ImprovementLog : "project"
    Project {
        string id PK
        string name
        string path
        json configJson
        datetime createdAt
        datetime updatedAt
    }
    DocPage {
        string id PK
        string projectId
        string docPath
        string sourceFile
        string category
        string contentHash
        string content
        datetime createdAt
        datetime updatedAt
    }
    Memory {
        string id PK
        string projectId
        string key
        string value
        string type
        datetime createdAt
        datetime updatedAt
    }
    ImprovementLog {
        string id PK
        string projectId
        string action
        json details
        datetime createdAt
    }
```

---

## 2. Table Relationship Summary

| From (Parent) | To (Child)     | Relationship | Description                                      |
|---------------|----------------|--------------|--------------------------------------------------|
| Project       | DocPage        | One-to-Many  | Project has many DocPage (project)               |
| Project       | Memory         | One-to-Many  | Project has many Memory (project)                |
| Project       | ImprovementLog | One-to-Many  | Project has many ImprovementLog (project)        |

---

## 3. Entities by Domain

| Domain              | Description                      | Entities        |
|---------------------|----------------------------------|-----------------|
| Projects            | Projects and configuration       | Project         |
| Documentation       | Generated documentation pages    | DocPage         |
| Memory & Preferences| Agent memory and preferences     | Memory          |
| Improvement         | Improvement and feedback logs    | ImprovementLog  |

---

## 4. Key Database Entities (Summary)

- **Projects**: Projects and configuration. Entities: Project.
- **Documentation**: Generated documentation pages. Entities: DocPage.
- **Memory & Preferences**: Agent memory and preferences. Entities: Memory.
- **Improvement**: Improvement and feedback logs. Entities: ImprovementLog.

**Core entities (imeluDocx):**

- **Project** — A codebase registered for documentation (name, path, optional config). One project has many doc pages, memories, and improvement logs.
- **DocPage** — One generated documentation artifact (e.g. API doc, handover doc, ER diagram) tied to a project and a logical path; stores content hash and Markdown content.
- **Memory** — Key/value store (global or per-project) for agent preferences, feedback, and rules; used to improve doc generation over time.
- **ImprovementLog** — Append-only log of events (doc_generated, user_feedback, daily_improvement_run) for analytics and daily self-improvement jobs.

---

## Legend

| Symbol   | Meaning      |
|----------|--------------|
| PK       | Primary key  |
| UK       | Unique       |
| `||--o{` | One-to-many  |
