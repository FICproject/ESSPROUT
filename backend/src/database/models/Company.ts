import mongoose, { Schema, type Document } from 'mongoose';
import type { CompanyVerificationStatus } from '@essprout/types';

export interface ICompany extends Document {
  name: string;
  legalName?: string;
  displayName?: string;
  businessType?: string;
  yearOfEstablishment?: number;
  pan?: string;
  gstin?: string;
  cinOrLlpin?: string;
  description?: string;
  country?: string;
  state?: string;
  city?: string;
  pinCode?: string;
  logoUrl?: string;
  email: string;
  phone: string;
  website?: string;
  industry: string;
  size?: string;
  location: string;
  locationId?: mongoose.Types.ObjectId;
  address?: string;
  ownerId: mongoose.Types.ObjectId;
  verificationStatus: CompanyVerificationStatus;
  verificationReason?: string;
  verificationHistory: Array<{
    status: CompanyVerificationStatus;
    reviewedBy: mongoose.Types.ObjectId;
    reviewedAt: Date;
    reason: string;
  }>;
  documentKeys: string[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true, index: true },
    legalName: { type: String, trim: true },
    displayName: { type: String, trim: true },
    businessType: { type: String, trim: true },
    yearOfEstablishment: { type: Number },
    pan: { type: String, uppercase: true, trim: true },
    gstin: { type: String, uppercase: true, trim: true },
    cinOrLlpin: { type: String, uppercase: true, trim: true },
    description: { type: String, trim: true },
    country: { type: String, trim: true, default: 'India' },
    state: { type: String, trim: true },
    city: { type: String, trim: true },
    pinCode: { type: String, trim: true },
    logoUrl: { type: String },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    website: { type: String },
    industry: { type: String, required: true, index: true },
    size: { type: String },
    location: { type: String, required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location', index: true },
    address: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended', 'docs_requested'],
      default: 'pending',
      index: true,
    },
    verificationReason: { type: String },
    verificationHistory: [
      {
        status: { type: String, required: true },
        reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reviewedAt: { type: Date, default: Date.now },
        reason: { type: String, required: true },
      },
    ],
    documentKeys: [{ type: String }],
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const CompanyModel = mongoose.model<ICompany>('Company', CompanySchema);
