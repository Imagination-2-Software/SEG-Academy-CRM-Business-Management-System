import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';
import * as fs from 'node:fs';
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthService } from './health.service';
import { TestAccessController } from './test-access.controller';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AuditModule } from './audit/audit.module';
import { RolesModule } from './roles/roles.module';
import { UsersModule } from './users/users.module';
import { StudentsModule } from './students/students.module';
import { AcademicModule } from './academic/academic.module';
import { LmsModule } from './lms/lms.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrganizationModule } from './organization/organization.module';
import { TasksModule } from './tasks/tasks.module';
import { BillingModule } from './billing/billing.module';
import { ReportsModule } from './reports/reports.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { StudentPortalModule } from './student-portal/student-portal.module';
import { EmployeePortalModule } from './employee-portal/employee-portal.module';
import { HrModule } from './hr/hr.module';
import { PayrollModule } from './payroll/payroll.module';
import { FacultyModule } from './faculty/faculty.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { PermissionsGuard } from './auth/guards/permissions.guard';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { RequestLoggingInterceptor } from './common/interceptors/request-logging.interceptor';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { validateEnvironment } from './common/config/env.validation';
import { RateLimiterGuard } from './common/rate-limiting/rate-limiter.guard';
import { RateLimiterStorageService } from './common/rate-limiting/rate-limiter-storage.service';

import { existsSync } from 'fs';

const localEnvCandidates = [
  resolve(__dirname, '../../../.env.local'),
  resolve(__dirname, '../../../../.env.local'),
  resolve(process.cwd(), '.env.local'),
  resolve(process.cwd(), '../../.env.local'),
];
const prodEnvCandidates = [
  resolve(__dirname, '../../../.env'),
  resolve(__dirname, '../../../../.env'),
];
const existingLocalEnv = localEnvCandidates.find((p) => existsSync(p));
if (existingLocalEnv && process.env.NODE_ENV !== 'production') {
  // Ensure staging .env.local overrides any pre-loaded process.env values in non-production
  require('dotenv').config({ path: existingLocalEnv, override: true });
}
const resolvedEnvFiles = existingLocalEnv
  ? [existingLocalEnv]
  : prodEnvCandidates.filter((p) => existsSync(p));
const storagePlaceholderRe = /\[YOUR-|placeholder|changeme|example\.com/i;
for (const key of ['STORAGE_ENDPOINT', 'STORAGE_SECRET_KEY'] as const) {
  if (process.env[key] && storagePlaceholderRe.test(process.env[key]!)) {
    delete process.env[key];
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvVars: true,
      envFilePath: resolvedEnvFiles,
      validate: validateEnvironment,
    }),
    PrismaModule,
    AuditModule,
    AuthModule,
    RolesModule,
    UsersModule,
    StudentsModule,
    AcademicModule,
    LmsModule,
    NotificationsModule,
    OrganizationModule,
    TasksModule,
    BillingModule,
    ReportsModule,
    DashboardModule,
    StudentPortalModule,
    EmployeePortalModule,
    HrModule,
    PayrollModule,
    FacultyModule,
  ],
  controllers:
    process.env.NODE_ENV === 'production'
      ? [AppController]
      : [AppController, TestAccessController],
  providers: [
    AppService,
    HealthService,
    RateLimiterStorageService,
    // Global Exception Filter: Centralized, secure error serialization
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    // Global Response Interceptor: Standard API envelope wrapping with correlation ID
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    // Global Request Logging Interceptor: Structured HTTP tracing with correlation ID
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestLoggingInterceptor,
    },
    // Global Guard 0: Rate Limiter Guard (Throttling & brute-force protection)
    {
      provide: APP_GUARD,
      useClass: RateLimiterGuard,
    },
    // Global Guard 1: Enforces authentication across all routes (bypassed only by @Public())
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // Global Guard 2: Enforces role authorization if @Roles() is present
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    // Global Guard 3: Enforces permission authorization if @Permissions() is present
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Apply correlation ID middleware to all incoming routes
    consumer.apply(CorrelationIdMiddleware).forRoutes('{*path}');
  }
}
