import { PrismaService } from '../prisma/prisma.service';
import { Memory } from '@prisma/client';
import { CreateMemoryDto } from './dto/create-memory.dto';
export declare class MemoryService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getGlobalMemory(type?: string): Promise<Memory[]>;
    getProjectMemory(projectId: string, type?: string): Promise<Memory[]>;
    setGlobalMemory(dto: CreateMemoryDto): Promise<Memory>;
    setProjectMemory(projectId: string, dto: CreateMemoryDto): Promise<Memory>;
    getContextForProject(projectId: string): Promise<{
        key: string;
        value: string;
        type: string;
    }[]>;
}
