import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// ONE document = ONE room on ONE night that is taken (booked/held) or blocked.
// A free night has NO document.
//
// The unique index { room, date } is what makes double booking impossible:
// if two users try to take Room 101 on 2026-12-20 at the same moment, MongoDB
// accepts the first insert and rejects the second with error 11000 (duplicate key).
// This works even with many requests at once, because the database enforces it.
export type RoomNightDocument = HydratedDocument<RoomNight>;

@Schema({ timestamps: true })
export class RoomNight {
  @Prop({ type: Types.ObjectId, ref: 'Room', required: true })
  room!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true })
  hotel!: Types.ObjectId;

  // The night, stored as UTC midnight (e.g. 2026-12-20T00:00:00.000Z)
  @Prop({ required: true })
  date!: Date;

  // The reservation holding this night (held or confirmed). null when only blocked.
  @Prop({ type: Types.ObjectId, ref: 'HotelBooking', default: null })
  booking!: Types.ObjectId | null;

  // HTL-06: blocked by the hotel moderator (not bookable, no reservation)
  @Prop({ default: false })
  blocked!: boolean;
}

export const RoomNightSchema = SchemaFactory.createForClass(RoomNight);

// THE rule: a room can appear only once per night
RoomNightSchema.index({ room: 1, date: 1 }, { unique: true });
// Fast "which rooms are taken in this hotel between these dates?" (search, calendar)
RoomNightSchema.index({ hotel: 1, date: 1 });
// Fast "free all nights of this reservation" (cancel, expire)
RoomNightSchema.index({ booking: 1 });
