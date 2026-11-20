import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// ---------- Embedded: one refund tier (HTL-10) ----------
// { daysBeforeCheckIn: 7, refundPercent: 80 } = cancel 7+ days before check-in -> 80% back
@Schema({ _id: false })
export class HotelCancellationTier {
  @Prop({ required: true, min: 0 })
  daysBeforeCheckIn!: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercent!: number;
}
export const HotelCancellationTierSchema = SchemaFactory.createForClass(HotelCancellationTier);

// ---------- Embedded: cancellation policy (HTL-10) ----------
// No tiers = 0% refund (same selection rule as FLT-09)
@Schema({ _id: false })
export class HotelCancellationPolicy {
  @Prop({ type: [HotelCancellationTierSchema], default: [] })
  tiers!: HotelCancellationTier[];
}
export const HotelCancellationPolicySchema = SchemaFactory.createForClass(HotelCancellationPolicy);

// ---------- Embedded: all hotel policies (HTL-10, PAY-02) ----------
@Schema({ _id: false })
export class HotelPolicies {
  @Prop({ type: HotelCancellationPolicySchema, default: () => ({}) })
  cancellation!: HotelCancellationPolicy;

  // Free text, e.g. "No pets. No smoking."
  @Prop({ default: '' })
  otherRules!: string;
}
export const HotelPoliciesSchema = SchemaFactory.createForClass(HotelPolicies);

// ---------- Embedded: one photo (GEN-08: max 5 per hotel) ----------
@Schema({ _id: false })
export class HotelImage {
  @Prop({ required: true })
  id!: string; // UploadsService id (the file name)

  @Prop({ required: true })
  url!: string; // e.g. /uploads/<file>
}
export const HotelImageSchema = SchemaFactory.createForClass(HotelImage);

// ---------- Main document: Hotel (HTL-01) ----------
export type HotelDocument = HydratedDocument<Hotel>;

@Schema({ timestamps: true })
export class Hotel {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: '', trim: true })
  description!: string;

  // City from the reference data (GEN-12)
  @Prop({ type: Types.ObjectId, ref: 'City', required: true })
  city!: Types.ObjectId;

  // Copied from the City, so searching by city OR country is one simple query (HTL-11)
  @Prop({ required: true, index: true })
  cityId!: string; // e.g. "cairo"

  @Prop({ required: true, uppercase: true, index: true })
  countryCode!: string; // e.g. "EG"

  @Prop({ required: true, trim: true })
  address!: string;

  // Star class 1-5 (HTL-01)
  @Prop({ required: true, min: 1, max: 5 })
  stars!: number;

  @Prop({ type: [String], default: [] })
  amenities!: string[];

  @Prop({ type: [HotelImageSchema], default: [] })
  images!: HotelImage[];

  // ACC-15: a deactivated hotel is hidden from search and cannot be booked
  @Prop({ default: true })
  isActive!: boolean;

  // HTL-09: standard times, "HH:mm"
  @Prop({ default: '14:00' })
  checkInTime!: string;

  @Prop({ default: '12:00' })
  checkOutTime!: string;

  @Prop({ type: HotelPoliciesSchema, default: () => ({}) })
  policies!: HotelPolicies;

  // HTL-23/24: recalculated after every review change. null = not rated yet (HTL-12)
  @Prop({ type: Number, default: null })
  averageRating!: number | null;

  @Prop({ default: 0, min: 0 })
  reviewCount!: number;
}

export const HotelSchema = SchemaFactory.createForClass(Hotel);
