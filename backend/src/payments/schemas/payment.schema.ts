import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { BOOKING_TYPES } from '../booking-provider.interface';
import type { BookingType } from '../booking-provider.interface';

export enum PaymentStatus {
  PENDING = 'pending',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export type PaymentDocument = HydratedDocument<Payment>;

// PAY-01: only the Stripe payment id, amount, currency and status are stored.
// NO card numbers, NO card details - card data never reaches this backend.
@Schema({ timestamps: true })
export class Payment {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ type: String, enum: BOOKING_TYPES, required: true })
  bookingType!: BookingType;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  bookingId!: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  amount!: number;

  @Prop({ required: true, lowercase: true })
  currency!: string;

  @Prop({ index: true })
  stripePaymentIntentId?: string;

  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status!: PaymentStatus;

  @Prop({ type: String, default: null })
  failureReason!: string | null;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);

