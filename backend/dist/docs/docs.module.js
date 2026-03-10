"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocsModule = void 0;
const common_1 = require("@nestjs/common");
const docs_controller_1 = require("./docs.controller");
const docs_by_path_controller_1 = require("./docs-by-path.controller");
const imeludocx_service_1 = require("./imeludocx.service");
const ollama_service_1 = require("./ollama.service");
const projects_module_1 = require("../projects/projects.module");
const memory_module_1 = require("../memory/memory.module");
const improvement_module_1 = require("../improvement/improvement.module");
let DocsModule = class DocsModule {
};
exports.DocsModule = DocsModule;
exports.DocsModule = DocsModule = __decorate([
    (0, common_1.Module)({
        imports: [projects_module_1.ProjectsModule, memory_module_1.MemoryModule, improvement_module_1.ImprovementModule],
        controllers: [docs_controller_1.DocsController, docs_by_path_controller_1.DocsByPathController],
        providers: [imeludocx_service_1.ImeluDocxService, ollama_service_1.OllamaService],
        exports: [imeludocx_service_1.ImeluDocxService],
    })
], DocsModule);
//# sourceMappingURL=docs.module.js.map