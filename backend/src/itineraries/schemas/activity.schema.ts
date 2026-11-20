import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ImageFile, ImageFileSchema } from '../../media/image-file.schema';

export type ActivityDocument = HydratedDocument<Activity>;

// ITN-10: an activity of one itinerary day.
// Own collection because it has its own endpoints (/api/activities/:id) and images (ITN-12).
@Schema({ timestamps: true })
export class Activity {
  @Prop({ type: Types.ObjectId, ref: 'Itinerary', required: true, index: true })
  itinerary!: Types.ObjectId;

  // _id of the day inside the itinerary
  @Prop({ type: Types.ObjectId, required: true, index: true })
  dayId!: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 100 })
  name!: string;

  @Prop({ trim: true, maxlength: 1000, default: '' })
  description!: string;

  // ITN-10: optional time "HH:mm", e.g. "14:30"
  @Prop({ type: String, default: null })
  time!: string | null;

  // ITN-10 + ITN-14: optional cost, counted under "activities" in the budget
  @Prop({ type: Number, min: 0, default: null })
  cost!: number | null;

  @Prop({ type: String, uppercase: true, default: null })
  currency!: string | null;

  // Optional link to an official attraction (GEN-12)
  @Prop({ type: Types.ObjectId, ref: 'Attraction', default: null })
  attraction!: Types.ObjectId | null;

  // ITN-12 + GEN-08: up to 5 JPG/PNG images
  @Prop({ type: [ImageFileSchema], default: [] })
  images!: Types.DocumentArray<ImageFile & { _id: Types.ObjectId }>;
}

export const ActivitySchema = SchemaFactory.createForClass(Activity);
