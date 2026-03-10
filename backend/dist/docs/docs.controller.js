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
exports.DocsController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const imeludocx_service_1 = require("./imeludocx.service");
const projects_service_1 = require("../projects/projects.service");
let DocsController = class DocsController {
    constructor(prisma, imeluDocx, projects) {
        this.prisma = prisma;
        this.imeluDocx = imeluDocx;
        this.projects = projects;
    }
    async listDocs(projectId, category) {
        await this.projects.findOneOrFail(projectId);
        const whereClause = { projectId };
        if (category)
            whereClause.category = category;
        return this.prisma.docPage.findMany({
            where: whereClause,
            orderBy: { docPath: 'asc' },
            select: { id: true, docPath: true, sourceFile: true, category: true, contentHash: true, updatedAt: true },
        });
    }
    async getDocsStatus(projectId, category) {
        return this.imeluDocx.getDocsStatus(projectId, category);
    }
    async getDocByPath(projectId, docPath) {
        if (!docPath)
            return null;
        const doc = await this.prisma.docPage.findUnique({
            where: { projectId_docPath: { projectId, docPath } },
        });
        return doc ?? null;
    }
    async getDocById(projectId, docId) {
        const doc = await this.prisma.docPage.findFirst({
            where: { id: docId, projectId },
        });
        if (!doc)
            throw new common_1.NotFoundException('Doc page not found');
        return doc;
    }
    generate(projectId, force, category) {
        return this.imeluDocx.generateDocs(projectId, {
            force: force === 'true',
            category: category || undefined,
        });
    }
};
exports.DocsController = DocsController;
__decorate([
    (0, common_1.Get)(':id/docs'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], DocsController.prototype, "listDocs", null);
__decorate([
    (0, common_1.Get)(':id/docs/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], DocsController.prototype, "getDocsStatus", null);
__decorate([
    (0, common_1.Get)(':id/docs/by-path'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('path')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], DocsController.prototype, "getDocByPath", null);
__decorate([
    (0, common_1.Get)(':id/docs/:docId'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('docId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], DocsController.prototype, "getDocById", null);
__decorate([
    (0, common_1.Post)(':id/docs/generate'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('force')),
    __param(2, (0, common_1.Query)('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], DocsController.prototype, "generate", null);
exports.DocsController = DocsController = __decorate([
    (0, common_1.Controller)('projects'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        imeludocx_service_1.ImeluDocxService,
        projects_service_1.ProjectsService])
], DocsController);
//# sourceMappingURL=docs.controller.js.map