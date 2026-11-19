import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// FLT-02 / GEN-12: read-only airports loaded from seed-data/Airports.csv
@Schema({ timestamps: true })
export class Airport {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  iataCode!: string; // official identifier, e.g. "CAI"

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, index: true })
  cityId!: string; // e.g. "cairo"

  @Prop({ type: Types.ObjectId, ref: 'City', required: true })
  city!: Types.ObjectId;

  @Prop({ required: true, uppercase: true, index: true })
  countryCode!: string; // e.g. "EG"

  @Prop({ type: Types.ObjectId, ref: 'Country', required: true })
  country!: Types.ObjectId;

  @Prop({ required: true })
  timezone!: string; // IANA time zone, e.g. "Africa/Cairo" (GEN-06)
}

export type AirportDocument = HydratedDocument<Airport>;
export const AirportSchema = SchemaFactory.createForClass(Airport);
