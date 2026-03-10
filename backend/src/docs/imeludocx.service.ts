import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join, normalize, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { MemoryService } from '../memory/memory.service';
import { ImprovementService } from '../improvement/improvement.service';
import { OllamaService } from './ollama.service';
import { scanProject, type DocCandidate } from './scanner.service';
import { mergeConfig, type ImeluDocxConfig, type DocCategory } from './imeludocx.config';
import {
  generateErDiagramFromProject,
  findPrismaSchemaPath,
  readSchemaContent,
} from './prisma-er-diagram';
import { renderMermaidToSvg } from './mermaid-to-png';
import pLimit from 'p-limit';

/** Single handover doc path for Release category (one doc per project, improved day-by-day via memory). */
export const RELEASE_HANDOVER_DOC_PATH = 'handover';

/** Single enterprise technical documentation path (one doc per project, generated from same context as release). */
export const ENTERPRISE_TECHNICAL_DOC_PATH = 'enterprise-technical-documentation';

/** Database ER diagram generated from Prisma schema (technical category). */
export const DATABASE_ER_DIAGRAM_DOC_PATH = 'database-er-diagram';

/** Max chars sent to Ollama for the combined release handover context (larger than per-file limit). */
const RELEASE_HANDOVER_MAX_CHARS = 24_000;

