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
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let MemoryService = class MemoryService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getGlobalMemory(type) {
        return this.prisma.memory.findMany({
            where: { projectId: null, ...(type && { type }) },
            orderBy: { updatedAt: 'desc' },
        });
    }
    async getProjectMemory(projectId, type) {
        return this.prisma.memory.findMany({
            where: { projectId, ...(type && { type }) },
            orderBy: { updatedAt: 'desc' },
        });
    }
    async setGlobalMemory(dto) {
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
    async setProjectMemory(projectId, dto) {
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
    async getContextForProject(projectId) {
        const [global, project] = await Promise.all([
            this.prisma.memory.findMany({ where: { projectId: null } }),
            this.prisma.memory.findMany({ where: { projectId } }),
        ]);
        return [...global, ...project].map((m) => ({ key: m.key, value: m.value, type: m.type }));
    }
};
exports.MemoryService = MemoryService;
exports.MemoryService = MemoryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MemoryService);
//# sourceMappingURL=memory.service.js.map