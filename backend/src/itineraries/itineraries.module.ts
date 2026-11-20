import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FxModule } from '../fx/fx.module';
import { ItinerariesController } from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';
import { ItineraryItemsController } from './itinerary-items.controller';
import { ItineraryItemsService } from './itinerary-items.service';
import { Activity, ActivitySchema } from './schemas/activity.schema';
import { BudgetEntry, BudgetEntrySchema } from './schemas/budget-entry.schema';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';
import { TransportCost, TransportCostSchema } from './schemas/transport-cost.schema';

// City, Country, Attraction (ReferenceDataModule), User + guards (CommonModule) and NotificationsService are global
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: Activity.name, schema: ActivitySchema },
      { name: BudgetEntry.name, schema: BudgetEntrySchema },
      { name: TransportCost.name, schema: TransportCostSchema },
    ]),
    FxModule,
  ],
  controllers: [ItinerariesController, ItineraryItemsController],
  providers: [ItinerariesService, ItineraryItemsService],
  exports: [ItinerariesService, MongooseModule], // reports/moderation needs the Itinerary model
})
export class ItinerariesModule {}
