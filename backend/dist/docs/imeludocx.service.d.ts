import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { MemoryService } from '../memory/memory.service';
import { ImprovementService } from '../improvement/improvement.service';
import { OllamaService } from './ollama.service';
export declare const RELEASE_HANDOVER_DOC_PATH = "handover";
export declare const ENTERPRISE_TECHNICAL_DOC_PATH = "enterprise-technical-documentation";
export declare const DATABASE_ER_DIAGRAM_DOC_PATH = "database-er-diagram";
export type GenerateResult = {
    projectId: string;
    created: number;
    updated: number;
    skipped: number;
    errors: string[];
    byCategory: Record<string, {
        created: number;
        updated: number;
        skipped: number;
    }>;
};
export type DocsStatus = {
    projectId: string;
    total: number;
    documented: number;
    missing: string[];
    outdated: string[];
    upToDate: string[];
    byCategory: Record<string, {
        total: number;
        documented: number;
        missing: number;
        outdated: number;
    }>;
};
export declare class ImeluDocxService {
    private readonly prisma;
    private readonly projects;
    private readonly memory;
    private readonly improvement;
    private readonly ollama;
    private readonly logger;
    constructor(prisma: PrismaService, projects: ProjectsService, memory: MemoryService, improvement: ImprovementService, ollama: OllamaService);
    getDocsStatus(projectId: string, category?: string): Promise<DocsStatus>;
    generateDocs(projectId: string, options?: {
        force?: boolean;
        category?: string;
    }): Promise<GenerateResult>;
    private runTechnicalGeneration;
    private writeDocFile;
    private writeReleaseHandoverFile;
}
