import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StudyMaterialsStorageService } from '../academic/study-materials-storage.service';
import { LmsController } from './lms.controller';
import { LmsService } from './lms.service';

@Module({
  imports: [PrismaModule],
  controllers: [LmsController],
  providers: [LmsService, StudyMaterialsStorageService],
  exports: [LmsService],
})
export class LmsModule {}
