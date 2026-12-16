import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

export * from './generated/prisma/client.js';

export interface CreateClientOptions {
  connectionString: string;
  /** Max pool size per process. Keep (tasks × max) below RDS Proxy / PgBouncer limits. */
  max?: number;
}

export function createPrismaClient({ connectionString, max = 10 }: CreateClientOptions): PrismaClient {
  const adapter = new PrismaPg({ connectionString, max });
  return new PrismaClient({ adapter });
}
