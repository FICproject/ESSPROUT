import mongoose, { Schema, type Document } from 'mongoose';

export interface ICompanyBranch extends Document {
  companyId: mongoose.Types.ObjectId;
  name: string;
  code: string;
  contactNumber?: string;
  email?: string;
  location: string;
  address?: string;
  country?: string;
  state?: string;
  city?: string;
  pinCode?: string;
  hrManagerId?: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CompanyBranchSchema = new Schema<ICompanyBranch>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    contactNumber: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    location: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    country: { type: String, trim: true, default: 'India' },
    state: { type: String, trim: true },
    city: { type: String, trim: true },
    pinCode: { type: String, trim: true },
    hrManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

CompanyBranchSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const CompanyBranchModel = mongoose.model<ICompanyBranch>(
  'CompanyBranch',
  CompanyBranchSchema
);
