import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Airline, AirlineSchema } from './schemas/airline.schema';
import { AirlinesService } from './airlines.service';
import { AirlinesController } from './airlines.controller';
import { AuditModule } from '../audit/audit.module';
import { UploadsModule } from '../uploads/uploads.module';

@Module({
  imports: [
    // Registers the Airline model -> creates the "airlines" collection in Atlas
    MongooseModule.forFeature([{ name: Airline.name, schema: AirlineSchema }]),
    // Gives AirlinesService access to AuditService
    AuditModule,
    // GEN-08: logo upload (FLT-01)
    UploadsModule,
  ],
  controllers: [AirlinesController],
  providers: [AirlinesService],
  // Flights module needs the service (ownership check) and the Airline model
  exports: [AirlinesService, MongooseModule],
})
export class AirlinesModule {}