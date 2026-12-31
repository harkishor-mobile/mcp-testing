import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { OwnerBookingsController } from './owner-bookings.controller';

@Module({
  imports: [PaymentsModule, NotificationsModule],
  controllers: [BookingsController, OwnerBookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
