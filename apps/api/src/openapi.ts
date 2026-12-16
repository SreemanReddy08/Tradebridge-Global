import { writeFileSync } from 'node:fs';
import { loadEnv } from './config/env.js';
import { buildOpenApi, createApp } from './app.factory.js';

/** Writes the OpenAPI document to documentation/api/openapi.json. */
const env = loadEnv();
const app = await createApp({ ...env, SWAGGER_ENABLED: false });
await app.init();
writeFileSync(new URL('../../../documentation/api/openapi.json', import.meta.url), JSON.stringify(buildOpenApi(app), null, 2));
await app.close();
process.exit(0);
