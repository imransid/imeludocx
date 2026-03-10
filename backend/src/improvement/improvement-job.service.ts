import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ImprovementService } from './improvement.service';
import { MemoryService } from '../memory/memory.service';

/**
 * Day-by-day self-improvement: aggregate memory and improvement logs,
 * then optionally update global memory with learned preferences.
 * Run daily (cron) or on-demand via POST /improvement-log/daily-run.
 */
@Injectable()
export class ImprovementJobService {
  private readonly logger = new Logger(ImprovementJobService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly improvement: ImprovementService,
    private readonly memory: MemoryService,
  ) {}

  async runDailyImprovement(): Promise<{ applied: number; learned: number; summary: string }> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await this.prisma.improvementLog.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });

    const docGenerated = recent.filter((r) => r.action === 'doc_generated');
    const feedback = recent.filter(
      (r) => r.action === 'feedback_applied' || r.action === 'user_feedback',
    );
    let applied = 0;
    let learned = 0;

    // 1) Apply user feedback into global memory so the agent uses it in future prompts
    for (const fb of feedback) {
      try {
        const detail = fb.details as Record<string, unknown> | null;
        const preference = detail?.preference as string | undefined;
        if (preference) {
          const key = (detail?.key as string) || 'doc_style_preference';
          await this.memory.setGlobalMemory({
            key,
            value: preference,
            type: 'preference',
          });
          applied++;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Failed to apply feedback ${fb.id}: ${msg}`);
      }
    }

    // 2) Learn from doc_generated outcomes: if many errors, add a one-time hint to reduce context load
    const totalErrors = docGenerated.reduce((sum, r) => {
      const d = r.details as { errors?: unknown[] } | null;
      const n = Array.isArray(d?.errors) ? d.errors.length : 0;
      return sum + n;
    }, 0);
    const runsWithErrors = docGenerated.filter((r) => {
      const d = r.details as { errors?: unknown[] } | null;
      return Array.isArray(d?.errors) && d.errors.length > 0;
    }).length;
    const existing = await this.memory.getGlobalMemory('preference');
    const hasContextHint = existing.some(
      (m) =>
        m.key === 'doc_context_hint' ||
        (m.value && /shorter|context|truncat/i.test(m.value)),
    );
    if (
      !hasContextHint &&
      runsWithErrors >= 2 &&
      totalErrors >= 3
    ) {
      try {
        await this.memory.setGlobalMemory({
          key: 'doc_context_hint',
          value:
            'When generating docs, prefer concise code snippets and shorter examples to avoid exceeding the model context limit.',
          type: 'preference',
        });
        learned++;
        this.logger.log(
          'Daily improvement: added doc_context_hint from recent doc_generated errors',
        );
      } catch (err) {
        this.logger.warn(`Failed to set doc_context_hint: ${err}`);
      }
    }

    await this.improvement.log({
      action: 'daily_improvement_run',
      details: {
        recentLogs: recent.length,
        docGeneratedCount: docGenerated.length,
        feedbackCount: feedback.length,
        applied,
        learned,
      },
    });

    const summary = `Ran daily improvement: ${recent.length} recent logs, ${feedback.length} feedback items, ${applied} preferences applied, ${learned} learned from outcomes.`;
    return { applied, learned, summary };
  }
}
