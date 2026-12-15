import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { HrController } from './hr.controller';
import { HrService } from './hr.service';
import { HrAccountRequestsController } from './hr-account-requests.controller';
import { HrAccountRequestsService } from './hr-account-requests.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [HrController, HrAccountRequestsController],
  providers: [HrService, HrAccountRequestsService],
  exports: [HrService, HrAccountRequestsService],
})
export class HrModule {}
