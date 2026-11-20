import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true })
export class AuditLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  actor!: Types.ObjectId; // who did it

  @Prop({ required: true, index: true })
  action!: string; // e.g. 'ACCOUNT_SUSPENDED', 'REPORT_HIDE'

  @Prop({ required: true })
  targetType!: string; // e.g. 'user', 'post', 'hotel'

  @Prop({ type: Types.ObjectId })
  targetId?: Types.ObjectId;

  @Prop({ type: Object })
  details?: Record<string, any>;
}

export type AuditLogDocument = HydratedDocument<AuditLog>;
export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
