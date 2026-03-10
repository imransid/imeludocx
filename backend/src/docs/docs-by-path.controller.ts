import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ProjectsService } from '../projects/projects.service';
import { ImeluDocxService } from './imeludocx.service';

@Controller('docs')
export class DocsByPathController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly imeluDocx: ImeluDocxService,
  ) {}

  @Post('generate-by-path')
  async generateByPath(
    @Body() body: { path?: string; name?: string; force?: boolean; category?: string },
  ) {
    const path = body?.path != null ? String(body.path).trim() : '';
    if (!path) throw new BadRequestException('path is required (project root folder)');
    const project = await this.projects.findOrCreateByPath(path, body?.name?.trim?.() || undefined);
    return this.imeluDocx.generateDocs(project.id, {
      force: body?.force === true,
      category: body?.category || undefined,
    });
  }
}
