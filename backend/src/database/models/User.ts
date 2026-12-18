import mongoose, { Schema, type Document } from 'mongoose';
import type { UserRole } from '@essprout/types';

export interface IUser extends Document {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  companyId?: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  assignedBranchIds: mongoose.Types.ObjectId[];
  isVerified: boolean;
  isActive: boolean;
  isDeleted: boolean;
  designation?: string;
  refreshTokenHash?: string;
  otpCode?: string;
  otpExpiresAt?: Date;
  otpAttempts: number;
  consents: {
    termsAccepted: boolean;
    privacyAccepted: boolean;
    communicationConsent: boolean;
    acceptedAt: Date;
  };
  pushTokens: Array<{
    token: string;
    platform: 'android' | 'ios' | 'web';
    registeredAt: Date;
  }>;
  lastLoginAt?: Date;
}

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'CompanyBranch', index: true },
    assignedBranchIds: [{ type: Schema.Types.ObjectId, ref: 'CompanyBranch', index: true }],
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false, index: true },
    designation: { type: String, trim: true },
    refreshTokenHash: { type: String },
    otpCode: { type: String },
    otpExpiresAt: { type: Date },
    otpAttempts: { type: Number, default: 0 },
    consents: {
      termsAccepted: { type: Boolean, default: true },
      privacyAccepted: { type: Boolean, default: true },
      communicationConsent: { type: Boolean, default: false },
      acceptedAt: { type: Date, default: Date.now },
    },
    pushTokens: [
      {
        token: { type: String, required: true },
        platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
        registeredAt: { type: Date, default: Date.now },
      },
    ],
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUser>('User', UserSchema);
