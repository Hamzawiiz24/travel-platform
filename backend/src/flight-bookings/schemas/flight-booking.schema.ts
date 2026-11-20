import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  BaggagePolicy,
  BaggagePolicySchema,
  CancellationPolicy,
  CancellationPolicySchema,
} from '../../airlines/schemas/airline.schema';

// Part 0 + GEN-11: held (= Pending Payment) -> confirmed | expired | cancelled
export enum BookingStatus {
  HELD = 'held',
  CONFIRMED = 'confirmed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

// FLT-12 (b): adult 12+, child 2-11, infant < 2
export enum PassengerType {
  ADULT = 'adult',
  CHILD = 'child',
  INFANT = 'infant',
}

// ---------- Embedded: one passenger (FLT-19) ----------
@Schema({ _id: false })
export class Passenger {
  @Prop({ required: true, trim: true })
  firstName!: string;

  @Prop({ required: true, trim: true })
  lastName!: string;

  @Prop({ type: String, enum: PassengerType, required: true })
  type!: PassengerType;

  @Prop({ required: true })
  dateOfBirth!: Date;

  // Passport / ID number
  @Prop({ required: true, trim: true })
  documentNumber!: string;

  // Extra bags bought for this passenger (FLT-19), max set by the airline (FLT-08)
  @Prop({ default: 0, min: 0 })
  extraBags!: number;
}
export const PassengerSchema = SchemaFactory.createForClass(Passenger);

// ---------- Embedded: one flight segment of the booking ----------
// The price is COPIED at booking time, so later price changes do not affect it (FLT-05)
@Schema({ _id: false })
export class Segment {
  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true })
  flight!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  cabinId!: Types.ObjectId;

  @Prop({ required: true })
  cabinClass!: string;

  @Prop({ required: true, min: 0 })
  pricePerSeat!: number;

  @Prop({ required: true, min: 0 })
  freeBags!: number;

  @Prop({ required: true, min: 1 })
  maxBagWeightKg!: number;
}
export const SegmentSchema = SchemaFactory.createForClass(Segment);

// ---------- Main document: FlightBooking ----------
export type FlightBookingDocument = HydratedDocument<FlightBooking>;

@Schema({ timestamps: true })
export class FlightBooking {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ type: SegmentSchema, required: true })
  outbound!: Segment;

  // Only for round trips (FLT-12 a): one booking, two segments
  @Prop({ type: SegmentSchema, default: null })
  returnSegment?: Segment | null;

  @Prop({ required: true, min: 1 })
  adults!: number;

  @Prop({ default: 0, min: 0 })
  children!: number;

  @Prop({ default: 0, min: 0 })
  infants!: number;

  // Seats reserved per segment = adults + children (infants take no seat)
  @Prop({ required: true, min: 1 })
  seats!: number;

  @Prop({ type: [PassengerSchema], default: [] })
  passengers!: Passenger[];

  @Prop({ default: 0, min: 0 })
  baggageFee!: number;

  // Always computed on the server (FLT-19, FLT-21)
  @Prop({ default: 0, min: 0 })
  totalPrice!: number;

  @Prop({ type: String, enum: BookingStatus, default: BookingStatus.HELD })
  status!: BookingStatus;

  // FLT-22: the hold lasts 10 minutes
  @Prop({ type: Date, default: null })
  holdExpiresAt!: Date | null;

  // Unique booking reference like FL-7K3Q9X, generated on confirm (FLT-23).
  // No default: "sparse" only skips documents that do NOT have the field.
  @Prop({ unique: true, sparse: true })
  reference?: string;

  // PAY-02: policies accepted (with timestamp) before payment
  @Prop({ type: Date, default: null })
  policyAcceptedAt!: Date | null;

  // Copy of the airline policies at booking time (used for refunds, FLT-26)
  @Prop({ type: BaggagePolicySchema, required: true })
  baggagePolicy!: BaggagePolicy;

  @Prop({ type: CancellationPolicySchema, required: true })
  cancellationPolicy!: CancellationPolicy;

  @Prop({ type: Types.ObjectId, ref: 'Payment', default: null })
  payment!: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  cancelledAt!: Date | null;

  @Prop({ default: 0, min: 0 })
  refundAmount!: number;
}

export const FlightBookingSchema = SchemaFactory.createForClass(FlightBooking);

// The expiry job looks for "held bookings whose hold has passed"
FlightBookingSchema.index({ status: 1, holdExpiresAt: 1 });
