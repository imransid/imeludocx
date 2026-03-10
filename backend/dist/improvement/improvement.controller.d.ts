import { ImprovementService, CreateLogDto } from './improvement.service';
import { ImprovementJobService } from './improvement-job.service';
import { MemoryService } from '../memory/memory.service';
export type FeedbackDto = {
    preference: string;
    key?: string;
    projectId?: string;
};
export declare class ImprovementController {
    private readonly improvement;
    private readonly job;
    private readonly memory;
    constructor(improvement: ImprovementService, job: ImprovementJobService, memory: MemoryService);
    create(body: CreateLogDto): Promise<{
        id: string;
        createdAt: Date;
        projectId: string | null;
        action: string;
        details: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    list(projectId?: string, limit?: string): Promise<{
        id: string;
        createdAt: Date;
        projectId: string | null;
        action: string;
        details: import("@prisma/client/runtime/library").JsonValue | null;
    }[]>;
    feedback(body: FeedbackDto): Promise<{
        ok: boolean;
        message: string;
        key?: undefined;
        scope?: undefined;
    } | {
        ok: boolean;
        message: string;
        key: string;
        scope: string;
    }>;
    dailyRun(): Promise<{
        applied: number;
        learned: number;
        summary: string;
    }>;
}
