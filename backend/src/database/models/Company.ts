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
  tan?: string;
  description?: string;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  areaStreet?: string;
  pinCode?: string;
  totalEmployees?: number;
  businessCategory?: string;
  linkedinUrl?: string;
  socialLinks?: string;
  contactPersonName?: string;
  contactPersonDesignation?: string;
  contactPersonEmail?: string;
  contactPersonPhone?: string;
  contactPersonAltPhone?: string;
  coverImageUrl?: string;
  aboutCompany?: string;
  mission?: string;
  vision?: string;
  productsServices?: string;
  headquarters?: string;
  workEnvironment?: string;
  workingDays?: string;
  officeTimings?: string;
  benefits?: string;
  founderName?: string;
  ceoName?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  workplaceType?: 'Office' | 'Remote' | 'Hybrid';
  profileStatus: 'incomplete' | 'completed';
  profileCompletionPercent: number;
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
  documents?: Array<{ docType: string; fileName: string; url: string; s3Key?: string }>;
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
    tan: { type: String, uppercase: true, trim: true },
    description: { type: String, trim: true },
    country: { type: String, trim: true, default: 'India' },
    state: { type: String, trim: true },
    district: { type: String, trim: true },
    city: { type: String, trim: true },
    areaStreet: { type: String, trim: true },
    pinCode: { type: String, trim: true },
    totalEmployees: { type: Number },
    businessCategory: { type: String, trim: true },
    linkedinUrl: { type: String, trim: true },
    socialLinks: { type: String, trim: true },
    contactPersonName: { type: String, trim: true },
    contactPersonDesignation: { type: String, trim: true },
    contactPersonEmail: { type: String, lowercase: true, trim: true },
    contactPersonPhone: { type: String, trim: true },
    contactPersonAltPhone: { type: String, trim: true },
    coverImageUrl: { type: String },
    aboutCompany: { type: String, trim: true },
    mission: { type: String, trim: true },
    vision: { type: String, trim: true },
    productsServices: { type: String, trim: true },
    headquarters: { type: String, trim: true },
    workEnvironment: { type: String, trim: true },
    workingDays: { type: String, trim: true },
    officeTimings: { type: String, trim: true },
    benefits: { type: String, trim: true },
    founderName: { type: String, trim: true },
    ceoName: { type: String, trim: true },
    facebookUrl: { type: String, trim: true },
    instagramUrl: { type: String, trim: true },
    workplaceType: { type: String, enum: ['Office', 'Remote', 'Hybrid'] },
    profileStatus: {
      type: String,
      enum: ['incomplete', 'completed'],
      default: 'incomplete',
      index: true,
    },
    profileCompletionPercent: { type: Number, default: 0, min: 0, max: 100 },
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
    documents: [
      {
        docType: { type: String },
        fileName: { type: String },
        url: { type: String },
        s3Key: { type: String },
      },
    ],
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const CompanyModel = mongoose.model<ICompany>('Company', CompanySchema);
