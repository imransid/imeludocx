import { MemoryService } from './memory.service';
import { CreateMemoryDto } from './dto/create-memory.dto';
export declare class MemoryController {
    private readonly memory;
    constructor(memory: MemoryService);
    listGlobal(type?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        key: string;
        value: string;
        type: string;
        projectId: string | null;
    }[]>;
    setGlobal(body: CreateMemoryDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        key: string;
        value: string;
        type: string;
        projectId: string | null;
    }>;
    listProject(projectId: string, type?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        key: string;
        value: string;
        type: string;
        projectId: string | null;
    }[]>;
    setProject(projectId: string, body: CreateMemoryDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        key: string;
        value: string;
        type: string;
        projectId: string | null;
    }>;
}
