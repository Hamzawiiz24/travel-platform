import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type LikeDocument = HydratedDocument<Like>;

// BLG-06: a user likes a post at most once
@Schema({ timestamps: true })
export class Like {
  @Prop({ type: Types.ObjectId, ref: 'Post', required: true })
  post!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  user!: Types.ObjectId;
}

export const LikeSchema = SchemaFactory.createForClass(Like);

// Enforced by the DATABASE: a second like gives duplicate key error 11000 -> 409
LikeSchema.index({ post: 1, user: 1 }, { unique: true });
