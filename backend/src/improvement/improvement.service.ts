import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type CreateLogDto = { projectId?: string; action: string; details?: object };

@Injectable()
export class ImprovementService {
  constructor(private readonly prisma: PrismaService) {}

  async log(dto: CreateLogDto) {
    return this.prisma.improvementLog.create({
      data: {
        projectId: dto.projectId ?? null,
        action: dto.action,
        details: dto.details ?? undefined,
      },
    });
  }

  async list(projectId?: string, limit = 100) {
    return this.prisma.improvementLog.findMany({
      where: projectId ? { projectId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
