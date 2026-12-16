import { z } from 'zod';

/** Environment is validated once at boot; the process refuses to start on bad config. */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().url(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ISSUER: z.string().default('tradebridge-api'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().default(30),
  MFA_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'MFA_ENCRYPTION_KEY must be 32 bytes, base64 encoded'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:3001')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  WEB_APP_URL: z.string().url().default('http://localhost:3000'),
  LOGIN_MAX_FAILURES: z.coerce.number().int().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().default(15),
  REAUTH_WINDOW_MINUTES: z.coerce.number().int().default(10),
  THROTTLE_LIMIT_PER_MINUTE: z.coerce.number().int().default(300),
  SWAGGER_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
});

export type Env = z.infer<typeof schema>;

/**
 * In AWS the RDS-managed secret (JSON {username,password}) is injected as DATABASE_SECRET and
 * the RDS Proxy endpoint as DATABASE_HOST; build a TLS connection string from them so the
 * password never appears in task definitions or Terraform state.
 */
function resolveDatabaseUrl(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  if (source.DATABASE_URL || !source.DATABASE_SECRET || !source.DATABASE_HOST) return source;
  const secret = JSON.parse(source.DATABASE_SECRET) as { username: string; password: string };
  const db = source.DATABASE_NAME ?? 'tradebridge';
  const url = `postgresql://${encodeURIComponent(secret.username)}:${encodeURIComponent(secret.password)}@${source.DATABASE_HOST}:5432/${db}?sslmode=require`;
  return { ...source, DATABASE_URL: url };
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(resolveDatabaseUrl(source));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  if (parsed.data.NODE_ENV === 'production' && !parsed.data.COOKIE_SECURE) {
    throw new Error('COOKIE_SECURE must be true in production');
  }
  return parsed.data;
}

export const ENV = Symbol('ENV');
