import { PrismaService } from '../prisma/prisma.service';
import { ImprovementService } from './improvement.service';
import { MemoryService } from '../memory/memory.service';
export declare class ImprovementJobService {
    private readonly prisma;
    private readonly improvement;
    private readonly memory;
    private readonly logger;
    constructor(prisma: PrismaService, improvement: ImprovementService, memory: MemoryService);
    runDailyImprovement(): Promise<{
        applied: number;
        learned: number;
        summary: string;
    }>;
}
