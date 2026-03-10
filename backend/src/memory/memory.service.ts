import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Memory } from '@prisma/client';
import { CreateMemoryDto } from './dto/create-memory.dto';

@Injectable()
export class MemoryService {
  constructor(private readonly prisma: PrismaService) {}

  async getGlobalMemory(type?: string): Promise<Memory[]> {
    return this.prisma.memory.findMany({
      where: { projectId: null, ...(type && { type }) },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getProjectMemory(projectId: string, type?: string): Promise<Memory[]> {
    return this.prisma.memory.findMany({
      where: { projectId, ...(type && { type }) },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async setGlobalMemory(dto: CreateMemoryDto): Promise<Memory> {
    const existing = await this.prisma.memory.findFirst({
      where: { projectId: null, key: dto.key },
    });
    if (existing) {
      return this.prisma.memory.update({
        where: { id: existing.id },
        data: { value: dto.value, type: dto.type },
      });
    }
    return this.prisma.memory.create({
      data: { key: dto.key, value: dto.value, type: dto.type },
    });
  }

  async setProjectMemory(projectId: string, dto: CreateMemoryDto): Promise<Memory> {
    const existing = await this.prisma.memory.findFirst({
      where: { projectId, key: dto.key },
    });
    if (existing) {
      return this.prisma.memory.update({
        where: { id: existing.id },
        data: { value: dto.value, type: dto.type },
      });
    }
    return this.prisma.memory.create({
      data: { projectId, key: dto.key, value: dto.value, type: dto.type },
    });
  }

  /** Used by ImeluDocxService to build context for prompts (e.g. preferences, rules). */
  async getContextForProject(projectId: string): Promise<{ key: string; value: string; type: string }[]> {
    const [global, project] = await Promise.all([
      this.prisma.memory.findMany({ where: { projectId: null } }),
      this.prisma.memory.findMany({ where: { projectId } }),
    ]);
    return [...global, ...project].map((m) => ({ key: m.key, value: m.value, type: m.type }));
  }
}
