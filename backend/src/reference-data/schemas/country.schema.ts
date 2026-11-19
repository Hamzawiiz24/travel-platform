import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// GEN-12: reference data loaded from seed-data/Countries.csv
@Schema({ timestamps: true })
export class Country {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code!: string; // official identifier, e.g. "EG"

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, uppercase: true, trim: true })
  currency!: string; // e.g. "EGP" - the supported currencies come from here
}

export type CountryDocument = HydratedDocument<Country>;
export const CountrySchema = SchemaFactory.createForClass(Country);
