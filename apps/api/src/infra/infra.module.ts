import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';
import { RedisThrottlerStorage } from './throttler-redis.storage.js';

@Global()
@Module({
  providers: [PrismaService, RedisService, RedisThrottlerStorage],
  exports: [PrismaService, RedisService, RedisThrottlerStorage],
})
export class InfraModule {}
