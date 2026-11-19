import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus, Role } from '../../common/enums/role.enum';

// Which airline/hotel a moderator manages (exactly one)
@Schema({ _id: false })
export class AssignedProvider {
  @Prop({ required: true, enum: ['airline', 'hotel'] })
  type!: 'airline' | 'hotel';

  @Prop({ type: Types.ObjectId, required: true })
  id!: Types.ObjectId;
}
const AssignedProviderSchema = SchemaFactory.createForClass(AssignedProvider);

@Schema({ _id: false })
export class UserPreferences {
  @Prop({ default: 'USD' })
  currency!: string;

  @Prop({ default: 'en' })
  language!: string;
}
const UserPreferencesSchema = SchemaFactory.createForClass(UserPreferences);

@Schema({
  timestamps: true,
  toJSON: {
    // never send the password hash to the client
    transform: (_doc: any, ret: any) => {
      delete ret.passwordHash;
      delete ret.refreshTokenHash;
      delete ret.refreshTokenExpiresAt;
      delete ret.__v;
      return ret;
    },
  },
})
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  // ACC-09: optional phone number
  @Prop({ trim: true })
  phone?: string;

  // ACC-01: when the user accepted the terms and privacy policy
  @Prop({ type: Date, default: null })
  termsAcceptedAt?: Date | null;

  @Prop({ type: String, enum: Role, default: Role.USER })
  role!: Role;

  @Prop({ type: String, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status!: AccountStatus;

  @Prop({ type: AssignedProviderSchema, default: null })
  assignedProvider?: AssignedProvider | null;

  @Prop({ default: 0 })
  failedLoginAttempts!: number;

  @Prop({ type: Date, default: null })
  lockUntil!: Date | null;

  // ACC-07a / ACC-13: a temporary password set by an admin must be changed at next login
  @Prop({ default: false })
  mustChangePassword!: boolean;

  // ACC-06 / ACC-19: refresh token (only its SHA-256 hash is stored) + inactivity tracking
  @Prop({ type: String, default: null })
  refreshTokenHash!: string | null;

  @Prop({ type: Date, default: null })
  refreshTokenExpiresAt!: Date | null;

  @Prop({ type: Date, default: null })
  lastActivityAt!: Date | null;

  @Prop({ type: UserPreferencesSchema, default: () => ({}) })
  preferences!: UserPreferences;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
