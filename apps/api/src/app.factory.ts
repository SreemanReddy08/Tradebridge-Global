import 'reflect-metadata';
import { type INestApplication, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { requestIdMiddleware } from './common/middleware/request-id.middleware.js';
import type { Env } from './config/env.js';

export interface CreateAppOptions {
  /** Lets tests swap providers (e.g. the notification queue). */
  override?: (builder: { overrideProvider: (token: unknown) => { useValue: (v: unknown) => unknown } }) => void;
}

export function buildOpenApi(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('TradeBridge Global API')
    .setDescription('REST API for the TradeBridge Global B2B marketplace. Authentication uses HttpOnly cookies plus a double-submit CSRF token (GET /auth/csrf, then send X-CSRF-Token).')
    .setVersion('1.0')
    .addCookieAuth('tb_at')
    .build();
  return SwaggerModule.createDocument(app, config);
}

export async function configureApp(app: NestExpressApplication, env: Env): Promise<NestExpressApplication> {
  // Only the load balancer hop is trusted for X-Forwarded-For.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-site' },
      hsts: env.NODE_ENV === 'production' ? { maxAge: 63_072_000, includeSubDomains: true, preload: true } : false,
    }),
  );
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '256kb' });
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true, allowedHeaders: ['content-type', 'x-csrf-token', 'x-request-id'] });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableShutdownHooks();

  if (env.SWAGGER_ENABLED) {
    const doc = buildOpenApi(app);
    // Swagger UI needs its own relaxed CSP; it is disabled in production by default.
    SwaggerModule.setup('api/docs', app, doc, { jsonDocumentUrl: 'api/docs/openapi.json' });
  }
  return app;
}

export async function createApp(env: Env): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(env), {
    bufferLogs: false,
    logger: env.NODE_ENV === 'test' ? ['error', 'warn'] : undefined,
    bodyParser: false,
  });
  return configureApp(app, env);
}
