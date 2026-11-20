import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// GEN-09: what can be reported
export enum ReportTargetType {
  POST = 'post',
  COMMENT = 'comment',
  ITINERARY = 'itinerary',
  REVIEW = 'review',
}

// GEN-10: open -> dismissed | hidden | deleted
export enum ReportStatus {
  OPEN = 'open',
  DISMISSED = 'dismissed',
  HIDDEN = 'hidden',
  DELETED = 'deleted',
}

export type ReportDocument = HydratedDocument<Report>;

@Schema({ timestamps: true })
export class Report {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  reporter!: Types.ObjectId;

  @Prop({ type: String, enum: ReportTargetType, required: true })
  targetType!: ReportTargetType;

  @Prop({ type: Types.ObjectId, required: true })
  targetId!: Types.ObjectId;

  // Author of the reported content (to notify them when it is hidden or deleted)
  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  targetOwner!: Types.ObjectId | null;

  @Prop({ required: true, trim: true, minlength: 3, maxlength: 500 })
  reason!: string;

  @Prop({ type: String, enum: ReportStatus, default: ReportStatus.OPEN, index: true })
  status!: ReportStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  handledBy!: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  handledAt!: Date | null;
}

export const ReportSchema = SchemaFactory.createForClass(Report);

// GEN-09: a user reports the same item at most once (duplicate -> 409)
ReportSchema.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true });
ReportSchema.index({ targetType: 1, targetId: 1, status: 1 });
