import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import type { ValidatedEnv } from '../config/env.validation';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly isConfigured: boolean;

  constructor(configService: ConfigService<ValidatedEnv, true>) {
    const databaseUrl = configService.get('DATABASE_URL', { infer: true });
    if (!databaseUrl) {
      // Allow offline unit/E2E tests (NODE_ENV=test) without a live database URL.
      // Runtime environments (development/production) fail fast in env.validation.ts.
      const fallbackAdapter = new PrismaPg({ connectionString: 'postgresql://unconfigured:unconfigured@127.0.0.1:1/unconfigured' });
      super({ adapter: fallbackAdapter });
      this.isConfigured = false;
      return;
    }

    const adapter = new PrismaPg({ connectionString: databaseUrl });
    super({ adapter });
    this.isConfigured = true;
  }

  async onModuleInit(): Promise<void> {
    if (!this.isConfigured) {
      this.logger.warn('DATABASE_URL not set (test mode); skipping Prisma $connect.');
      return;
    }

    try {
      await this.$connect();
      this.logger.log('Connected to Neon PostgreSQL via pooled adapter.');
    } catch {
      // Never log raw connection strings or credentials.
      this.logger.error('Failed to establish connection to PostgreSQL.');
      throw new Error('Database connection failed during application startup.');
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.isConfigured) {
      return;
    }

    try {
      await this.$disconnect();
      this.logger.log('Disconnected from PostgreSQL.');
    } catch {
      this.logger.warn('Error encountered while disconnecting from PostgreSQL.');
    }
  }

  async ping(): Promise<'up' | 'down' | 'unconfigured'> {
    if (!this.isConfigured) {
      return 'unconfigured';
    }

    try {
      await this.$queryRaw`SELECT 1`;
      return 'up';
    } catch {
      return 'down';
    }
  }
}
