import { Module } from '@nestjs/common';
import { AcademicController } from './academic.controller';
import { AcademicService } from './academic.service';
import { ClassSchedulesController } from './class-schedules.controller';
import { ClassSchedulesService } from './class-schedules.service';
import { TimetableController } from './timetable.controller';
import { TimetableService } from './timetable.service';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';
import { StudyMaterialsController } from './study-materials.controller';
import { StudyMaterialsService } from './study-materials.service';
import { StudyMaterialsStorageService } from './study-materials-storage.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [
    AcademicController,
    ClassSchedulesController,
    TimetableController,
    ExamsController,
    StudyMaterialsController,
  ],
  providers: [
    AcademicService,
    ClassSchedulesService,
    TimetableService,
    ExamsService,
    StudyMaterialsService,
    StudyMaterialsStorageService,
  ],
  exports: [
    AcademicService,
    ClassSchedulesService,
    TimetableService,
    ExamsService,
    StudyMaterialsService,
    StudyMaterialsStorageService,
  ],
})
export class AcademicModule {}
