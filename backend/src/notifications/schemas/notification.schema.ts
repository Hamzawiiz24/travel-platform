import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ required: true })
  type!: string; // e.g. 'BOOKING_CONFIRMED', 'ACCOUNT_SUSPENDED'

  @Prop({ required: true })
  message!: string;

  @Prop()
  link?: string;

  @Prop({ default: false })
  read!: boolean;
}

export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
