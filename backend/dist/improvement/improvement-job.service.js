"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ImprovementJobService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImprovementJobService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const improvement_service_1 = require("./improvement.service");
const memory_service_1 = require("../memory/memory.service");
let ImprovementJobService = ImprovementJobService_1 = class ImprovementJobService {
    constructor(prisma, improvement, memory) {
        this.prisma = prisma;
        this.improvement = improvement;
        this.memory = memory;
        this.logger = new common_1.Logger(ImprovementJobService_1.name);
    }
    async runDailyImprovement() {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recent = await this.prisma.improvementLog.findMany({
            where: { createdAt: { gte: since } },
            orderBy: { createdAt: 'desc' },
        });
        const docGenerated = recent.filter((r) => r.action === 'doc_generated');
        const feedback = recent.filter((r) => r.action === 'feedback_applied' || r.action === 'user_feedback');
        let applied = 0;
        let learned = 0;
        for (const fb of feedback) {
            try {
                const detail = fb.details;
                const preference = detail?.preference;
                if (preference) {
                    const key = detail?.key || 'doc_style_preference';
                    await this.memory.setGlobalMemory({
                        key,
                        value: preference,
                        type: 'preference',
                    });
                    applied++;
                }
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                this.logger.warn(`Failed to apply feedback ${fb.id}: ${msg}`);
            }
        }
        const totalErrors = docGenerated.reduce((sum, r) => {
            const d = r.details;
            const n = Array.isArray(d?.errors) ? d.errors.length : 0;
            return sum + n;
        }, 0);
        const runsWithErrors = docGenerated.filter((r) => {
            const d = r.details;
            return Array.isArray(d?.errors) && d.errors.length > 0;
        }).length;
        const existing = await this.memory.getGlobalMemory('preference');
        const hasContextHint = existing.some((m) => m.key === 'doc_context_hint' ||
            (m.value && /shorter|context|truncat/i.test(m.value)));
        if (!hasContextHint &&
            runsWithErrors >= 2 &&
            totalErrors >= 3) {
            try {
                await this.memory.setGlobalMemory({
                    key: 'doc_context_hint',
                    value: 'When generating docs, prefer concise code snippets and shorter examples to avoid exceeding the model context limit.',
                    type: 'preference',
                });
                learned++;
                this.logger.log('Daily improvement: added doc_context_hint from recent doc_generated errors');
            }
            catch (err) {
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
};
exports.ImprovementJobService = ImprovementJobService;
exports.ImprovementJobService = ImprovementJobService = ImprovementJobService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        improvement_service_1.ImprovementService,
        memory_service_1.MemoryService])
], ImprovementJobService);
//# sourceMappingURL=improvement-job.service.js.map