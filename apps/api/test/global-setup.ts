import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import pg from 'pg';

/**
 * Resets the dedicated test database (never the dev or a production database), applies
 * migrations and seeds reference data (roles, permissions, countries).
 */
export default async function setup(): Promise<void> {
  config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !/_test(\?|$)/.test(url)) throw new Error('TEST_DATABASE_URL must point at a *_test database');
  const admin = new pg.Client({ connectionString: url.replace(/\/[^/?]+(\?|$)/, '/postgres$1') });
  await admin.connect();
  const dbName = new URL(url).pathname.slice(1);
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${dbName}"`);
  await admin.end();

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await client.end();

  const cwd = fileURLToPath(new URL('../../../packages/database', import.meta.url));
  const env = { ...process.env, DATABASE_URL: url, SEED_DEMO_PASSWORD: 'test-demo-password-1234' };
  execSync('npx prisma migrate deploy', { cwd, env, stdio: 'pipe' });
  execSync('npx tsx prisma/seed.ts', { cwd, env, stdio: 'pipe' });
}
