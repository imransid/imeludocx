import { Module } from '@nestjs/common';
import { ImprovementController } from './improvement.controller';
import { ImprovementService } from './improvement.service';
import { ImprovementJobService } from './improvement-job.service';
import { MemoryModule } from '../memory/memory.module';

@Module({
  imports: [MemoryModule],
  controllers: [ImprovementController],
  providers: [ImprovementService, ImprovementJobService],
  exports: [ImprovementService],
})
export class ImprovementModule {}
