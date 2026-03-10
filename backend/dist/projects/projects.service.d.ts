import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Project } from '@prisma/client';
export declare class ProjectsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(): Promise<Project[]>;
    findOne(id: string): Promise<Project | null>;
    findOneOrFail(id: string): Promise<Project>;
    create(dto: CreateProjectDto): Promise<Project>;
    findByPath(path: string): Promise<Project | null>;
    findOrCreateByPath(path: string, name?: string): Promise<Project>;
    update(id: string, dto: UpdateProjectDto): Promise<Project>;
    remove(id: string): Promise<void>;
}
