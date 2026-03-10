import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { MemoryService } from './memory.service';
import { CreateMemoryDto } from './dto/create-memory.dto';

@Controller('memory')
export class MemoryController {
  constructor(private readonly memory: MemoryService) {}

  @Get()
  listGlobal(@Query('type') type?: string) {
    return this.memory.getGlobalMemory(type);
  }

  @Post()
  setGlobal(@Body() body: CreateMemoryDto) {
    return this.memory.setGlobalMemory(body);
  }

  @Get('by-project/:projectId')
  listProject(@Param('projectId') projectId: string, @Query('type') type?: string) {
    return this.memory.getProjectMemory(projectId, type);
  }

  @Post('by-project/:projectId')
  setProject(@Param('projectId') projectId: string, @Body() body: CreateMemoryDto) {
    return this.memory.setProjectMemory(projectId, body);
  }
}