function hashContent(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

/** Build combined content and hash for the single Release handover doc from release candidates. */
function buildReleaseHandoverContext(
  candidates: { sourceFile: string; content: string }[],
): { combinedContent: string; contentHash: string } {
  let combined = '';
  for (const c of candidates) {
    combined += `---\n[File: ${c.sourceFile}]\n---\n\n${c.content}\n\n`;
  }
  if (combined.length > RELEASE_HANDOVER_MAX_CHARS) {
    combined = combined.slice(0, RELEASE_HANDOVER_MAX_CHARS) + '\n\n... (truncated for context limit)';
  }
  return { combinedContent: combined, contentHash: hashContent(combined) };
}

export type GenerateResult = {
  projectId: string;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  /** Per-category counts */
  byCategory: Record<string, { created: number; updated: number; skipped: number }>;
};

export type DocsStatus = {
  projectId: string;
  total: number;
  documented: number;
  missing: string[];
  outdated: string[];
  upToDate: string[];
  /** Per-category breakdown */
  byCategory: Record<string, { total: number; documented: number; missing: number; outdated: number }>;
};

/** Max concurrent Ollama doc-generation calls. */
const OLLAMA_CONCURRENCY = 2;

@Injectable()
export class ImeluDocxService {
  private readonly logger = new Logger(ImeluDocxService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly memory: MemoryService,
    private readonly improvement: ImprovementService,
    private readonly ollama: OllamaService,
  ) {}

  /** Returns which docs are missing or outdated (source changed). No Ollama calls. */
  async getDocsStatus(projectId: string, category?: string): Promise<DocsStatus> {
    const project = await this.projects.findOne(projectId);
    if (!project) throw new NotFoundException('Project not found');

    const configJson = project.configJson as Record<string, unknown> | null;
    const config = mergeConfig(configJson as Partial<ImeluDocxConfig> | undefined);
    const projectRoot = normalize(project.path.replace(/\/+$/, ''));

    const srcDir = join(projectRoot, config.srcDir);
    try {
      await access(srcDir);
    } catch {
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

    let candidates = await scanProject(projectRoot, config);
    if (category && category !== 'technical') {
      candidates = candidates.filter((c) => c.category === category);
    }

    // Release = single handover doc: collapse all release candidates into one virtual candidate
    const releaseCandidates = candidates.filter((c) => c.category === 'release');
    if (releaseCandidates.length > 0) {
      const { contentHash } = buildReleaseHandoverContext(releaseCandidates);
      const releaseVirtual = {
        path: RELEASE_HANDOVER_DOC_PATH,
        contentHash,
        category: 'release' as DocCategory,
      } as (typeof candidates)[0];
      const technicalVirtual = {
        path: ENTERPRISE_TECHNICAL_DOC_PATH,
        contentHash,
        category: 'technical' as DocCategory,
      } as (typeof candidates)[0];
      candidates = candidates
        .filter((c) => c.category !== 'release')
        .concat([releaseVirtual, technicalVirtual]);
      if (category === 'technical') {
        candidates = [technicalVirtual];
        // Add ER diagram virtual candidate (hash from Prisma schema content)
        const schemaPath = await findPrismaSchemaPath(projectRoot);
        if (schemaPath) {
          const schemaContent = await readSchemaContent(schemaPath);
          candidates.push({
            path: DATABASE_ER_DIAGRAM_DOC_PATH,
            contentHash: hashContent(schemaContent),
            category: 'technical' as DocCategory,
          } as (typeof candidates)[0]);
        }
      }
    } else if (category === 'technical') {
      // No release files: technical doc still has one virtual candidate (will show as missing)
      candidates = [
        {
          path: ENTERPRISE_TECHNICAL_DOC_PATH,
          contentHash: hashContent(''),
          category: 'technical' as DocCategory,
        } as (typeof candidates)[0],
      ];
      const schemaPath = await findPrismaSchemaPath(projectRoot);
      if (schemaPath) {
        const schemaContent = await readSchemaContent(schemaPath);
        candidates.push({
          path: DATABASE_ER_DIAGRAM_DOC_PATH,
          contentHash: hashContent(schemaContent),
          category: 'technical' as DocCategory,
        } as (typeof candidates)[0]);
      }
    }

    const whereClause: { projectId: string; category?: string } = { projectId };
    if (category) whereClause.category = category;

    const existing = await this.prisma.docPage.findMany({
      where: whereClause,
      select: { docPath: true, contentHash: true, category: true },
    });
    const byPath = new Map(existing.map((e) => [e.docPath, e.contentHash]));

    const missing: string[] = [];
    const outdated: string[] = [];
    const upToDate: string[] = [];
    const byCat: Record<string, { total: number; documented: number; missing: number; outdated: number }> = {};

    for (const c of candidates) {
      if (!byCat[c.category]) byCat[c.category] = { total: 0, documented: 0, missing: 0, outdated: 0 };
      byCat[c.category].total++;

      const storedHash = byPath.get(c.path);
      if (!storedHash) {
        missing.push(c.path);
        byCat[c.category].missing++;
      } else if (storedHash !== c.contentHash) {
        outdated.push(c.path);
        byCat[c.category].outdated++;
        byCat[c.category].documented++;
      } else {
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

  async generateDocs(
    projectId: string,
    options?: { force?: boolean; category?: string },
  ): Promise<GenerateResult> {
    const project = await this.projects.findOne(projectId);
    if (!project) throw new NotFoundException('Project not found');

    const configJson = project.configJson as Record<string, unknown> | null;
    const config = mergeConfig(configJson as Partial<ImeluDocxConfig> | undefined);
    const projectRoot = normalize(project.path.replace(/\/+$/, ''));

    const srcDir = join(projectRoot, config.srcDir);
    try {
      await access(srcDir);
    } catch {
      throw new Error(`Source directory not found: ${srcDir}. Check that the project path is correct and the folder exists.`);
    }

    let candidates = await scanProject(projectRoot, config);
    if (options?.category && options.category !== 'technical') {
      candidates = candidates.filter((c) => c.category === options.category);
      // When BE (backend) is selected: only document controllers/endpoints, not services, modules, resolvers, etc.
      if (options.category === 'backend') {
        candidates = candidates.filter(
          (c) =>
            /\.controller\.(ts|js)$/i.test(c.sourceFile) ||
            /\.gateway\.(ts|js)$/i.test(c.sourceFile),
        );
      }
    }

    const memoryContext = await this.memory.getContextForProject(projectId);
    const force = options?.force === true;

    const result: GenerateResult = {
      projectId,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      byCategory: {},
    };

    const docsDir = join(projectRoot, config.docsDir);
    const releaseOnly = options?.category === 'release';
    const technicalOnly = options?.category === 'technical';
    // When generating all categories, create docs dir; when release-only we create only project/release/
    const needDocsDir = !releaseOnly || candidates.some((c) => c.category !== 'release');
    if (needDocsDir) {
      try {
        await mkdir(docsDir, { recursive: true });
      } catch {
        result.errors.push(`Could not create docs dir: ${docsDir}`);
        return result;
      }
    }

    // Technical = enterprise technical doc + Database ER Diagram
    const releaseCandidatesForTechnical = candidates.filter((c) => c.category === 'release');
    const generateAll = !options?.category || options?.category === 'all';

    if (technicalOnly) {
      if (!result.byCategory['technical']) result.byCategory['technical'] = { created: 0, updated: 0, skipped: 0 };
      await this.runTechnicalGeneration(
        projectId,
        projectRoot,
        docsDir,
        memoryContext,
        force,
        result,
        releaseCandidatesForTechnical,
      );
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

    // Release = single handover doc (one per project, improved day-by-day via memory)
    const releaseCandidates = candidates.filter((c) => c.category === 'release');
    if (releaseCandidates.length > 0) {
      if (!result.byCategory['release']) result.byCategory['release'] = { created: 0, updated: 0, skipped: 0 };
      const { combinedContent, contentHash } = buildReleaseHandoverContext(releaseCandidates);
      const existing = await this.prisma.docPage.findUnique({
        where: { projectId_docPath: { projectId, docPath: RELEASE_HANDOVER_DOC_PATH } },
      });
      const unchanged = !force && existing && existing.contentHash === contentHash;
      // When release-only: write to project/release/handover.docx (only folder created is "release")
      const releaseOutDir = releaseOnly ? join(projectRoot, 'release') : join(docsDir, 'release');
      if (unchanged) {
        result.skipped++;
        result.byCategory['release'].skipped++;
        if (existing) await this.writeReleaseHandoverFile(releaseOutDir, existing.content);
        await this.prisma.docPage.deleteMany({
          where: { projectId, category: 'release', docPath: { not: RELEASE_HANDOVER_DOC_PATH } },
        });
      } else {
        const systemPrompt = this.ollama.buildSystemPromptWithMemory(memoryContext, 'release');
        let content: string;
        try {
          const raw = await this.ollama.generateDoc(
            combinedContent,
            systemPrompt,
            null,
            'release',
          );
          content = raw || '# Project Handover\n\n(Generated empty; check Ollama model and logs.)';
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(`Release handover Ollama error: ${msg}`);
          result.errors.push(`handover: ${msg}`);
          content = existing?.content ?? `# Project Handover\n\n(Ollama error: ${msg})`;
        }
        await this.prisma.docPage.upsert({
          where: { projectId_docPath: { projectId, docPath: RELEASE_HANDOVER_DOC_PATH } },
          create: {
            projectId,
            docPath: RELEASE_HANDOVER_DOC_PATH,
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
        } else {
          result.created++;
          result.byCategory['release'].created++;
        }
        // Remove old per-file release docs so only the single handover remains
        await this.prisma.docPage.deleteMany({
          where: { projectId, category: 'release', docPath: { not: RELEASE_HANDOVER_DOC_PATH } },
        });
      }
      candidates = candidates.filter((c) => c.category !== 'release');
    }

    // Use p-limit for concurrent Ollama calls
    const limit = pLimit(OLLAMA_CONCURRENCY);

    const tasks = candidates.map((c) =>
      limit(async () => {
        // Initialize per-category counter
        if (!result.byCategory[c.category]) {
          result.byCategory[c.category] = { created: 0, updated: 0, skipped: 0 };
        }

        const existing = await this.prisma.docPage.findUnique({
          where: { projectId_docPath: { projectId, docPath: c.path } },
        });
        const unchanged =
          !force && existing && existing.contentHash === c.contentHash;
        if (unchanged) {
          result.skipped++;
          result.byCategory[c.category].skipped++;
          if (existing) await this.writeDocFile(docsDir, c.category, c.path, existing.content);
          return;
        }

        // Build category-specific system prompt with memory
        const systemPrompt = this.ollama.buildSystemPromptWithMemory(
          memoryContext,
          c.category as DocCategory,
        );

        let content: string;
        try {
          const raw = await this.ollama.generateDoc(
            c.content,
            systemPrompt,
            c.endpoints,
            c.category as DocCategory,
          );
          content =
            raw ||
            `# ${c.title}\n\n(Generated empty; check Ollama model and logs.)`;
        } catch (err) {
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
        } else {
          result.created++;
          result.byCategory[c.category].created++;
        }
      }),
    );

    await Promise.all(tasks);

    // When "do everything" (no category or "all"): also run Technical Documentation (ER diagram + enterprise doc)
    if (generateAll) {
      if (!result.byCategory['technical']) result.byCategory['technical'] = { created: 0, updated: 0, skipped: 0 };
      await this.runTechnicalGeneration(
        projectId,
        projectRoot,
        docsDir,
        memoryContext,
        force,
        result,
        releaseCandidatesForTechnical,
      );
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

  /** Runs Technical Documentation: ER diagram from Prisma + enterprise technical doc (mutates result). */
  private async runTechnicalGeneration(
    projectId: string,
    projectRoot: string,
    docsDir: string,
    memoryContext: { key: string; value: string; type: string }[],
    force: boolean,
    result: GenerateResult,
    releaseCandidatesForTechnical: DocCandidate[],
  ): Promise<void> {
    // 1) Database ER Diagram from Prisma (always attempted)
    try {
      const erResult = await generateErDiagramFromProject(projectRoot);
      if (erResult) {
        const erContentHash = hashContent(erResult.markdown);
        const erExisting = await this.prisma.docPage.findUnique({
          where: { projectId_docPath: { projectId, docPath: DATABASE_ER_DIAGRAM_DOC_PATH } },
        });
        const erUnchanged = !force && erExisting && erExisting.contentHash === erContentHash;
        if (!erUnchanged) {
          await this.prisma.docPage.upsert({
            where: { projectId_docPath: { projectId, docPath: DATABASE_ER_DIAGRAM_DOC_PATH } },
            create: {
              projectId,
              docPath: DATABASE_ER_DIAGRAM_DOC_PATH,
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
          await this.writeDocFile(docsDir, 'technical', DATABASE_ER_DIAGRAM_DOC_PATH, erResult.markdown);
          if (erExisting) {
            result.updated++;
            result.byCategory['technical'].updated++;
          } else {
            result.created++;
            result.byCategory['technical'].created++;
          }
        } else {
          result.skipped++;
          result.byCategory['technical'].skipped++;
          if (erExisting) await this.writeDocFile(docsDir, 'technical', DATABASE_ER_DIAGRAM_DOC_PATH, erExisting.content);
        }
        // Generate ER diagram SVG(s): one when <=15 tables, multiple when split by domain
        try {
          const diagrams = erResult.diagramsForPng ?? [{ name: '', mermaid: erResult.mermaid }];
          for (const { name, mermaid } of diagrams) {
            const baseName = name ? `${DATABASE_ER_DIAGRAM_DOC_PATH}-${name}` : DATABASE_ER_DIAGRAM_DOC_PATH;
            const svgPath = join(docsDir, 'technical', `${baseName}.svg`);
            await renderMermaidToSvg(mermaid, svgPath);
          }
        } catch (svgErr) {
          const svgMsg = svgErr instanceof Error ? svgErr.message : String(svgErr);
          this.logger.warn(`ER diagram SVG generation skipped: ${svgMsg}. Install @mermaid-js/mermaid-cli for export.`);
        }
      } else {
        this.logger.warn(
          `ER diagram not generated: no Prisma schema found under ${projectRoot}`,
        );
        result.errors.push(
          'database-er-diagram: No Prisma schema found. Ensure prisma/schema.prisma or backend/prisma/schema.prisma exists under the project path.',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`ER diagram generation failed: ${msg}`);
      result.errors.push(`database-er-diagram: ${msg}`);
    }

    // 2) Enterprise technical doc (requires release-style files)
    if (releaseCandidatesForTechnical.length > 0) {
      const { combinedContent, contentHash } = buildReleaseHandoverContext(releaseCandidatesForTechnical);
      const existing = await this.prisma.docPage.findUnique({
        where: { projectId_docPath: { projectId, docPath: ENTERPRISE_TECHNICAL_DOC_PATH } },
      });
      const unchanged = !force && existing && existing.contentHash === contentHash;
      if (unchanged) {
        result.skipped++;
        result.byCategory['technical'].skipped++;
        if (existing) await this.writeDocFile(docsDir, 'technical', ENTERPRISE_TECHNICAL_DOC_PATH, existing.content);
      } else {
        const systemPrompt = this.ollama.buildSystemPromptWithMemory(memoryContext, 'technical');
        let content: string;
        try {
          const raw = await this.ollama.generateDoc(
            combinedContent,
            systemPrompt,
            null,
            'technical',
          );
          content = raw || '# Enterprise Technical Documentation\n\n(Generated empty; check Ollama model and logs.)';
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(`Technical doc Ollama error: ${msg}`);
          result.errors.push(`technical: ${msg}`);
          content = existing?.content ?? `# Enterprise Technical Documentation\n\n(Ollama error: ${msg})`;
        }
        await this.prisma.docPage.upsert({
          where: { projectId_docPath: { projectId, docPath: ENTERPRISE_TECHNICAL_DOC_PATH } },
          create: {
            projectId,
            docPath: ENTERPRISE_TECHNICAL_DOC_PATH,
            sourceFile: 'technical (combined)',
            category: 'technical',
            contentHash,
            content,
          },
          update: { sourceFile: 'technical (combined)', category: 'technical', contentHash, content },
        });
        await this.writeDocFile(docsDir, 'technical', ENTERPRISE_TECHNICAL_DOC_PATH, content);
        if (existing) {
          result.updated++;
          result.byCategory['technical'].updated++;
        } else {
          result.created++;
          result.byCategory['technical'].created++;
        }
      }
    } else {
      result.errors.push(
        'Enterprise technical doc requires release-style files (package.json, README, .env.example, Prisma, etc.) in the project.',
      );
    }
  }

  /** Write doc file organized by category subdirectory. */
  private async writeDocFile(docsDir: string, category: string, docPath: string, content: string): Promise<void> {
    const fullPath = join(docsDir, category, `${docPath}.md`);
    const dir = dirname(fullPath);
    await mkdir(dir, { recursive: true });
    await writeFile(fullPath, content, 'utf8');
  }

  /** Write release handover as DOCX to a directory (e.g. project/release or docs/release). Creates dir/handover.docx. */
  private async writeReleaseHandoverFile(releaseDir: string, content: string): Promise<void> {
    await mkdir(releaseDir, { recursive: true });
    const docxPath = join(releaseDir, `${RELEASE_HANDOVER_DOC_PATH}.docx`);
    try {
      const { convertMarkdownToDocx } = await import('@mohtasham/md-to-docx');
      const blob = await convertMarkdownToDocx(content, { documentType: 'document' });
      const buffer = Buffer.from(await blob.arrayBuffer());
      await writeFile(docxPath, buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Handover DOCX conversion failed (${msg}), writing as Markdown.`);
      await writeFile(join(releaseDir, `${RELEASE_HANDOVER_DOC_PATH}.md`), content, 'utf8');
    }
  }
}
