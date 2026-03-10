"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var ImeluDocxService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImeluDocxService = exports.DATABASE_ER_DIAGRAM_DOC_PATH = exports.ENTERPRISE_TECHNICAL_DOC_PATH = exports.RELEASE_HANDOVER_DOC_PATH = void 0;
const common_1 = require("@nestjs/common");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const node_crypto_1 = require("node:crypto");
const prisma_service_1 = require("../prisma/prisma.service");
const projects_service_1 = require("../projects/projects.service");
const memory_service_1 = require("../memory/memory.service");
const improvement_service_1 = require("../improvement/improvement.service");
const ollama_service_1 = require("./ollama.service");
const scanner_service_1 = require("./scanner.service");
const imeludocx_config_1 = require("./imeludocx.config");
const prisma_er_diagram_1 = require("./prisma-er-diagram");
const mermaid_to_png_1 = require("./mermaid-to-png");
const p_limit_1 = __importDefault(require("p-limit"));
exports.RELEASE_HANDOVER_DOC_PATH = 'handover';
exports.ENTERPRISE_TECHNICAL_DOC_PATH = 'enterprise-technical-documentation';
exports.DATABASE_ER_DIAGRAM_DOC_PATH = 'database-er-diagram';
const RELEASE_HANDOVER_MAX_CHARS = 24_000;
function hashContent(s) {
    return (0, node_crypto_1.createHash)('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}
function buildReleaseHandoverContext(candidates) {
    let combined = '';
    for (const c of candidates) {
        combined += `---\n[File: ${c.sourceFile}]\n---\n\n${c.content}\n\n`;
    }
    if (combined.length > RELEASE_HANDOVER_MAX_CHARS) {
        combined = combined.slice(0, RELEASE_HANDOVER_MAX_CHARS) + '\n\n... (truncated for context limit)';
    }
    return { combinedContent: combined, contentHash: hashContent(combined) };
}
const OLLAMA_CONCURRENCY = 2;
let ImeluDocxService = ImeluDocxService_1 = class ImeluDocxService {
    constructor(prisma, projects, memory, improvement, ollama) {
        this.prisma = prisma;
        this.projects = projects;
        this.memory = memory;
        this.improvement = improvement;
        this.ollama = ollama;
        this.logger = new common_1.Logger(ImeluDocxService_1.name);
    }
    async getDocsStatus(projectId, category) {
        const project = await this.projects.findOne(projectId);
        if (!project)
            throw new common_1.NotFoundException('Project not found');
        const configJson = project.configJson;
        const config = (0, imeludocx_config_1.mergeConfig)(configJson);
        const projectRoot = (0, node_path_1.normalize)(project.path.replace(/\/+$/, ''));
        const srcDir = (0, node_path_1.join)(projectRoot, config.srcDir);
        try {
            await (0, promises_1.access)(srcDir);
        }
        catch {
            return {
                projectId,
                total: 0,
                documented: 0,
                missing: [],
                outdated: [],
                upToDate: [],
                byCategory: {},
            };
        }
        let candidates = await (0, scanner_service_1.scanProject)(projectRoot, config);
        if (category && category !== 'technical') {
            candidates = candidates.filter((c) => c.category === category);
        }
        const releaseCandidates = candidates.filter((c) => c.category === 'release');
        if (releaseCandidates.length > 0) {
            const { contentHash } = buildReleaseHandoverContext(releaseCandidates);
            const releaseVirtual = {
                path: exports.RELEASE_HANDOVER_DOC_PATH,
                contentHash,
                category: 'release',
            };
            const technicalVirtual = {
                path: exports.ENTERPRISE_TECHNICAL_DOC_PATH,
                contentHash,
                category: 'technical',
            };
            candidates = candidates
                .filter((c) => c.category !== 'release')
                .concat([releaseVirtual, technicalVirtual]);
            if (category === 'technical') {
                candidates = [technicalVirtual];
                const schemaPath = await (0, prisma_er_diagram_1.findPrismaSchemaPath)(projectRoot);
                if (schemaPath) {
                    const schemaContent = await (0, prisma_er_diagram_1.readSchemaContent)(schemaPath);
                    candidates.push({
                        path: exports.DATABASE_ER_DIAGRAM_DOC_PATH,
                        contentHash: hashContent(schemaContent),
                        category: 'technical',
                    });
                }
            }
        }
        else if (category === 'technical') {
            candidates = [
                {
                    path: exports.ENTERPRISE_TECHNICAL_DOC_PATH,
                    contentHash: hashContent(''),
                    category: 'technical',
                },
            ];
            const schemaPath = await (0, prisma_er_diagram_1.findPrismaSchemaPath)(projectRoot);
            if (schemaPath) {
                const schemaContent = await (0, prisma_er_diagram_1.readSchemaContent)(schemaPath);
                candidates.push({
                    path: exports.DATABASE_ER_DIAGRAM_DOC_PATH,
                    contentHash: hashContent(schemaContent),
                    category: 'technical',
                });
            }
        }
        const whereClause = { projectId };
        if (category)
            whereClause.category = category;
        const existing = await this.prisma.docPage.findMany({
            where: whereClause,
            select: { docPath: true, contentHash: true, category: true },
        });
        const byPath = new Map(existing.map((e) => [e.docPath, e.contentHash]));
        const missing = [];
        const outdated = [];
        const upToDate = [];
        const byCat = {};
        for (const c of candidates) {
            if (!byCat[c.category])
                byCat[c.category] = { total: 0, documented: 0, missing: 0, outdated: 0 };
            byCat[c.category].total++;
            const storedHash = byPath.get(c.path);
            if (!storedHash) {
                missing.push(c.path);
                byCat[c.category].missing++;
            }
            else if (storedHash !== c.contentHash) {
                outdated.push(c.path);
                byCat[c.category].outdated++;
                byCat[c.category].documented++;
            }
            else {
                upToDate.push(c.path);
                byCat[c.category].documented++;
            }
        }
        return {
            projectId,
            total: candidates.length,
            documented: existing.length,
            missing,
            outdated,
            upToDate,
            byCategory: byCat,
        };
    }
    async generateDocs(projectId, options) {
        const project = await this.projects.findOne(projectId);
        if (!project)
            throw new common_1.NotFoundException('Project not found');
        const configJson = project.configJson;
        const config = (0, imeludocx_config_1.mergeConfig)(configJson);
        const projectRoot = (0, node_path_1.normalize)(project.path.replace(/\/+$/, ''));
        const srcDir = (0, node_path_1.join)(projectRoot, config.srcDir);
        try {
            await (0, promises_1.access)(srcDir);
        }
        catch {
            throw new Error(`Source directory not found: ${srcDir}. Check that the project path is correct and the folder exists.`);
        }
        let candidates = await (0, scanner_service_1.scanProject)(projectRoot, config);
        if (options?.category && options.category !== 'technical') {
            candidates = candidates.filter((c) => c.category === options.category);
            if (options.category === 'backend') {
                candidates = candidates.filter((c) => /\.controller\.(ts|js)$/i.test(c.sourceFile) ||
                    /\.gateway\.(ts|js)$/i.test(c.sourceFile));
            }
        }
        const memoryContext = await this.memory.getContextForProject(projectId);
        const force = options?.force === true;
        const result = {
            projectId,
            created: 0,
            updated: 0,
            skipped: 0,
            errors: [],
            byCategory: {},
        };
        const docsDir = (0, node_path_1.join)(projectRoot, config.docsDir);
        const releaseOnly = options?.category === 'release';
        const technicalOnly = options?.category === 'technical';
        const needDocsDir = !releaseOnly || candidates.some((c) => c.category !== 'release');
        if (needDocsDir) {
            try {
                await (0, promises_1.mkdir)(docsDir, { recursive: true });
            }
            catch {
                result.errors.push(`Could not create docs dir: ${docsDir}`);
                return result;
            }
        }
        const releaseCandidatesForTechnical = candidates.filter((c) => c.category === 'release');
        const generateAll = !options?.category || options?.category === 'all';
        if (technicalOnly) {
            if (!result.byCategory['technical'])
                result.byCategory['technical'] = { created: 0, updated: 0, skipped: 0 };
            await this.runTechnicalGeneration(projectId, projectRoot, docsDir, memoryContext, force, result, releaseCandidatesForTechnical);
            await this.improvement.log({
                projectId,
                action: 'doc_generated',
                details: {
                    created: result.created,
                    updated: result.updated,
                    skipped: result.skipped,
                    errors: result.errors.length,
                    byCategory: result.byCategory,
                },
            });
            return result;
        }
        const releaseCandidates = candidates.filter((c) => c.category === 'release');
        if (releaseCandidates.length > 0) {
            if (!result.byCategory['release'])
                result.byCategory['release'] = { created: 0, updated: 0, skipped: 0 };
            const { combinedContent, contentHash } = buildReleaseHandoverContext(releaseCandidates);
            const existing = await this.prisma.docPage.findUnique({
                where: { projectId_docPath: { projectId, docPath: exports.RELEASE_HANDOVER_DOC_PATH } },
            });
            const unchanged = !force && existing && existing.contentHash === contentHash;
            const releaseOutDir = releaseOnly ? (0, node_path_1.join)(projectRoot, 'release') : (0, node_path_1.join)(docsDir, 'release');
            if (unchanged) {
                result.skipped++;
                result.byCategory['release'].skipped++;
                if (existing)
                    await this.writeReleaseHandoverFile(releaseOutDir, existing.content);
                await this.prisma.docPage.deleteMany({
                    where: { projectId, category: 'release', docPath: { not: exports.RELEASE_HANDOVER_DOC_PATH } },
                });
            }
            else {
                const systemPrompt = this.ollama.buildSystemPromptWithMemory(memoryContext, 'release');
                let content;
                try {
                    const raw = await this.ollama.generateDoc(combinedContent, systemPrompt, null, 'release');
                    content = raw || '# Project Handover\n\n(Generated empty; check Ollama model and logs.)';
                }
                catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    this.logger.warn(`Release handover Ollama error: ${msg}`);
                    result.errors.push(`handover: ${msg}`);
                    content = existing?.content ?? `# Project Handover\n\n(Ollama error: ${msg})`;
                }
                await this.prisma.docPage.upsert({
                    where: { projectId_docPath: { projectId, docPath: exports.RELEASE_HANDOVER_DOC_PATH } },
                    create: {
                        projectId,
                        docPath: exports.RELEASE_HANDOVER_DOC_PATH,
                        sourceFile: 'release (combined)',
                        category: 'release',
                        contentHash,
                        content,
                    },
                    update: { sourceFile: 'release (combined)', category: 'release', contentHash, content },
                });
                await this.writeReleaseHandoverFile(releaseOutDir, content);
                if (existing) {
                    result.updated++;
                    result.byCategory['release'].updated++;
                }
                else {
                    result.created++;
                    result.byCategory['release'].created++;
                }
                await this.prisma.docPage.deleteMany({
                    where: { projectId, category: 'release', docPath: { not: exports.RELEASE_HANDOVER_DOC_PATH } },
                });
            }
            candidates = candidates.filter((c) => c.category !== 'release');
        }
        const limit = (0, p_limit_1.default)(OLLAMA_CONCURRENCY);
        const tasks = candidates.map((c) => limit(async () => {
            if (!result.byCategory[c.category]) {
                result.byCategory[c.category] = { created: 0, updated: 0, skipped: 0 };
            }
            const existing = await this.prisma.docPage.findUnique({
                where: { projectId_docPath: { projectId, docPath: c.path } },
            });
            const unchanged = !force && existing && existing.contentHash === c.contentHash;
            if (unchanged) {
                result.skipped++;
                result.byCategory[c.category].skipped++;
                if (existing)
                    await this.writeDocFile(docsDir, c.category, c.path, existing.content);
                return;
            }
            const systemPrompt = this.ollama.buildSystemPromptWithMemory(memoryContext, c.category);
            let content;
            try {
                const raw = await this.ollama.generateDoc(c.content, systemPrompt, c.endpoints, c.category);
                content =
                    raw ||
                        `# ${c.title}\n\n(Generated empty; check Ollama model and logs.)`;
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                this.logger.warn(`Ollama error for ${c.path}: ${msg}`);
                result.errors.push(`${c.path}: ${msg}`);
                content =
                    existing?.content ??
                        `# ${c.title}\n\n(Ollama error: ${msg})`;
            }
            await this.prisma.docPage.upsert({
                where: { projectId_docPath: { projectId, docPath: c.path } },
                create: {
                    projectId,
                    docPath: c.path,
                    sourceFile: c.sourceFile,
                    category: c.category,
                    contentHash: c.contentHash,
                    content,
                },
                update: {
                    sourceFile: c.sourceFile,
                    category: c.category,
                    contentHash: c.contentHash,
                    content,
                },
            });
            await this.writeDocFile(docsDir, c.category, c.path, content);
            if (existing) {
                result.updated++;
                result.byCategory[c.category].updated++;
            }
            else {
                result.created++;
                result.byCategory[c.category].created++;
            }
        }));
        await Promise.all(tasks);
        if (generateAll) {
            if (!result.byCategory['technical'])
                result.byCategory['technical'] = { created: 0, updated: 0, skipped: 0 };
            await this.runTechnicalGeneration(projectId, projectRoot, docsDir, memoryContext, force, result, releaseCandidatesForTechnical);
        }
        await this.improvement.log({
            projectId,
            action: 'doc_generated',
            details: {
                created: result.created,
                updated: result.updated,
                skipped: result.skipped,
                errors: result.errors.length,
                byCategory: result.byCategory,
            },
        });
        return result;
    }
    async runTechnicalGeneration(projectId, projectRoot, docsDir, memoryContext, force, result, releaseCandidatesForTechnical) {
        try {
            const erResult = await (0, prisma_er_diagram_1.generateErDiagramFromProject)(projectRoot);
            if (erResult) {
                const erContentHash = hashContent(erResult.markdown);
                const erExisting = await this.prisma.docPage.findUnique({
                    where: { projectId_docPath: { projectId, docPath: exports.DATABASE_ER_DIAGRAM_DOC_PATH } },
                });
                const erUnchanged = !force && erExisting && erExisting.contentHash === erContentHash;
                if (!erUnchanged) {
                    await this.prisma.docPage.upsert({
                        where: { projectId_docPath: { projectId, docPath: exports.DATABASE_ER_DIAGRAM_DOC_PATH } },
                        create: {
                            projectId,
                            docPath: exports.DATABASE_ER_DIAGRAM_DOC_PATH,
                            sourceFile: erResult.schemaPath,
                            category: 'technical',
                            contentHash: erContentHash,
                            content: erResult.markdown,
                        },
                        update: {
                            sourceFile: erResult.schemaPath,
                            category: 'technical',
                            contentHash: erContentHash,
                            content: erResult.markdown,
                        },
                    });
                    await this.writeDocFile(docsDir, 'technical', exports.DATABASE_ER_DIAGRAM_DOC_PATH, erResult.markdown);
                    if (erExisting) {
                        result.updated++;
                        result.byCategory['technical'].updated++;
                    }
                    else {
                        result.created++;
                        result.byCategory['technical'].created++;
                    }
                }
                else {
                    result.skipped++;
                    result.byCategory['technical'].skipped++;
                    if (erExisting)
                        await this.writeDocFile(docsDir, 'technical', exports.DATABASE_ER_DIAGRAM_DOC_PATH, erExisting.content);
                }
                try {
                    const diagrams = erResult.diagramsForPng ?? [{ name: '', mermaid: erResult.mermaid }];
                    for (const { name, mermaid } of diagrams) {
                        const baseName = name ? `${exports.DATABASE_ER_DIAGRAM_DOC_PATH}-${name}` : exports.DATABASE_ER_DIAGRAM_DOC_PATH;
                        const svgPath = (0, node_path_1.join)(docsDir, 'technical', `${baseName}.svg`);
                        await (0, mermaid_to_png_1.renderMermaidToSvg)(mermaid, svgPath);
                    }
                }
                catch (svgErr) {
                    const svgMsg = svgErr instanceof Error ? svgErr.message : String(svgErr);
                    this.logger.warn(`ER diagram SVG generation skipped: ${svgMsg}. Install @mermaid-js/mermaid-cli for export.`);
                }
            }
            else {
                this.logger.warn(`ER diagram not generated: no Prisma schema found under ${projectRoot}`);
                result.errors.push('database-er-diagram: No Prisma schema found. Ensure prisma/schema.prisma or backend/prisma/schema.prisma exists under the project path.');
            }
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.warn(`ER diagram generation failed: ${msg}`);
            result.errors.push(`database-er-diagram: ${msg}`);
        }
        if (releaseCandidatesForTechnical.length > 0) {
            const { combinedContent, contentHash } = buildReleaseHandoverContext(releaseCandidatesForTechnical);
            const existing = await this.prisma.docPage.findUnique({
                where: { projectId_docPath: { projectId, docPath: exports.ENTERPRISE_TECHNICAL_DOC_PATH } },
            });
            const unchanged = !force && existing && existing.contentHash === contentHash;
            if (unchanged) {
                result.skipped++;
                result.byCategory['technical'].skipped++;
                if (existing)
                    await this.writeDocFile(docsDir, 'technical', exports.ENTERPRISE_TECHNICAL_DOC_PATH, existing.content);
            }
            else {
                const systemPrompt = this.ollama.buildSystemPromptWithMemory(memoryContext, 'technical');
                let content;
                try {
                    const raw = await this.ollama.generateDoc(combinedContent, systemPrompt, null, 'technical');
                    content = raw || '# Enterprise Technical Documentation\n\n(Generated empty; check Ollama model and logs.)';
                }
                catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    this.logger.warn(`Technical doc Ollama error: ${msg}`);
                    result.errors.push(`technical: ${msg}`);
                    content = existing?.content ?? `# Enterprise Technical Documentation\n\n(Ollama error: ${msg})`;
                }
                await this.prisma.docPage.upsert({
                    where: { projectId_docPath: { projectId, docPath: exports.ENTERPRISE_TECHNICAL_DOC_PATH } },
                    create: {
                        projectId,
                        docPath: exports.ENTERPRISE_TECHNICAL_DOC_PATH,
                        sourceFile: 'technical (combined)',
                        category: 'technical',
                        contentHash,
                        content,
                    },
                    update: { sourceFile: 'technical (combined)', category: 'technical', contentHash, content },
                });
                await this.writeDocFile(docsDir, 'technical', exports.ENTERPRISE_TECHNICAL_DOC_PATH, content);
                if (existing) {
                    result.updated++;
                    result.byCategory['technical'].updated++;
                }
                else {
                    result.created++;
                    result.byCategory['technical'].created++;
                }
            }
        }
        else {
            result.errors.push('Enterprise technical doc requires release-style files (package.json, README, .env.example, Prisma, etc.) in the project.');
        }
    }
    async writeDocFile(docsDir, category, docPath, content) {
        const fullPath = (0, node_path_1.join)(docsDir, category, `${docPath}.md`);
        const dir = (0, node_path_1.dirname)(fullPath);
        await (0, promises_1.mkdir)(dir, { recursive: true });
        await (0, promises_1.writeFile)(fullPath, content, 'utf8');
    }
    async writeReleaseHandoverFile(releaseDir, content) {
        await (0, promises_1.mkdir)(releaseDir, { recursive: true });
        const docxPath = (0, node_path_1.join)(releaseDir, `${exports.RELEASE_HANDOVER_DOC_PATH}.docx`);
        try {
            const { convertMarkdownToDocx } = await Promise.resolve().then(() => __importStar(require('@mohtasham/md-to-docx')));
            const blob = await convertMarkdownToDocx(content, { documentType: 'document' });
            const buffer = Buffer.from(await blob.arrayBuffer());
            await (0, promises_1.writeFile)(docxPath, buffer);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.warn(`Handover DOCX conversion failed (${msg}), writing as Markdown.`);
            await (0, promises_1.writeFile)((0, node_path_1.join)(releaseDir, `${exports.RELEASE_HANDOVER_DOC_PATH}.md`), content, 'utf8');
        }
    }
};
exports.ImeluDocxService = ImeluDocxService;
exports.ImeluDocxService = ImeluDocxService = ImeluDocxService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        projects_service_1.ProjectsService,
        memory_service_1.MemoryService,
        improvement_service_1.ImprovementService,
        ollama_service_1.OllamaService])
], ImeluDocxService);
//# sourceMappingURL=imeludocx.service.js.map