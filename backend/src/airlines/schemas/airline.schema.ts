import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// ---------- Embedded: baggage rules (FLT-08) ----------
// TODO: confirm defaults with Excel FLT-08
@Schema({ _id: false })
export class BaggagePolicy {
  @Prop({ default: 1, min: 0 })
  freeCheckedBags!: number;

  @Prop({ default: 23, min: 0 })
  maxWeightKg!: number;

  @Prop({ default: 0, min: 0 })
  extraBagPrice!: number;
}
export const BaggagePolicySchema = SchemaFactory.createForClass(BaggagePolicy);

// ---------- Embedded: one refund tier (FLT-09) ----------
// e.g. { hoursBeforeDeparture: 48, refundPercent: 80 }
// = "cancel 48+ hours before departure -> get 80% back"
@Schema({ _id: false })
export class CancellationTier {
  @Prop({ required: true, min: 0 })
  hoursBeforeDeparture!: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercent!: number;
}
export const CancellationTierSchema =
  SchemaFactory.createForClass(CancellationTier);

// ---------- Embedded: cancellation policy (FLT-09) ----------
// TODO: confirm tiers and fee with Excel FLT-09
@Schema({ _id: false })
export class CancellationPolicy {
  @Prop({ type: [CancellationTierSchema], default: [] })
  tiers!: CancellationTier[];

  @Prop({ default: 0, min: 0 })
  cancellationFee!: number;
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