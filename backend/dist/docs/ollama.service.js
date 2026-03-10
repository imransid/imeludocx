"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var OllamaService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OllamaService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const endpoint_extractor_1 = require("./endpoint-extractor");
const BACKEND_SYSTEM_PROMPT = `You are a world-class API documentation writer. Generate production-ready Markdown documentation for a REST/HTTP controller. Output ONLY valid Markdown—no preamble, no "here is the documentation", no meta-commentary.

Required structure (follow this order):

1) **Title** (one line)
   # <Controller/Feature Name> (e.g. "Program Role Permissions Management System" or "Auth Controller")

2) **Overview** (2–4 sentences)
   - What this API does, who uses it, and the main capabilities.

3) **Table of Contents**
   - Numbered list with anchor links: 1. [Overview](#overview), 2. [API Endpoints](#api-endpoints), 3. [Usage Examples](#usage-examples), 4. [Error Handling](#error-handling). Use --- before the next section.

4) **API Endpoints**
   - **Base URL**: \`/path-from-@Controller\` (e.g. \`/program-role-management\`).
   - Note if endpoints require **JWT** or other auth (e.g. "All endpoints require JWT via JwtAuthGuard").
   - For EACH endpoint (use "Detected REST endpoints" above the code as the authoritative list if provided):
     - #### <Action> <Resource> (e.g. "Create Role", "Get User by ID")
     - \`\`\`http
       METHOD /full/path
       Content-Type: application/json
       \`\`\`
     - **Request body** (if any): JSON example with realistic field names and types.
     - **Response**: Status code and JSON response example (key fields only is fine).
     - One line description if needed (e.g. "Requires ADMIN role").
   - Group by resource (Roles, Resources, Permissions, Staff, etc.) using ### subheadings when there are many endpoints.

5) **Usage Examples**
   - Provide 2–4 **curl** examples for the most important endpoints (with \`Authorization: Bearer {token}\` and \`Content-Type: application/json\` where relevant). Use \`\`\`bash ... \`\`\`.

6) **Error Handling**
   - List common HTTP status codes (400, 401, 403, 404, 409, 500) and when they occur.
   - Include a short example error JSON (e.g. \`{ "statusCode": 404, "message": "...", "error": "Not Found" }\`).

7) **Best practices** (optional, 2–4 bullets)
   - Auth, validation, or usage notes.

Use the "Detected REST endpoints" block as the source of truth for method and path. Infer request/response shape and auth from the controller code (DTOs, guards, decorators). Be concise but complete. Never output "TODO" or placeholder sections.`;
const RELEASE_SYSTEM_PROMPT = `You are an expert technical writer producing a formal "PROJECT HANDOVER DOCUMENT" for a new team or client. Your output must follow the EXACT structure below. Derive all content from the provided codebase context (package.json, README, .env.example, Prisma, Docker, config files). Where the codebase does not provide information, use a single placeholder like [To be filled by team] or infer a sensible default (e.g. project name from package.json "name" field).

Output rules:
- Output ONLY valid Markdown. No preamble, no "Here is the document", no meta-commentary.
- Use the exact section numbers and titles below. Use ## for main sections (1.–17.), ### for sub-sections. Use tables for tech stack, endpoints, and env vars when appropriate.
- Write in a formal, professional tone. The document is the single handover artifact and improves day-by-day from feedback—make it complete and human-quality.

REQUIRED STRUCTURE: First output the document header, then exactly 17 numbered sections.

**Document header (unnumbered):**
PROJECT HANDOVER DOCUMENT
Project: [name from package.json]
Client / Organization: [Client Name or "To be filled"]
Prepared By: [Company / Developer Name or "To be filled"]
Version: 1.0
Handover Date: [YYYY-MM-DD or "To be set"]

**Sections 1–17 (use ## for each section title):**

1. **Executive Summary** — One paragraph: this document provides a comprehensive overview of the [Project Name] system, including architecture, infrastructure, deployment, and operational guidelines. Objective: smooth transition of ownership. Key deliverables: source code repositories, deployment and infrastructure configuration, API documentation, environment setup instructions, system architecture and design overview, maintenance and operational guidelines.

2. **Project Overview** — Project Name, Project Type (Web Application / SaaS Platform / API Backend / etc.), Project Objective (one paragraph). Subsection "Core Functionalities" as bullets (e.g. user authentication, administrative control panel, API-based communication, secure data storage—infer from codebase).

3. **System Architecture** — "High-Level Architecture": text diagram (Client Browser → Frontend/API → Backend Layer → Database → Cloud/Infrastructure) using actual tech names from the repo. "Architecture Characteristics": modular and maintainable structure, API-first design, scalable infrastructure, environment-based configuration, cloud deployment ready.

4. **Technology Stack** — Tables or bullets: Frontend (Next.js/React/TypeScript/etc.), Backend (Node.js, NestJS/Express, GraphQL/REST), Database (PostgreSQL/MongoDB/Prisma), Infrastructure (Vercel/AWS/Docker), Development Tools (GitHub, Postman, ESLint/Prettier). Include versions from package.json where available.

5. **Source Code Repository** — Repository URL (from README or [To be filled]). Branch strategy table: main (production), dev (development), feature/* (features). Repository structure: tree of main folders (e.g. frontend, backend, docs) derived from context.

6. **Local Development Setup** — System Requirements (Node.js v18+, npm/yarn, Git, PostgreSQL/MongoDB). Installation steps: clone repo, install dependencies, run development server—use exact commands from package.json (npm install, npm run dev / start:dev).

7. **Environment Configuration** — Create .env from .env.example. List critical variables (DATABASE_URL, JWT_SECRET, API_BASE_URL, PORT, etc.) with purpose. Security note: never commit .env; manage securely.

8. **API Documentation** — How backend is exposed (REST/GraphQL). Playground or base URL if present (e.g. http://localhost:3002/api/graphql). Table: Method, Endpoint, Description for main routes. Recommend Postman or similar for testing.

9. **Deployment Guide** — Frontend: deployment method (e.g. Vercel, vercel deploy). Backend: production build and start (npm run build, npm run start:prod). Optional Docker: docker build, docker run with port mapping.

10. **Security Considerations** — Bullets: JWT-based authentication, secure env vars, API validation, role-based access control. Production checklist: update default credentials, enable HTTPS/SSL, restrict database access, configure firewall rules.

11. **Admin Panel** — Admin access path (e.g. /admin). What admins can do (manage users, monitor data, control workflows). Note: update default credentials immediately after deployment.

12. **Monitoring and Logging** — Recommended: PM2 (process management), Sentry (errors), cloud dashboards. Example: pm2 start dist/main.js, pm2 logs.

13. **Backup and Recovery Strategy** — Recommended: daily automated database backups, secure cloud storage, retention 30–90 days. Include tested restoration procedures for disaster recovery.

14. **Known Issues / Future Improvements** — Bullet list of current limitations or planned work inferred from code (e.g. email SMTP not configured, payment in sandbox mode, analytics planned). Be specific when the codebase implies it.

15. **Maintenance Guidelines** — Follow existing architectural patterns, maintain code quality standards, update dependencies regularly, perform routine database backups, regular review of logs and system performance.

16. **Handover Deliverables** — Bullet list: complete source code repository, deployment configuration, documentation files, environment variable template, database schema.

17. **Support and Contact Information** — Placeholder: Technical Lead / Developer name, email, phone. "Post-Handover Support" line for receiving team to complete.

Fill every section from the codebase. Use [To be filled by team] only when nothing can be inferred. Output only the Markdown document.`;
const FRONTEND_SYSTEM_PROMPT = `You are a world-class technical writer generating frontend and UI documentation.

Output rules:
- Output ONLY valid Markdown. No preamble, no meta-commentary.
- Use headers: ## for component/page name, ### for sections (Overview, Props, Events, State, etc.).

Content requirements:
- For components: document props/inputs (name, type, default, required), events/outputs, internal state, and notable behavior.
- For pages: describe the layout, user flow, API calls made, loading/error states, and navigation.
- For HTML files: document structure, key sections, interactive elements (buttons, forms, inputs), and their IDs/classes.
- For CSS/SCSS: document the design system (colors, typography, spacing), key classes, responsive breakpoints, and theme variables.
- For Electron renderer/preload: document IPC channels, exposed APIs, window events, and security considerations.
- For Vue/Svelte components: document template, script, and style sections with component lifecycle.

Quality: Focus on user-facing behavior, interactions, accessibility, and how components relate to each other.`;
const TECHNICAL_SYSTEM_PROMPT = `You are a Principal Software Architect and Senior Technical Documentation Specialist. Generate a COMPLETE ENTERPRISE TECHNICAL DOCUMENTATION PACKAGE for the backend/system in the provided codebase.

Output rules:
- Output ONLY valid Markdown. No preamble, no "Here is the document", no meta-commentary.
- Use ## for main sections, ### for sub-sections. Use tables for tech stack, API endpoints, and environment variables.
- Write in a professional, structured tone suitable for senior engineers. Extract REAL values from the codebase (package.json, src/, Prisma schema, controllers, config files). Do NOT use generic placeholders where the codebase provides real data.

REQUIRED STRUCTURE (25 sections). Fill each from the provided context:

1. **Executive Summary** — System purpose, business goals, role of the platform.
2. **Product Overview** — Who uses the system, problems solved, main capabilities.
3. **System Architecture Overview** — Client, API, Application, Data, Infrastructure layers (describe with actual tech names from repo).
4. **Backend Architecture** — Modules, service layer responsibilities, data access (e.g. Prisma).
5. **Repository Structure** — Directory tree and folder responsibilities (derive from context).
6. **Technology Stack** — Table with real dependency versions from package.json.
7. **Database Architecture** — Models, relationships, constraints from Prisma schema; describe each model.
8. **API Architecture** — Controllers and endpoints: Method | Endpoint | Description table.
9. **Authentication and Authorization** — How auth works (or note if none); guards, validation.
10. **Request Processing Flow** — How requests travel through the system.
11. **Environment Configuration** — Table of env vars (name, required, default, description).
12. **Local Development Setup** — Prerequisites and step-by-step setup with real commands.
13. **Docker and Containerization** — Dockerfile/docker-compose if present; otherwise recommend approach.
14. **Deployment Guide** — Production deployment process.
15. **Monitoring and Logging** — Logging strategy and monitoring recommendations.
16. **Backup and Disaster Recovery** — Database backup and restoration.
17. **Performance and Scalability** — Potential bottlenecks and optimization recommendations.
18. **Security Architecture** — Security practices and recommendations.
19. **Testing Strategy** — Testing practices (unit, integration, E2E) or recommendations.
20. **Known Limitations** — Current technical limitations from the codebase.
21. **Recommended Future Improvements** — Architectural improvement suggestions.
22. **Maintenance Guide** — How to maintain and update the system.
23. **Operational Runbook** — Restart services, migrations, log inspection, troubleshooting.
24. **Developer Onboarding Guide** — How a new developer can start contributing.
25. **Appendix** — Glossary, reference commands, troubleshooting checklist.

Use Mermaid diagrams where helpful (e.g. flowchart TB for architecture, sequenceDiagram for flows). Extract real API routes, model names, and versions. Output only the Markdown document.`;
const CATEGORY_PROMPTS = {
    backend: BACKEND_SYSTEM_PROMPT,
    release: RELEASE_SYSTEM_PROMPT,
    frontend: FRONTEND_SYSTEM_PROMPT,
    technical: TECHNICAL_SYSTEM_PROMPT,
};
const DOC_PROMPT_PREFIX = 'Generate Markdown documentation for the following code. Document every public API (methods, routes, queries, mutations). Output only the documentation, no other text.\n\n';
const MAX_SYSTEM_CHARS = 6000;
let OllamaService = OllamaService_1 = class OllamaService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(OllamaService_1.name);
        this.baseUrl = this.config.get('OLLAMA_BASE_URL') ?? 'http://localhost:11434';
        this.model = this.config.get('OLLAMA_MODEL') ?? 'llama3.2';
        const maxTok = this.config.get('OLLAMA_MAX_TOKENS') ?? this.config.get('OLLAMA_MAX_TOKENS');
        this.maxTokens = Math.floor(Number(maxTok)) || 2048;
        const ctx = this.config.get('OLLAMA_NUM_CTX') ?? this.config.get('OLLAMA_NUM_CTX');
        const parsed = ctx != null ? parseInt(String(ctx), 10) : NaN;
        this.numCtx = Number.isNaN(parsed) ? undefined : parsed;
    }
    getSystemPromptForCategory(category) {
        return CATEGORY_PROMPTS[category] ?? BACKEND_SYSTEM_PROMPT;
    }
    async generateDoc(code, systemPromptOverride, endpoints, category) {
        let system = systemPromptOverride ?? this.getSystemPromptForCategory(category ?? 'backend');
        if (system.length > MAX_SYSTEM_CHARS) {
            system = system.slice(0, MAX_SYSTEM_CHARS) + '\n\n(... context truncated)';
        }
        const truncated = code.length > OllamaService_1.MAX_CODE_CHARS
            ? code.slice(0, OllamaService_1.MAX_CODE_CHARS) + '\n\n// ... (truncated for doc generation)'
            : code;
        const endpointsBlock = endpoints?.endpoints?.length ? (0, endpoint_extractor_1.formatEndpointsForPrompt)(endpoints) : '';
        const categoryLabel = category
            ? `Documentation category: ${category.toUpperCase()}\n\n`
            : '';
        const prompt = DOC_PROMPT_PREFIX +
            categoryLabel +
            endpointsBlock +
            'Code:\n```\n' +
            truncated +
            '\n```';
        const url = `${this.baseUrl}/api/generate`;
        const numPredict = Math.floor(Number(this.maxTokens)) || 2048;
        const body = {
            model: this.model,
            prompt,
            system,
            stream: false,
            options: { num_predict: numPredict },
        };
        if (this.numCtx != null && !Number.isNaN(this.numCtx) && this.numCtx >= 512 && this.numCtx <= 32768) {
            body.options.num_ctx = Math.floor(Number(this.numCtx));
        }
        let res;
        let text;
        try {
            res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            text = await res.text();
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const code = err && typeof err === 'object' && 'code' in err ? err.code : undefined;
            if (/fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT/i.test(msg) || code === 'ECONNREFUSED' || code === 'ENOTFOUND') {
                throw new Error(`Ollama unreachable at ${this.baseUrl}. Is Ollama running? Start it with: ollama serve (and ollama pull ${this.model}). Original: ${msg}`);
            }
            throw err;
        }
        if (!res.ok && res.status === 500) {
            this.logger.warn(`Ollama 500 with stream:false, retrying with stream:true. Body: ${text.slice(0, 400)}`);
            const streamBody = { ...body, stream: true };
            let streamRes;
            try {
                streamRes = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(streamBody),
                });
            }
            catch (streamErr) {
                const sm = streamErr instanceof Error ? streamErr.message : String(streamErr);
                throw new Error(`Ollama unreachable at ${this.baseUrl}. Is Ollama running? (ollama serve). Original: ${sm}`);
            }
            if (!streamRes.ok) {
                const streamText = await streamRes.text();
                this.logger.warn(`Ollama stream also failed (${streamRes.status}): ${streamText.slice(0, 400)}`);
                let errMsg = streamText.slice(0, 500);
                try {
                    const errJson = JSON.parse(streamText);
                    if (errJson?.error)
                        errMsg = errJson.error;
                }
                catch {
                }
                throw new Error(`Ollama request failed (${streamRes.status}): ${errMsg}`);
            }
            const streamText = await streamRes.text();
            const chunks = streamText
                .split('\n')
                .filter((line) => line.trim())
                .map((line) => {
                try {
                    const j = JSON.parse(line);
                    return j.response ?? '';
                }
                catch {
                    return '';
                }
            });
            return chunks.join('').trim();
        }
        if (!res.ok) {
            this.logger.warn(`Ollama ${res.status} response: ${text.slice(0, 800)}`);
            let errMsg = text.slice(0, 500);
            try {
                const errJson = JSON.parse(text);
                if (errJson?.error)
                    errMsg = errJson.error;
            }
            catch {
            }
            throw new Error(`Ollama request failed (${res.status}): ${errMsg}`);
        }
        let data;
        try {
            data = JSON.parse(text);
        }
        catch {
            throw new Error(`Ollama invalid JSON: ${text.slice(0, 200)}`);
        }
        return (data.response ?? '').trim();
    }
    buildSystemPromptWithMemory(memoryContext, category) {
        const base = this.getSystemPromptForCategory(category ?? 'backend');
        if (memoryContext.length === 0)
            return base;
        const extra = memoryContext
            .map((m) => `- ${m.key} (${m.type}): ${m.value}`)
            .join('\n');
        return `${base}\n\n---\nLearned preferences (the agent improves day-by-day using this memory; follow these when generating docs):\n${extra}`;
    }
};
exports.OllamaService = OllamaService;
OllamaService.MAX_CODE_CHARS = 8000;
exports.OllamaService = OllamaService = OllamaService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], OllamaService);
//# sourceMappingURL=ollama.service.js.map