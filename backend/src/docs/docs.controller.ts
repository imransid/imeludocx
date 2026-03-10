import { Controller, Get, Param, Post, Query, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ImeluDocxService } from './imeludocx.service';
import { ProjectsService } from '../projects/projects.service';

@Controller('projects')
export class DocsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imeluDocx: ImeluDocxService,
    private readonly projects: ProjectsService,
  ) {}

  @Get(':id/docs')
  async listDocs(
    @Param('id') projectId: string,
    @Query('category') category?: string,
  ) {
    await this.projects.findOneOrFail(projectId);
    const whereClause: { projectId: string; category?: string } = { projectId };
    if (category) whereClause.category = category;
    return this.prisma.docPage.findMany({
      where: whereClause,
      orderBy: { docPath: 'asc' },
      select: { id: true, docPath: true, sourceFile: true, category: true, contentHash: true, updatedAt: true },
    });
  }

  @Get(':id/docs/status')
  async getDocsStatus(
    @Param('id') projectId: string,
    @Query('category') category?: string,
  ) {
    return this.imeluDocx.getDocsStatus(projectId, category);
  }

  @Get(':id/docs/by-path')
  async getDocByPath(
    @Param('id') projectId: string,
    @Query('path') docPath: string,
  ) {
    if (!docPath) return null;
    const doc = await this.prisma.docPage.findUnique({
      where: { projectId_docPath: { projectId, docPath } },
    });
    return doc ?? null;
  }

  @Get(':id/docs/:docId')
  async getDocById(
    @Param('id') projectId: string,
    @Param('docId') docId: string,
  ) {
    const doc = await this.prisma.docPage.findFirst({
      where: { id: docId, projectId },
    });
    if (!doc) throw new NotFoundException('Doc page not found');
    return doc;
  }

  @Post(':id/docs/generate')
  generate(
    @Param('id') projectId: string,
    @Query('force') force?: string,
    @Query('category') category?: string,
  ) {
    return this.imeluDocx.generateDocs(projectId, {
      force: force === 'true',
      category: category || undefined,
    });
  }
}
