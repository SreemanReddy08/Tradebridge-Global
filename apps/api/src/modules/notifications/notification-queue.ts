import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { ENV, type Env } from '../../config/env.js';

export const NOTIFICATIONS_QUEUE = 'notifications';

export interface EmailJob {
  template: 'invitation' | 'welcome' | 'security-alert';
  to: string;
  data: Record<string, string>;
}

export abstract class NotificationQueue {
  abstract enqueueEmail(job: EmailJob): Promise<void>;
}

/**
 * Producer side of the async notification pipeline (consumed by apps/worker).
 * Retries with exponential backoff; failed jobs are retained as a dead-letter set.
 */
@Injectable()
export class BullNotificationQueue extends NotificationQueue implements OnModuleDestroy {
  private readonly queue: Queue;

  constructor(@Inject(ENV) env: Env) {
    super();
    const url = new URL(env.REDIS_URL);
    this.queue = new Queue(NOTIFICATIONS_QUEUE, {
      connection: { host: url.hostname, port: Number(url.port || 6379), password: url.password || undefined, tls: url.protocol === 'rediss:' ? {} : undefined },
      defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: false },
    });
  }

  async enqueueEmail(job: EmailJob): Promise<void> {
    await this.queue.add(`email:${job.template}`, job);
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }
}
