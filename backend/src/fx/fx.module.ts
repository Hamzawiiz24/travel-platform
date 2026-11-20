import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FxController } from './fx.controller';
import { FxService } from './fx.service';
import { ExchangeRate, ExchangeRateSchema } from './schemas/exchange-rate.schema';

// ReferenceDataService (supported currencies) and ConfigService are global - no import needed
@Module({
  imports: [HttpModule, MongooseModule.forFeature([{ name: ExchangeRate.name, schema: ExchangeRateSchema }])],
  controllers: [FxController],
  providers: [FxService],
  exports: [FxService], // the itineraries module uses it for the budget summary
})
export class FxModule {}
