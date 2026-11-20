import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// ITN-05: an itinerary has at most 60 days
export const MAX_ITINERARY_DAYS = 60;

// ---------- Embedded: one day (ITN-05, ITN-07, ITN-08, ITN-09) ----------
// Embedded: days are bounded (max 60) and owned by their itinerary.
// The DATE is never stored: date = startDate + order, day number = order + 1.
@Schema()
export class ItineraryDay {
  _id!: Types.ObjectId;

  // 0-based position, always equal to the index in the days array
  @Prop({ required: true, min: 0 })
  order!: number;

  // ITN-09: every day needs a city from the reference list (GEN-12)
  @Prop({ type: Types.ObjectId, ref: 'City', required: true })
  city!: Types.ObjectId;

  // Official city identifier, e.g. "cairo" (used for grouping and filters)
  @Prop({ required: true })
  cityId!: string;

  @Prop({ trim: true, maxlength: 1000, default: '' })
  notes!: string;
}
export const ItineraryDaySchema = SchemaFactory.createForClass(ItineraryDay);

// ---------- Main document: Itinerary ----------
export type ItineraryDocument = HydratedDocument<Itinerary>;

@Schema({ timestamps: true })
export class Itinerary {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  owner!: Types.ObjectId;

  // ITN-01: required, max 100 characters
  @Prop({ required: true, trim: true, maxlength: 100 })
  title!: string;

  @Prop({ trim: true, maxlength: 2000, default: '' })
  description!: string;

  // ITN-01: one or more country codes from the reference list, e.g. ["EG", "FR"]
  @Prop({ type: [String], required: true })
  countries!: string[];

  // Stored as midnight UTC of the chosen day
  @Prop({ required: true })
  startDate!: Date;

  // ITN-01: private by default. ITN-20: public = in shared search, read-only for others
  @Prop({ default: false, index: true })
  isPublic!: boolean;

  // GEN-10: hidden by an admin = visible only to its owner and admins
  @Prop({ default: false })
  isHidden!: boolean;

  // ITN-21: a clone credits the original author
  @Prop({ type: Types.ObjectId, ref: 'Itinerary', default: null })
  clonedFrom!: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  originalAuthor!: Types.ObjectId | null;

  @Prop({ type: [ItineraryDaySchema], default: [] })
  days!: Types.DocumentArray<ItineraryDay & { _id: Types.ObjectId }>;

  // Filled automatically by timestamps: true
  createdAt?: Date;
  updatedAt?: Date;
}

export const ItinerarySchema = SchemaFactory.createForClass(Itinerary);

// ITN-03: "my itineraries, most recently updated first"
ItinerarySchema.index({ owner: 1, updatedAt: -1 });
