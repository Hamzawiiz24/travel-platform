import { Module } from '@nestjs/common';
import { HotelsModule } from '../hotels/hotels.module';
import { PaymentsModule } from '../payments/payments.module';
import { HotelBookingsController } from './hotel-bookings.controller';
import { HotelBookingsService } from './hotel-bookings.service';

@Module({
  imports: [
    HotelsModule, // Hotel, Room, RoomNight and HotelBooking models
    PaymentsModule, // register as the 'hotel' provider + refunds
    // NotificationsService and the User model come from global modules
  ],
  controllers: [HotelBookingsController],
  providers: [HotelBookingsService],
  exports: [HotelBookingsService],
})
export class HotelBookingsModule {}
