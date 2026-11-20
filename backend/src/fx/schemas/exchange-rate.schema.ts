import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ExchangeRateDocument = HydratedDocument<ExchangeRate>;

// ITN-18: rates fetched from FXRatesAPI at most once per day and cached in the database.
// If the API is unavailable, the last cached rates are used.
@Schema({ timestamps: true })
export class ExchangeRate {
  // Base currency of the rates, e.g. "USD" (one document per base)
  @Prop({ required: true, unique: true, uppercase: true })
  base!: string;

  // e.g. { "EUR": 0.92, "EGP": 48.5, ... } = 1 base unit in each currency
  @Prop({ type: Object, required: true })
  rates!: Record<string, number>;

  // The date the API says these rates are from (shown to the user, ITN-18)
  @Prop({ required: true })
  rateDate!: Date;

  // When WE last fetched them (decides whether to fetch again today)
  @Prop({ required: true })
  fetchedAt!: Date;
}

export const ExchangeRateSchema = SchemaFactory.createForClass(ExchangeRate);
