import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Project } from '@prisma/client';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Project[]> {
    return this.prisma.project.findMany({ orderBy: { updatedAt: 'desc' } });
  }

  async findOne(id: string): Promise<Project | null> {
    return this.prisma.project.findUnique({ where: { id } });
  }

  async findOneOrFail(id: string): Promise<Project> {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) throw new NotFoundException(`Project not found: ${id}`);
    return project;
  }

  async create(dto: CreateProjectDto): Promise<Project> {
    const data: { name: string; path: string; configJson?: object } = {
      name: dto.name.trim(),
      path: dto.path.trim(),
    };
    if (dto.configJson != null && typeof dto.configJson === 'object') data.configJson = dto.configJson;
    return this.prisma.project.create({ data });
  }

  async findByPath(path: string): Promise<Project | null> {
    return this.prisma.project.findFirst({ where: { path } });
  }

  async findOrCreateByPath(path: string, name?: string): Promise<Project> {
    const existing = await this.findByPath(path);
    if (existing) return existing;
    const projectName = name?.trim() || path.replace(/\/$/, '').split('/').pop() || 'Project';
    return this.create({ name: projectName, path });
  }

  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    await this.findOneOrFail(id);
    return this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.name != null && { name: dto.name }),
        ...(dto.path != null && { path: dto.path }),
        ...(dto.configJson !== undefined && { configJson: dto.configJson }),
      },
    });
  }

  async remove(id: string): Promise<void> {
    await this.findOneOrFail(id);
    await this.prisma.project.delete({ where: { id } });
  }
}
