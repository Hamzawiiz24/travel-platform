import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { HotelCancellationTier, HotelCancellationTierSchema } from '../../hotels/schemas/hotel.schema';

// GEN-11: Pending Payment (held) -> Confirmed -> Completed,
// held -> expired (hold timeout), confirmed -> cancelled
export enum HotelBookingStatus {
  HELD = 'held',
  CONFIRMED = 'confirmed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

// ---------- Embedded: one room of the reservation (HTL-16) ----------
@Schema({ _id: false })
export class BookedRoom {
  @Prop({ type: Types.ObjectId, ref: 'Room', required: true })
  room!: Types.ObjectId;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  type!: string;

  @Prop({ required: true, min: 0 })
  adults!: number;

  // HTL-16: children are aged 0-17
  @Prop({ type: [Number], default: [] })
  childrenAges!: number[];

  // Copied at booking time, so later price changes do not affect it (HTL-05)
  @Prop({ required: true, min: 0 })
  pricePerNight!: number;

  // nights x pricePerNight
  @Prop({ required: true, min: 0 })
  subtotal!: number;
}
export const BookedRoomSchema = SchemaFactory.createForClass(BookedRoom);

// ---------- Embedded: copy of the hotel policies at booking time (PAY-02, HTL-21) ----------
@Schema({ _id: false })
export class PolicySnapshot {
  @Prop({ type: [HotelCancellationTierSchema], default: [] })
  cancellationTiers!: HotelCancellationTier[];

  @Prop({ required: true })
  checkInTime!: string;

  @Prop({ required: true })
  checkOutTime!: string;

  @Prop({ default: '' })
  otherRules!: string;
}
export const PolicySnapshotSchema = SchemaFactory.createForClass(PolicySnapshot);

// ---------- Main document: HotelBooking (collection "hotelbookings") ----------
export type HotelBookingDocument = HydratedDocument<HotelBooking>;

@Schema({ timestamps: true })
export class HotelBooking {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true, index: true })
  hotel!: Types.ObjectId;

  @Prop({ type: [BookedRoomSchema], required: true })
  rooms!: BookedRoom[];

  // UTC midnight dates; nights = [checkIn, checkOut)
  @Prop({ required: true })
  checkIn!: Date;

  @Prop({ required: true })
  checkOut!: Date;

  @Prop({ required: true, min: 1 })
  nights!: number;

  @Prop({ required: true, min: 1 })
  adults!: number;

  @Prop({ default: 0, min: 0 })
  children!: number;

  @Prop({ required: true, min: 1 })
  guests!: number;

  // Always computed on the server (HTL-16)
  @Prop({ required: true, min: 0 })
  totalPrice!: number;

  @Prop({ required: true, lowercase: true })
  currency!: string;

  @Prop({ type: String, enum: HotelBookingStatus, default: HotelBookingStatus.HELD })
  status!: HotelBookingStatus;

  // HTL-18: the hold lasts 10 minutes
  @Prop({ type: Date, default: null })
  holdExpiresAt!: Date | null;

  // PAY-02: policies accepted (with timestamp) before payment
  @Prop({ type: Date, default: null })
  policyAcceptedAt!: Date | null;

  @Prop({ type: PolicySnapshotSchema, required: true })
  policySnapshot!: PolicySnapshot;

  @Prop({ type: Types.ObjectId, ref: 'Payment', default: null })
  payment!: Types.ObjectId | null;

  // HTL-17: unique reference like HT-7K3Q9X, set on confirm. No default so "sparse" skips it.
  @Prop({ unique: true, sparse: true })
  reference?: string;

  @Prop({ type: Date, default: null })
  cancelledAt!: Date | null;

  @Prop({ default: 0, min: 0 })
  refundAmount!: number;
}

export const HotelBookingSchema = SchemaFactory.createForClass(HotelBooking);

// The expiry job looks for "held bookings whose hold has passed"
HotelBookingSchema.index({ status: 1, holdExpiresAt: 1 });
