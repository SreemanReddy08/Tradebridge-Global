import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@tradebridge/database';
import { chainHash, GENESIS_HASH, redact, verifyChain, type ChainedEntry } from '@tradebridge/security/server';
import { PrismaService } from '../../infra/prisma.service.js';

type Tx = Prisma.TransactionClient | PrismaClient;

export interface AuditInput {
  action: string;
  actorUserId?: string | null;
  organizationId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

/**
 * Tamper-evident audit trail.
 *  - Written inside the business transaction, so an action and its audit entry commit together.
 *  - A transaction-scoped advisory lock serialises chain appends.
 *  - The table is append-only at the database level (trigger), and each row's hash covers
 *    the previous row's hash, so edits or deletions are detected by verify().
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(tx: Tx, input: AuditInput): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(727274)`;
    const last = await tx.auditLog.findFirst({ orderBy: { sequence: 'desc' }, select: { hash: true } });
    const prevHash = last?.hash ?? GENESIS_HASH;
    const occurredAt = new Date();
    const payload = {
      id: randomUUID(),
      occurredAt: occurredAt.toISOString(),
      actorUserId: input.actorUserId ?? null,
      organizationId: input.organizationId ?? null,
      action: input.action,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      metadata: input.metadata ? redact(input.metadata) : null,
    };
    const hash = chainHash(prevHash, payload);
    await tx.auditLog.create({
      data: {
        ...payload,
        occurredAt,
        metadata: (payload.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 400) ?? null,
        requestId: input.requestId ?? null,
        prevHash,
        hash,
      },
    });
  }

  /** Convenience for audit entries outside an existing transaction. */
  async recordStandalone(input: AuditInput): Promise<void> {
    await this.prisma.client.$transaction((tx) => this.record(tx, input));
  }

  async verify(): Promise<{ valid: boolean; checked: number; brokenAt?: string }> {
    const rows = await this.prisma.client.auditLog.findMany({ orderBy: { sequence: 'asc' } });
    const entries: ChainedEntry[] = rows.map((r) => ({
      id: r.id,
      occurredAt: r.occurredAt.toISOString(),
      actorUserId: r.actorUserId,
      organizationId: r.organizationId,
      action: r.action,
      targetType: r.targetType,
      targetId: r.targetId,
      metadata: r.metadata ?? null,
      prevHash: r.prevHash,
      hash: r.hash,
    }));
    return { ...verifyChain(entries), checked: entries.length };
  }
}
