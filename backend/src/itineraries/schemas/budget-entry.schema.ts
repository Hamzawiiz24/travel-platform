import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// ITN-14: the four budget categories
export enum BudgetCategory {
  FOOD = 'food',
  ACCOMMODATION = 'accommodation',
  LOCAL_TRANSPORT = 'local_transport',
  ACTIVITIES = 'activities',
}

export type BudgetEntryDocument = HydratedDocument<BudgetEntry>;

// ITN-14: a non-negative amount for one day, in any supported currency
@Schema({ timestamps: true })
export class BudgetEntry {
  @Prop({ type: Types.ObjectId, ref: 'Itinerary', required: true, index: true })
  itinerary!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  dayId!: Types.ObjectId;

  @Prop({ type: String, enum: BudgetCategory, required: true })
  category!: BudgetCategory;

  @Prop({ trim: true, maxlength: 200, default: '' })
  description!: string;

  // ITN-14: non-negative
  @Prop({ required: true, min: 0 })
  amount!: number;

  // ISO code from the supported currency list (Countries.csv), e.g. "EGP"
  @Prop({ required: true, uppercase: true })
  currency!: string;
}

export const BudgetEntrySchema = SchemaFactory.createForClass(BudgetEntry);
