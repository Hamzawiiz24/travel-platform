import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { PLATFORM_CURRENCY } from '../../flight-bookings/booking.constants';

// ---------- Embedded: one bookable date range (HTL-04) ----------
// "from" = first bookable night, "to" = LAST bookable night (inclusive), both UTC midnight.
// Ranges of the same room never overlap (checked in the service).
@Schema({ _id: false })
export class BookableRange {
  @Prop({ required: true })
  from!: Date;

  @Prop({ required: true })
  to!: Date;
}
export const BookableRangeSchema = SchemaFactory.createForClass(BookableRange);

// ---------- Main document: Room (HTL-03) - each room is individually bookable ----------
export type RoomDocument = HydratedDocument<Room>;

@Schema({ timestamps: true })
export class Room {
  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true, index: true })
  hotel!: Types.ObjectId;

  // Room number or name, unique within the hotel (index below)
  @Prop({ required: true, trim: true })
  name!: string;

  // e.g. "Single", "Double", "Suite"
  @Prop({ required: true, trim: true })
  type!: string;

  // HTL-03: number of beds
  @Prop({ required: true, min: 1 })
  beds!: number;

  // HTL-03: maximum occupancy (>= 1)
  @Prop({ required: true, min: 1 })
  maxOccupancy!: number;

  // HTL-03: price per night (> 0). Bookings copy it, so later changes do not affect them (HTL-05)
  @Prop({ required: true, min: 0.01 })
  pricePerNight!: number;

  // PAY-04: one platform currency, the same constant the flights use
  @Prop({ default: PLATFORM_CURRENCY, lowercase: true })
  currency!: string;

  @Prop({ type: [String], default: [] })
  amenities!: string[];

  // HTL-06: deactivated rooms are excluded from search
  @Prop({ default: true })
  isActive!: boolean;

  // HTL-04: when the room can be booked. No ranges = not bookable.
  @Prop({ type: [BookableRangeSchema], default: [] })
  availability!: BookableRange[];
}

export const RoomSchema = SchemaFactory.createForClass(Room);

// HTL-03: room number/name unique within the hotel
RoomSchema.index({ hotel: 1, name: 1 }, { unique: true });
