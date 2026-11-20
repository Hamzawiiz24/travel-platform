import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { BOOKING_TYPES } from '../booking-provider.interface';
import type { BookingType } from '../booking-provider.interface';

// PAY-03: Pending, Refunded, Failed
export enum RefundStatus {
  PENDING = 'pending',
  REFUNDED = 'refunded',
  FAILED = 'failed',
}

export type RefundDocument = HydratedDocument<Refund>;

@Schema({ timestamps: true })
export class Refund {
  @Prop({ type: Types.ObjectId, ref: 'Payment', required: true, index: true })
  payment!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ type: String, enum: BOOKING_TYPES, required: true })
  bookingType!: BookingType;

  @Prop({ type: Types.ObjectId, required: true })
  bookingId!: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  amount!: number;

  @Prop({ required: true, lowercase: true })
  currency!: string;

  @Prop({ type: String, enum: RefundStatus, default: RefundStatus.PENDING })
  status!: RefundStatus;

  @Prop()
  stripeRefundId?: string;

  @Prop({ required: true })
  reason!: string;

  // Which policy tier was used, e.g. { daysBeforeDeparture: 7, refundPercent: 80 }
  @Prop({ type: Object, default: null })
  policyApplied!: Record<string, unknown> | null;

  @Prop({ type: String, default: null })
  failureReason!: string | null;
}

export const RefundSchema = SchemaFactory.createForClass(Refund);

