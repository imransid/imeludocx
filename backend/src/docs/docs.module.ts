import { Module } from '@nestjs/common';
import { DocsController } from './docs.controller';
import { DocsByPathController } from './docs-by-path.controller';
import { ImeluDocxService } from './imeludocx.service';
import { OllamaService } from './ollama.service';
import { ProjectsModule } from '../projects/projects.module';
import { MemoryModule } from '../memory/memory.module';
import { ImprovementModule } from '../improvement/improvement.module';

@Module({
  imports: [ProjectsModule, MemoryModule, ImprovementModule],
  controllers: [DocsController, DocsByPathController],
  providers: [ImeluDocxService, OllamaService],
  exports: [ImeluDocxService],
})
export class DocsModule {}
