import { Worker, type Job } from 'bullmq';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { render } from './templates.js';

/**
 * Background worker (BullMQ). Phase 1 processes the `notifications` queue (email).
 * Retries use exponential backoff configured by the producer; jobs that exhaust their
 * attempts stay in the failed set (dead-letter) for inspection and replay.
 *
 * Development adapter: SMTP to Mailpit (http://localhost:8025). In production set SMTP_URL to
 * Amazon SES SMTP credentials from Secrets Manager.
 */
const env = z
  .object({
    REDIS_URL: z.string().url().default('redis://localhost:6379'),
    SMTP_URL: z.string().default('smtp://localhost:1025'),
    EMAIL_FROM: z.string().default('TradeBridge Global <no-reply@tradebridge.local>'),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
  })
  .parse(process.env);

const jobSchema = z.object({ template: z.string(), to: z.string().email(), data: z.record(z.string(), z.string()) });

const transport = nodemailer.createTransport(env.SMTP_URL);
const redis = new URL(env.REDIS_URL);
const connection = { host: redis.hostname, port: Number(redis.port || 6379), password: redis.password || undefined, tls: redis.protocol === 'rediss:' ? {} : undefined };

const log = (level: string, msg: string, extra: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ level, msg, time: new Date().toISOString(), service: 'worker', ...extra }));

const worker = new Worker(
  'notifications',
  async (job: Job) => {
    const payload = jobSchema.parse(job.data);
    const email = render(payload.template, payload.data);
    await transport.sendMail({ from: env.EMAIL_FROM, to: payload.to, subject: email.subject, text: email.text, html: email.html });
    // Never log recipient addresses or links in full (they can contain tokens).
    log('info', 'email sent', { jobId: job.id, template: payload.template, attempt: job.attemptsMade + 1 });
  },
  { connection, concurrency: env.WORKER_CONCURRENCY },
);

worker.on('failed', (job, err) => log('error', 'job failed', { jobId: job?.id, name: job?.name, attempts: job?.attemptsMade, error: err.message }));
worker.on('ready', () => log('info', 'worker ready', { queue: 'notifications' }));

const shutdown = async () => {
  log('info', 'shutting down');
  await worker.close();
  transport.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
