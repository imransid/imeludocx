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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImprovementController = void 0;
const common_1 = require("@nestjs/common");
const improvement_service_1 = require("./improvement.service");
const improvement_job_service_1 = require("./improvement-job.service");
const memory_service_1 = require("../memory/memory.service");
let ImprovementController = class ImprovementController {
    constructor(improvement, job, memory) {
        this.improvement = improvement;
        this.job = job;
        this.memory = memory;
    }
    create(body) {
        return this.improvement.log(body);
    }
    list(projectId, limit) {
        return this.improvement.list(projectId, limit ? parseInt(limit, 10) : undefined);
    }
    async feedback(body) {
        const { preference, key = 'doc_preference', projectId } = body;
        if (!preference || typeof preference !== 'string' || !preference.trim()) {
            return { ok: false, message: 'preference is required' };
        }
        const trimmed = preference.trim();
        if (projectId) {
            await this.memory.setProjectMemory(projectId, { key, value: trimmed, type: 'preference' });
        }
        else {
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
    async dailyRun() {
        return this.job.runDailyImprovement();
    }
};
exports.ImprovementController = ImprovementController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ImprovementController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('projectId')),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ImprovementController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('feedback'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ImprovementController.prototype, "feedback", null);
__decorate([
    (0, common_1.Post)('daily-run'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ImprovementController.prototype, "dailyRun", null);
exports.ImprovementController = ImprovementController = __decorate([
    (0, common_1.Controller)('improvement-log'),
    __metadata("design:paramtypes", [improvement_service_1.ImprovementService,
        improvement_job_service_1.ImprovementJobService,
        memory_service_1.MemoryService])
], ImprovementController);
//# sourceMappingURL=improvement.controller.js.map