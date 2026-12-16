import { Global, Module } from '@nestjs/common';
import { BullNotificationQueue, NotificationQueue } from './notification-queue.js';

@Global()
@Module({ providers: [{ provide: NotificationQueue, useClass: BullNotificationQueue }], exports: [NotificationQueue] })
export class NotificationsModule {}
