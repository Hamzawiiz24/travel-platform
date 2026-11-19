import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// GEN-12: reference data loaded from seed-data/Cities.csv
@Schema({ timestamps: true })
export class City {
  @Prop({ required: true, unique: true, trim: true })
  cityId!: string; // official identifier, e.g. "cairo"

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, uppercase: true, index: true })
  countryCode!: string; // e.g. "EG"

  @Prop({ type: Types.ObjectId, ref: 'Country', required: true })
  country!: Types.ObjectId;
}

export type CityDocument = HydratedDocument<City>;
export const CitySchema = SchemaFactory.createForClass(City);
