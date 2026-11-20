import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// HTL-23: one rating (1-5) + optional review (max 1000 chars) per completed reservation
export type ReviewDocument = HydratedDocument<Review>;

@Schema({ timestamps: true })
export class Review {
  // unique: one review per stay (a second one -> 409)
  @Prop({ type: Types.ObjectId, ref: 'HotelBooking', required: true, unique: true })
  booking!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true })
  hotel!: Types.ObjectId;

  @Prop({ required: true, min: 1, max: 5 })
  rating!: number;

  @Prop({ default: '', maxlength: 1000, trim: true })
  comment!: string;

  // GEN-10: Person 4's moderation may hide a review
  @Prop({ default: false })
  isHidden!: boolean;
}

export const ReviewSchema = SchemaFactory.createForClass(Review);

// HTL-24: a hotel's reviews, newest first
ReviewSchema.index({ hotel: 1, createdAt: -1 });
