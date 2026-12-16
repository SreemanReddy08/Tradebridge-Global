import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ENV, type Env } from './config/env.js';
import { AuthGuard } from './common/guards/auth.guard.js';
import { CsrfGuard } from './common/guards/csrf.guard.js';
import { OrgPermissionsGuard } from './common/guards/org-permissions.guard.js';
import { PlatformPermissionsGuard, ReauthGuard } from './common/guards/platform-permissions.guard.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { EnvelopeInterceptor } from './common/interceptors/envelope.interceptor.js';
import { InfraModule } from './infra/infra.module.js';
import { RedisThrottlerStorage } from './infra/throttler-redis.storage.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { OrganizationsModule } from './modules/organizations/organizations.module.js';

@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        ThrottlerModule.forRootAsync({
          inject: [RedisThrottlerStorage],
          useFactory: (storage: RedisThrottlerStorage) => ({
            throttlers: [{ name: 'default', ttl: 60_000, limit: env.THROTTLE_LIMIT_PER_MINUTE }],
            storage,
          }),
        }),
        InfraModule,
        AuditModule,
        NotificationsModule,
        AuthModule,
        OrganizationsModule,
        AdminModule,
        CatalogModule,
        HealthModule,
      ],
      providers: [
        { provide: ENV, useValue: env },
        // Guard order matters: rate limit → CSRF → authenticate → tenant RBAC → platform RBAC → step-up.
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: CsrfGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: OrgPermissionsGuard },
        { provide: APP_GUARD, useClass: PlatformPermissionsGuard },
        { provide: APP_GUARD, useClass: ReauthGuard },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
      ],
      exports: [ENV],
    };
  }
}
