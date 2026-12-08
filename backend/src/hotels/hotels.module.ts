import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelBooking, HotelBookingSchema } from '../hotel-bookings/schemas/hotel-booking.schema';
import { UploadsModule } from '../uploads/uploads.module';
import { HotelAdminService } from './hotel-admin.service';
import { HotelsController } from './hotels.controller';
import { HotelsService } from './hotels.service';
import { Hotel, HotelSchema } from './schemas/hotel.schema';
import { RoomNight, RoomNightSchema } from './schemas/room-night.schema';
import { Room, RoomSchema } from './schemas/room.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Hotel.name, schema: HotelSchema },
      { name: Room.name, schema: RoomSchema },
      { name: RoomNight.name, schema: RoomNightSchema },
      // read-only here: reservations list (HTL-22), calendar references, "ever reserved?" check
      { name: HotelBooking.name, schema: HotelBookingSchema },
    ]),
    UploadsModule, // GEN-08 hotel photos
    // City model, AuditService, guards: global modules, no import needed
  ],
  controllers: [HotelsController],
  providers: [HotelsService, HotelAdminService],
  // Hotel bookings need the models; Person 4 needs HotelsService.search(dto)
  exports: [HotelsService, MongooseModule],
})
export class HotelsModule {}
