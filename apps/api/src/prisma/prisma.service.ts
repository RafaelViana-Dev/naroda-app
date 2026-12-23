import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  public dbConnected = false;

  async onModuleInit(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      this.logger.warn(
        'DATABASE_URL não configurada — operando com catálogo PT-BR embutido (@naroda/shared).',
      );
      return;
    }

    try {
      await Promise.race([
        this.$connect(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Timeout conectando ao PostgreSQL (2s)')), 2000),
        ),
      ]);
      this.dbConnected = true;
      this.logger.log('Conectado ao PostgreSQL via Prisma ORM.');
    } catch (error) {
      this.dbConnected = false;
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `PostgreSQL indisponível (${msg}). Usando fallback seguro com catálogo embutido (@naroda/shared).`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.dbConnected) {
      await this.$disconnect().catch(() => undefined);
    }
  }
}
