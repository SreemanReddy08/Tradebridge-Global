import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL is only needed by commands that talk to the database (migrate, seed,
// studio). `prisma generate` must work without it, e.g. inside Docker image builds.
const url = process.env.DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  ...(url ? { datasource: { url } } : {}),
});
