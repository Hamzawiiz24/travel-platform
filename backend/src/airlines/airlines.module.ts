import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Airline, AirlineSchema } from './schemas/airline.schema';
import { AirlinesService } from './airlines.service';
import { AirlinesController } from './airlines.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    // Registers the Airline model -> creates the "airlines" collection in Atlas
    MongooseModule.forFeature([{ name: Airline.name, schema: AirlineSchema }]),
    // Gives AirlinesService access to AuditService
    AuditModule,
  ],
  controllers: [AirlinesController],
  providers: [AirlinesService],
  // Flights module (next) will need the service (ownership check) and the Airline model
  exports: [AirlinesService, MongooseModule],
})
export class AirlinesModule {}