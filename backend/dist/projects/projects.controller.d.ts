import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
export declare class ProjectsController {
    private readonly projects;
    constructor(projects: ProjectsService);
    list(): Promise<{
        name: string;
        path: string;
        configJson: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        createdAt: Date;
        updatedAt: Date;
    }[]>;
    create(body: CreateProjectDto): Promise<{
        name: string;
        path: string;
        configJson: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        createdAt: Date;
        updatedAt: Date;
    }>;
    get(id: string): Promise<{
        name: string;
        path: string;
        configJson: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        createdAt: Date;
        updatedAt: Date;
    } | null>;
    update(id: string, body: UpdateProjectDto): Promise<{
        name: string;
        path: string;
        configJson: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        createdAt: Date;
        updatedAt: Date;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
}
