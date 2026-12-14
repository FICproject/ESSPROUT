import mongoose, { Schema, type Document } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  logoUrl?: string;
  email: string;
  phone: string;
  website?: string;
  industry: string;
  size?: string;
  location: string;
  address?: string;
  ownerId: mongoose.Types.ObjectId;
  verificationStatus: 'Pending' | 'Approved' | 'Rejected' | 'Suspended' | 'DocsRequested';
  isDeleted: boolean;
}

const CompanySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true, index: true },
    logoUrl: { type: String },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    website: { type: String },
    industry: { type: String, required: true, index: true },
    size: { type: String },
    location: { type: String, required: true, index: true },
    address: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Suspended', 'DocsRequested'],
      default: 'Pending',
      index: true,
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const CompanyModel = mongoose.model<ICompany>('Company', CompanySchema);
