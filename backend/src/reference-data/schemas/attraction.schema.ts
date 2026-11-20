import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// GEN-12: reference data loaded from seed-data/Attractions.csv
@Schema({ timestamps: true })
export class Attraction {
  @Prop({ required: true, unique: true, trim: true })
  attractionId!: string; // official identifier, e.g. "att-1"

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, index: true })
  cityId!: string; // e.g. "cairo"

  @Prop({ type: Types.ObjectId, ref: 'City', required: true })
  city!: Types.ObjectId;
}

export type AttractionDocument = HydratedDocument<Attraction>;
export const AttractionSchema = SchemaFactory.createForClass(Attraction);
