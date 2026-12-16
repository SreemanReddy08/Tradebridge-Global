import { ConsoleLogger } from '@nestjs/common';
import { loadEnv } from './config/env.js';
import { createApp } from './app.factory.js';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await createApp(env);
  // Structured JSON logs in deployed environments (CloudWatch / OpenTelemetry collectors).
  if (env.NODE_ENV === 'production') app.useLogger(new ConsoleLogger({ json: true }));
  await app.listen(env.PORT, '0.0.0.0');
  new ConsoleLogger('Bootstrap').log(`TradeBridge API listening on :${env.PORT} (docs: /api/docs)`);
}

void bootstrap();
