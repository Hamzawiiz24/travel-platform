import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

// GEN-08: max 5 images per post or activity
export const MAX_IMAGES = 5;

// One uploaded image. Embedded in posts and activities.
// Keeps its own _id so it can be removed with DELETE .../images/:imageId
@Schema()
export class ImageFile {
  _id!: Types.ObjectId;

  // Public URL, e.g. /uploads/1732112345-abc.jpg
  @Prop({ required: true })
  url!: string;

  // File name on disk (used to delete the file)
  @Prop({ required: true })
  filename!: string;
}
export const ImageFileSchema = SchemaFactory.createForClass(ImageFile);
