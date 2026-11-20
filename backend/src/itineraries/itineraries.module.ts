import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlightsModule } from '../flights/flights.module';
import { FxModule } from '../fx/fx.module';
import { HotelsModule } from '../hotels/hotels.module';
import { ItinerariesController } from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';
import { ItineraryItemsController } from './itinerary-items.controller';
import { ItineraryItemsService } from './itinerary-items.service';
import { ItinerarySearchController } from './itinerary-search.controller';
import { ItinerarySearchService } from './itinerary-search.service';
import { Activity, ActivitySchema } from './schemas/activity.schema';
import { BudgetEntry, BudgetEntrySchema } from './schemas/budget-entry.schema';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';
import { TransportCost, TransportCostSchema } from './schemas/transport-cost.schema';

// City, Country, Airport, Attraction (ReferenceDataModule), User + guards (CommonModule) and NotificationsService are global
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: Activity.name, schema: ActivitySchema },
      { name: BudgetEntry.name, schema: BudgetEntrySchema },
      { name: TransportCost.name, schema: TransportCostSchema },
    ]),
    FxModule,
    FlightsModule, // ITN-26: FlightsService.search (Person 2)
    HotelsModule, // ITN-25: HotelsService.search (Person 3)
  ],
  controllers: [ItinerariesController, ItineraryItemsController, ItinerarySearchController],
  providers: [ItinerariesService, ItineraryItemsService, ItinerarySearchService],
  exports: [ItinerariesService, MongooseModule], // reports/moderation needs the Itinerary model
})
export class ItinerariesModule {}