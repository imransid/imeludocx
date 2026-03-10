"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImprovementModule = void 0;
const common_1 = require("@nestjs/common");
const improvement_controller_1 = require("./improvement.controller");
const improvement_service_1 = require("./improvement.service");
const improvement_job_service_1 = require("./improvement-job.service");
const memory_module_1 = require("../memory/memory.module");
let ImprovementModule = class ImprovementModule {
};
exports.ImprovementModule = ImprovementModule;
exports.ImprovementModule = ImprovementModule = __decorate([
    (0, common_1.Module)({
        imports: [memory_module_1.MemoryModule],
        controllers: [improvement_controller_1.ImprovementController],
        providers: [improvement_service_1.ImprovementService, improvement_job_service_1.ImprovementJobService],
        exports: [improvement_service_1.ImprovementService],
    })
], ImprovementModule);
//# sourceMappingURL=improvement.module.js.map