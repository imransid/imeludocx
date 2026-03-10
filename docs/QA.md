# imeluDocx – QA (Quality Assurance)

## Manual testing

### Backend

1. **Start dependencies**: PostgreSQL and Ollama.
2. **Start backend**: `cd backend && npm run start:dev`.
3. **Projects**:
   - `curl -X POST http://localhost:3847/projects -H "Content-Type: application/json" -d '{"name":"Test","path":"/tmp/test-project"}'`
   - `curl http://localhost:3847/projects`
4. **Docs generate** (requires real project path with `src/`):  
   `curl -X POST http://localhost:3847/projects/<id>/docs/generate`
5. **Memory**:  
   `curl -X POST http://localhost:3847/memory -H "Content-Type: application/json" -d '{"key":"doc_style","value":"concise","type":"preference"}'`  
   `curl http://localhost:3847/memory`
6. **Improvement log**:  
   `curl -X POST http://localhost:3847/improvement-log -H "Content-Type: application/json" -d '{"action":"test"}'`  
   `curl http://localhost:3847/improvement-log`  
   `curl -X POST http://localhost:3847/improvement-log/daily-run`

### Desktop

1. Start backend, then `cd desktop && npm start`.
2. Add a project (name + path to a repo that has `src/` with e.g. `*.service.ts`).
3. Select the project and click **Generate docs for selected project**.
4. Confirm backend returns created/updated/skipped and that `<project-path>/docs/` contains `.md` files.

## Unit / integration tests (future)

- **ProjectsService**: create, findOne, update, remove.
- **MemoryService**: set global/project memory, getContextForProject.
- **ImeluDocxService**: scan + hash logic (mock Ollama); upsert DocPage and write file.
- **ImprovementJobService**: runDailyImprovement with mocked logs.

## Checklist before release

- [ ] DATABASE_URL and Ollama URL configurable and documented.
- [ ] Desktop shows backend errors (e.g. “Backend unreachable”).
- [ ] Doc generation skips unchanged files (hash match).
- [ ] Memory context is injected into Ollama system prompt.
- [ ] Daily improvement job logs and can update global memory.
