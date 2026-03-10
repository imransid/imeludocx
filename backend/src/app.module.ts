import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { DocsModule } from './docs/docs.module';
import { MemoryModule } from './memory/memory.module';
import { ImprovementModule } from './improvement/improvement.module';
import { HealthController } from './common/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    ProjectsModule,
    DocsModule,
    MemoryModule,
    ImprovementModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
