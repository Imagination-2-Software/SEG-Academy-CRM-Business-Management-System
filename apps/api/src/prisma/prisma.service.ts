import { Injectable, OnModuleInit, OnModuleDestroy, Logger, Optional, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@seg/database';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(@Optional() @Inject(ConfigService) configService?: ConfigService) {
    const databaseUrl = configService?.get<string>('DATABASE_URL') ?? process.env.DATABASE_URL;
    const stagingMode =
      (configService?.get<string>('STAGING_MODE') ?? process.env.STAGING_MODE) === 'true';
    if (stagingMode && databaseUrl) {
      const u = new URL(databaseUrl);
      if (u.hostname !== 'localhost' || (u.port || '5432') !== '5432' || u.pathname !== '/seg_crm_restore_test') {
        throw new Error(
          `STAGING_MODE=true safety abort: refused connection to ${u.hostname}:${u.port || '5432'}${u.pathname}`,
        );
      }
    }
    super({
      ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
      log:
        process.env.NODE_ENV === 'development'
          ? ['query', 'error', 'warn']
          : ['error'],
    });
    if (databaseUrl) {
      try {
        const u = new URL(databaseUrl);
        this.logger.log(
          `PrismaService configured for host=${u.hostname}, port=${u.port || '5432'}, user=${u.username}, db=${u.pathname.replace(/^\//, '')}`,
        );
      } catch {
        // Ignore URL parse errors here; env.validation.ts validates DATABASE_URL
      }
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log('PrismaService connected to PostgreSQL database successfully.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `PrismaService initial database connection deferred or offline (${message}). Operations will connect on demand.`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('PrismaService disconnected from database.');
  }
}
