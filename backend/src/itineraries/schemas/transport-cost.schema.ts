import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export enum TransportMode {
  FLIGHT = 'flight',
  TRAIN = 'train',
  BUS = 'bus',
  CAR = 'car',
  FERRY = 'ferry',
  OTHER = 'other',
}

export type TransportCostDocument = HydratedDocument<TransportCost>;

// ITN-16: intercity transport (mode, from-city, to-city, amount, currency, day)
@Schema({ timestamps: true })
export class TransportCost {
  @Prop({ type: Types.ObjectId, ref: 'Itinerary', required: true, index: true })
  itinerary!: Types.ObjectId;

  // The day of travel
  @Prop({ type: Types.ObjectId, required: true, index: true })
  dayId!: Types.ObjectId;

  @Prop({ type: String, enum: TransportMode, required: true })
  mode!: TransportMode;

  @Prop({ type: Types.ObjectId, ref: 'City', required: true })
  fromCity!: Types.ObjectId;

  @Prop({ required: true })
  fromCityId!: string;

  @Prop({ type: Types.ObjectId, ref: 'City', required: true })
  toCity!: Types.ObjectId;

  @Prop({ required: true })
  toCityId!: string;

  @Prop({ required: true, min: 0 })
  amount!: number;

  @Prop({ required: true, uppercase: true })
  currency!: string;

  @Prop({ trim: true, maxlength: 200, default: '' })
  notes!: string;
}

export const TransportCostSchema = SchemaFactory.createForClass(TransportCost);
