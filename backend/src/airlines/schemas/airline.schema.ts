import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// ---------- Embedded: extra baggage rules (FLT-08) ----------
// Free bag count and max kg per bag are defined per CABIN (FLT-04),
// so they live on the flight's cabins, not here.
@Schema({ _id: false })
export class BaggagePolicy {
  // Price per extra bag, in the platform currency (PAY-04).
  // 0 = not configured yet (the DTO requires > 0 when the moderator sets it).
  @Prop({ default: 0, min: 0 })
  extraBagPrice!: number;

  // 0 = extra bags not allowed
  @Prop({ default: 0, min: 0 })
  maxExtraBagsPerPassenger!: number;
}
export const BaggagePolicySchema = SchemaFactory.createForClass(BaggagePolicy);

// ---------- Embedded: one refund tier (FLT-09) ----------
// e.g. { daysBeforeDeparture: 7, refundPercent: 80 }
// = "cancel 7 or more days before departure -> 80% back"
@Schema({ _id: false })
export class CancellationTier {
  @Prop({ required: true, min: 0 })
  daysBeforeDeparture!: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercent!: number;
}
export const CancellationTierSchema =
  SchemaFactory.createForClass(CancellationTier);

// ---------- Embedded: cancellation policy (FLT-09) ----------
// No tiers = 0% refund (Excel FLT-09: "if no tier applies, the refund is 0%")
@Schema({ _id: false })
export class CancellationPolicy {
  @Prop({ type: [CancellationTierSchema], default: [] })
  tiers!: CancellationTier[];
}
export const CancellationPolicySchema =
  SchemaFactory.createForClass(CancellationPolicy);

// ---------- Main document: Airline (FLT-01) ----------
export type AirlineDocument = HydratedDocument<Airline>;

@Schema({ timestamps: true })
export class Airline {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code!: string;

  @Prop()
  logo?: string;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ type: BaggagePolicySchema, default: () => ({}) })
  baggagePolicy!: BaggagePolicy;

  @Prop({ type: CancellationPolicySchema, default: () => ({}) })
  cancellationPolicy!: CancellationPolicy;
}

export const AirlineSchema = SchemaFactory.createForClass(Airline);