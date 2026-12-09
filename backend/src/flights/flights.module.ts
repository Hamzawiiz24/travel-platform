import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Flight, FlightSchema } from './schemas/flight.schema';
import { FlightsService } from './flights.service';
import { FlightsController } from './flights.controller';
import { AirlinesModule } from '../airlines/airlines.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { FlightBooking, FlightBookingSchema } from '../flight-bookings/schemas/flight-booking.schema';
import { MyFlightsService } from './my-flights.service';
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      // read-only use: find passengers to notify on schedule change (FLT-05)
      { name: FlightBooking.name, schema: FlightBookingSchema },
    ]),
    NotificationsModule,
    // Gives AirlinesService (ownership check) and the Airline model
    AirlinesModule,
    // Airport model comes from the @Global() ReferenceDataModule - no import needed
  ],
  controllers: [FlightsController],
   providers: [MyFlightsService, FlightsService],
  // Bookings need the Flight model; Person 4 needs FlightsService.search(dto)
  exports: [FlightsService, MongooseModule],
})
export class FlightsModule {}

