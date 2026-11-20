import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlightBooking, FlightBookingSchema } from './schemas/flight-booking.schema';
import { FlightBookingsService } from './flight-bookings.service';
import { FlightBookingsController } from './flight-bookings.controller';
import { FlightModerationController } from './flight-moderation.controller';
import { FlightsModule } from '../flights/flights.module';
import { AirlinesModule } from '../airlines/airlines.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: FlightBooking.name, schema: FlightBookingSchema }]),
    FlightsModule, // Flight model + FlightsService
    AirlinesModule, // Airline model
    NotificationsModule, // NotificationsService.notify(...)
    PaymentsModule, // register as 'flight' provider + refunds
  ],
  controllers: [FlightBookingsController, FlightModerationController],
  providers: [FlightBookingsService],
  // Payments (next) calls the contract methods; admin/flights may read bookings
  exports: [FlightBookingsService, MongooseModule],
})
export class FlightBookingsModule {}


