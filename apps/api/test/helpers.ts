import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { generate } from 'otplib';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.factory.js';
import { loadEnv, type Env } from '../src/config/env.js';
import { NotificationQueue, type EmailJob } from '../src/modules/notifications/notification-queue.js';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
process.env.AUTH_THROTTLE_LIMIT_PER_MINUTE = '1000';

export class CapturingQueue extends NotificationQueue {
  readonly sent: EmailJob[] = [];
  async enqueueEmail(job: EmailJob): Promise<void> {
    this.sent.push(job);
  }
}

export interface TestApp {
  app: NestExpressApplication;
  env: Env;
  queue: CapturingQueue;
}

export async function createTestApp(overrides: Partial<Record<string, string>> = {}): Promise<TestApp> {
  const env = loadEnv({ ...process.env, NODE_ENV: 'test', DATABASE_URL: process.env.TEST_DATABASE_URL, SWAGGER_ENABLED: 'false', THROTTLE_LIMIT_PER_MINUTE: '100000', ...overrides });
  const { Test } = await import('@nestjs/testing');
  const queue = new CapturingQueue();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.forRoot(env)] })
    .overrideProvider(NotificationQueue)
    .useValue(queue)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false, logger: ['error'] });
  await configureApp(app, env);
  await app.init();
  void NestFactory;
  // Isolate rate-limit counters between runs.
  const { RedisService } = await import('../src/infra/redis.service.js');
  const redis = app.get(RedisService).client;
  const keys = await redis.keys('throttle:*');
  if (keys.length) await redis.del(...keys);
  return { app, env, queue };
}

let counter = 0;
export function uniqueEmail(prefix = 'user'): string {
  counter += 1;
  return `${prefix}.${Date.now().toString(36)}.${counter}@example.test`;
}

/** A cookie-jar style agent that fetches a CSRF token and sends it on unsafe requests. */
export class Client {
  readonly agent: ReturnType<typeof request.agent>;
  private csrf = '';

  constructor(private readonly t: TestApp) {
    this.agent = request.agent(t.app.getHttpServer());
  }

  async init(): Promise<this> {
    const res = await this.agent.get('/api/v1/auth/csrf').expect(200);
    this.csrf = res.body.data.csrfToken;
    return this;
  }

  get(path: string) {
    return this.agent.get(`/api/v1${path}`);
  }
  post(path: string, body?: object) {
    return this.agent.post(`/api/v1${path}`).set('x-csrf-token', this.csrf).send(body ?? {});
  }
  patch(path: string, body?: object) {
    return this.agent.patch(`/api/v1${path}`).set('x-csrf-token', this.csrf).send(body ?? {});
  }
  delete(path: string) {
    return this.agent.delete(`/api/v1${path}`).set('x-csrf-token', this.csrf);
  }
}

export const PASSWORD = 'a-very-secure-passphrase-42';

export async function registerUser(
  t: TestApp,
  opts: { email?: string; capabilities?: ('BUYER' | 'SELLER')[]; country?: string; legalName?: string } = {},
) {
  const client = await new Client(t).init();
  const email = opts.email ?? uniqueEmail();
  const res = await client.post('/auth/register', {
    fullName: 'Test User',
    email,
    password: PASSWORD,
    organization: {
      legalName: opts.legalName ?? `Test Org ${email}`,
      countryCode: opts.country ?? 'US',
      capabilities: opts.capabilities ?? ['BUYER'],
      businessTypes: opts.capabilities?.includes('SELLER') ? ['MANUFACTURER'] : ['INTERNATIONAL_BUYER'],
    },
    acceptTerms: true,
  });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  const orgs = await client.get('/organizations').expect(200);
  return { client, email, user: res.body.data.user, orgId: orgs.body.data[0].id as string };
}

export function cookieValue(res: request.Response, name: string): string | undefined {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const c = raw?.find((v) => v.startsWith(`${name}=`));
  return c?.split(';')[0]?.slice(name.length + 1);
}

export async function totp(secret: string): Promise<string> {
  return generate({ secret });
}
