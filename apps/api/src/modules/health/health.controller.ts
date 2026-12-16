import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../../common/decorators/auth.decorators.js';
import { PrismaService } from '../../infra/prisma.service.js';
import { RedisService } from '../../infra/redis.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  @Public()
  @SkipThrottle()
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Public()
  @SkipThrottle()
  @Get('ready')
  async ready(@Res({ passthrough: true }) res: Response) {
    const [db, cache] = await Promise.all([
      this.prisma.client.$queryRaw`SELECT 1`.then(() => 'up', () => 'down'),
      this.redis.client.ping().then(() => 'up', () => 'down'),
    ]);
    const ok = db === 'up' && cache === 'up';
    if (!ok) res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: ok ? 'ok' : 'degraded', checks: { database: db, redis: cache } };
  }
}
