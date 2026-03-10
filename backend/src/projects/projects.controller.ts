import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list() {
    return this.projects.findAll();
  }

  @Post()
  async create(@Body() body: CreateProjectDto) {
    try {
      return await this.projects.create(body);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new BadRequestException(
        msg.includes('Unique constraint')
          ? 'A project with this path already exists'
          : msg,
      );
    }
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.projects.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateProjectDto) {
    return this.projects.update(id, body);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.projects.remove(id);
    return { ok: true };
  }
}
