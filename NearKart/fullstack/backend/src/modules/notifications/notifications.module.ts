import { Module } from '@nestjs/common';
import { FirebaseAdminService } from './firebase-admin.service';
import { NotificationsService } from './notifications.service';
import { PushNotificationsController } from './push-notifications.controller';
import { PushNotificationsService } from './push-notifications.service';

@Module({
  controllers: [PushNotificationsController],
  providers: [NotificationsService, FirebaseAdminService, PushNotificationsService],
  exports: [NotificationsService, FirebaseAdminService, PushNotificationsService],
})
export class NotificationsModule {}
