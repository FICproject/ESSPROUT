import mongoose, { Schema, type Document } from 'mongoose';
import type { UserRole } from '@essprout/types';

export interface IRole extends Document {
  code: UserRole;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

const RoleSchema = new Schema<IRole>(
  {
    code: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    permissions: [{ type: String }],
    isSystem: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const RoleModel = mongoose.model<IRole>('Role', RoleSchema);

export interface IPermission extends Document {
  code: string;
  name: string;
  module: string;
  description: string;
}

const PermissionSchema = new Schema<IPermission>(
  {
    code: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    module: { type: String, required: true, index: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

export const PermissionModel = mongoose.model<IPermission>('Permission', PermissionSchema);

export interface IUserRole extends Document {
  userId: mongoose.Types.ObjectId;
  roleId: mongoose.Types.ObjectId;
  roleCode: UserRole;
  companyId?: mongoose.Types.ObjectId;
  assignedBy?: mongoose.Types.ObjectId;
  isActive: boolean;
}

const UserRoleSchema = new Schema<IUserRole>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    roleCode: { type: String, required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

UserRoleSchema.index({ userId: 1, roleCode: 1 }, { unique: true });

export const UserRoleModel = mongoose.model<IUserRole>('UserRole', UserRoleSchema);

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  refreshTokenHash: string;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;
  isRevoked: boolean;
  revokedAt?: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String },
    ipAddress: { type: String },
    expiresAt: { type: Date, required: true, index: true },
    isRevoked: { type: Boolean, default: false, index: true },
    revokedAt: { type: Date },
  },
  { timestamps: true }
);

export const SessionModel = mongoose.model<ISession>('Session', SessionSchema);

export interface IOtpLog extends Document {
  userId: mongoose.Types.ObjectId;
  email: string;
  phone?: string;
  channel: 'email' | 'sms' | 'dual';
  purpose: 'registration' | 'verification' | 'password_reset';
  status: 'sent' | 'verified' | 'expired' | 'failed';
  expiresAt: Date;
}

const OtpLogSchema = new Schema<IOtpLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, required: true, index: true },
    phone: { type: String },
    channel: { type: String, enum: ['email', 'sms', 'dual'], default: 'dual' },
    purpose: {
      type: String,
      enum: ['registration', 'verification', 'password_reset'],
      required: true,
    },
    status: {
      type: String,
      enum: ['sent', 'verified', 'expired', 'failed'],
      default: 'sent',
      index: true,
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export const OtpLogModel = mongoose.model<IOtpLog>('OtpLog', OtpLogSchema);
