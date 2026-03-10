import { PrismaService } from '../prisma/prisma.service';
import { ImeluDocxService } from './imeludocx.service';
import { ProjectsService } from '../projects/projects.service';
export declare class DocsController {
    private readonly prisma;
    private readonly imeluDocx;
    private readonly projects;
    constructor(prisma: PrismaService, imeluDocx: ImeluDocxService, projects: ProjectsService);
    listDocs(projectId: string, category?: string): Promise<{
        id: string;
        updatedAt: Date;
        contentHash: string;
        docPath: string;
        sourceFile: string;
        category: string;
    }[]>;
    getDocsStatus(projectId: string, category?: string): Promise<import("./imeludocx.service").DocsStatus>;
    getDocByPath(projectId: string, docPath: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        projectId: string;
        content: string;
        contentHash: string;
        docPath: string;
        sourceFile: string;
        category: string;
    } | null>;
    getDocById(projectId: string, docId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        projectId: string;
        content: string;
        contentHash: string;
        docPath: string;
        sourceFile: string;
        category: string;
    }>;
    generate(projectId: string, force?: string, category?: string): Promise<import("./imeludocx.service").GenerateResult>;
}
