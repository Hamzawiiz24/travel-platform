import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ImageFile, ImageFileSchema } from '../../media/image-file.schema';

// BLG-01: Draft or Published
export enum PostStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}

// BLG-08: up to 5 tags, max 30 characters each
export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 30;

export type PostDocument = HydratedDocument<Post>;

@Schema({ timestamps: true })
export class Post {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  author!: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 150 })
  title!: string;

  @Prop({ required: true, maxlength: 20000 })
  body!: string;

  // BLG-08: lowercase, trimmed, no duplicates
  @Prop({ type: [String], default: [], index: true })
  tags!: string[];

  // BLG-10 + GEN-08: up to 5 JPG/PNG images
  @Prop({ type: [ImageFileSchema], default: [] })
  images!: Types.DocumentArray<ImageFile & { _id: Types.ObjectId }>;

  @Prop({ type: String, enum: PostStatus, default: PostStatus.DRAFT, index: true })
  status!: PostStatus;

  // Set the first time the post is published
  @Prop({ type: Date, default: null })
  publishedAt!: Date | null;

  // GEN-10: hidden by an admin = visible only to its author and admins
  @Prop({ default: false })
  isHidden!: boolean;

  @Prop({ default: 0, min: 0 })
  likesCount!: number;

  @Prop({ default: 0, min: 0 })
  commentsCount!: number;

  // BLG-09: interaction score = likes + comments (kept in sync with $inc)
  @Prop({ default: 0, min: 0 })
  score!: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export const PostSchema = SchemaFactory.createForClass(Post);

// BLG-09: published, visible posts sorted by score, then newest
PostSchema.index({ status: 1, isHidden: 1, score: -1, publishedAt: -1 });
