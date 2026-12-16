import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createPrismaClient, type PrismaClient } from '@tradebridge/database';
import { ENV, type Env } from '../config/env.js';

/** Thin holder so the client participates in Nest's lifecycle. */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Inject(ENV) env: Env) {
    this.client = createPrismaClient({ connectionString: env.DATABASE_URL, max: env.DATABASE_POOL_MAX });
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
