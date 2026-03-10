import { PrismaService } from '../prisma/prisma.service';
export type CreateLogDto = {
    projectId?: string;
    action: string;
    details?: object;
};
export declare class ImprovementService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    log(dto: CreateLogDto): Promise<{
        id: string;
        createdAt: Date;
        projectId: string | null;
        action: string;
        details: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    list(projectId?: string, limit?: number): Promise<{
        id: string;
        createdAt: Date;
        projectId: string | null;
        action: string;
        details: import("@prisma/client/runtime/library").JsonValue | null;
    }[]>;
}
