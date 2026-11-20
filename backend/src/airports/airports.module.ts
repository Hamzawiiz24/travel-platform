import { Module } from '@nestjs/common';
import { AirportsController } from './airports.controller';
import { AirportsService } from './airports.service';

// The Airport model comes from the @Global() ReferenceDataModule (no second schema)
@Module({
  controllers: [AirportsController],
  providers: [AirportsService],
})
export class AirportsModule {}
