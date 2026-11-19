import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Flight, FlightSchema } from './schemas/flight.schema';
import { FlightsService } from './flights.service';
import { FlightsController } from './flights.controller';
import { AirlinesModule } from '../airlines/airlines.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Flight.name, schema: FlightSchema }]),
    // Gives AirlinesService (ownership check) and the Airline model
    AirlinesModule,
    // Airport model comes from the @Global() ReferenceDataModule - no import needed
  ],
  controllers: [FlightsController],
  providers: [FlightsService],
  // Bookings need the Flight model; Person 4 needs FlightsService.search(dto)
  exports: [FlightsService, MongooseModule],
})
export class FlightsModule {}
