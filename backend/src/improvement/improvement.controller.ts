import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ImprovementService, CreateLogDto } from './improvement.service';
import { ImprovementJobService } from './improvement-job.service';
import { MemoryService } from '../memory/memory.service';

/** Body for POST /improvement-log/feedback – train the agent with a preference that will be used in future doc generation. */
export type FeedbackDto = {
  preference: string;
  key?: string;
  projectId?: string;
};

@Controller('improvement-log')
export class ImprovementController {
  constructor(
    private readonly improvement: ImprovementService,
    private readonly job: ImprovementJobService,
    private readonly memory: MemoryService,
  ) {}

  @Post()
  create(@Body() body: CreateLogDto) {
    return this.improvement.log(body);
  }

  @Get()
  list(@Query('projectId') projectId?: string, @Query('limit') limit?: string) {
    return this.improvement.list(projectId, limit ? parseInt(limit, 10) : undefined);
  }

  /**
   * Train the agent: store a preference in memory so future doc generation follows it.
   * The agent uses memory day-by-day; this feeds it immediately and is also picked up by the daily improvement run.
   */
  @Post('feedback')
  async feedback(@Body() body: FeedbackDto) {
    const { preference, key = 'doc_preference', projectId } = body;
    if (!preference || typeof preference !== 'string' || !preference.trim()) {
      return { ok: false, message: 'preference is required' };
    }
    const trimmed = preference.trim();
    if (projectId) {
      await this.memory.setProjectMemory(projectId, { key, value: trimmed, type: 'preference' });
    } else {
      await this.memory.setGlobalMemory({ key, value: trimmed, type: 'preference' });
    }
    await this.improvement.log({
      projectId: projectId ?? undefined,
      action: 'user_feedback',
      details: { key, preference: trimmed, projectId: projectId ?? null },
    });
    return {
      ok: true,
      message: 'Preference saved. The agent will use it in future doc generation.',
      key,
      scope: projectId ? 'project' : 'global',
    };
  }

  @Post('daily-run')
  async dailyRun() {
    return this.job.runDailyImprovement();
  }
}
