import mongoose, { Schema, type Document } from 'mongoose';

export interface ICandidateLead extends Document {
  fullName: string;
  email: string;
  phone: string;
  alternativePhone?: string;
  age?: number;
  gender?: string;
  qualification: string;
  specialization?: string;
  college?: string;
  graduationYear?: string;
  skills: string[];
  softSkills?: string[];
  certifications?: string[];
  languagesKnown?: string[];
  experienceYears: number;
  previousCompany?: string;
  designation?: string;
  currentSalary?: string;
  expectedSalary?: string;
  noticePeriod?: string;
  preferredRole?: string;
  preferredIndustry?: string;
  employmentType?: string;
  category: string;
  location: string;
  preferredLocation?: string;
  notes?: string;
  resumeKey?: string;
  resumeName?: string;
  extractedText?: string;
  extractionConfidence?: number;
  extractionStatus: 'uploaded' | 'processing' | 'extraction_completed' | 'review_required' | 'failed';
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  source: 'excel' | 'pdf' | 'ocr' | 'word' | 'csv' | 'image' | 'resume' | 'manual';
  isActive: boolean;
  uploadedBy?: mongoose.Types.ObjectId;
  accessedByCompanies: Array<{
    companyId: mongoose.Types.ObjectId;
    accessedAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const CandidateLeadSchema = new Schema<ICandidateLead>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    phone: { type: String, required: true, trim: true, index: true },
    alternativePhone: { type: String, trim: true },
    age: { type: Number, min: 14, max: 100 },
    gender: { type: String, trim: true },
    qualification: { type: String, default: 'Graduate', trim: true },
    specialization: { type: String, trim: true },
    college: { type: String, trim: true },
    graduationYear: { type: String, trim: true },
    skills: [{ type: String, trim: true }],
    softSkills: [{ type: String, trim: true }],
    certifications: [{ type: String, trim: true }],
    languagesKnown: [{ type: String, trim: true }],
    experienceYears: { type: Number, default: 0, min: 0 },
    previousCompany: { type: String, trim: true },
    designation: { type: String, trim: true },
    currentSalary: { type: String, trim: true },
    expectedSalary: { type: String, trim: true },
    noticePeriod: { type: String, trim: true },
    preferredRole: { type: String, trim: true },
    preferredIndustry: { type: String, trim: true },
    employmentType: { type: String, trim: true },
    category: { type: String, default: 'General', trim: true, index: true },
    location: { type: String, default: 'India', trim: true, index: true },
    preferredLocation: { type: String, trim: true },
    notes: { type: String, trim: true },
    resumeKey: { type: String },
    resumeName: { type: String },
    extractedText: { type: String },
    extractionConfidence: { type: Number, min: 0, max: 100 },
    extractionStatus: {
      type: String,
      enum: ['uploaded', 'processing', 'extraction_completed', 'review_required', 'failed'],
      default: 'review_required',
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, trim: true },
    source: {
      type: String,
      enum: ['excel', 'pdf', 'ocr', 'word', 'csv', 'image', 'resume', 'manual'],
      default: 'manual',
    },
    isActive: { type: Boolean, default: true, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    accessedByCompanies: [
      {
        companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
        accessedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const CandidateLeadModel = mongoose.model<ICandidateLead>(
  'CandidateLead',
  CandidateLeadSchema
);

export interface ILeadExtractionHistory extends Document {
  employerId?: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  subscriptionId?: mongoose.Types.ObjectId;
  extractedLeadIds: mongoose.Types.ObjectId[];
  count: number;
  remainingBalanceAfter: number;
  status: 'completed' | 'failed';
  extractedByUserId: mongoose.Types.ObjectId;
  extractedByRole: string;
  createdAt: Date;
}

const LeadExtractionHistorySchema = new Schema<ILeadExtractionHistory>(
  {
    employerId: { type: Schema.Types.ObjectId, ref: 'User' },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'CompanyBranch' },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    extractedLeadIds: [{ type: Schema.Types.ObjectId, ref: 'CandidateLead' }],
    count: { type: Number, required: true, default: 0 },
    remainingBalanceAfter: { type: Number, required: true, default: 0 },
    status: { type: String, enum: ['completed', 'failed'], default: 'completed' },
    extractedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    extractedByRole: { type: String, required: true },
  },
  { timestamps: true }
);

export const LeadExtractionHistoryModel = mongoose.model<ILeadExtractionHistory>(
  'LeadExtractionHistory',
  LeadExtractionHistorySchema
);

export interface IHrLeadPermission extends Document {
  companyId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  allowHrEmployeesToExtract: boolean;
  updatedByManagerId: mongoose.Types.ObjectId;
}

const HrLeadPermissionSchema = new Schema<IHrLeadPermission>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'CompanyBranch', index: true },
    allowHrEmployeesToExtract: { type: Boolean, default: false },
    updatedByManagerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const HrLeadPermissionModel = mongoose.model<IHrLeadPermission>(
  'HrLeadPermission',
  HrLeadPermissionSchema
);

export interface ILeadMatchingWeights {
  skills: number;
  experience: number;
  designation: number;
  industry: number;
  location: number;
  education: number;
}

export interface ILeadEnabledCriteria {
  skills: boolean;
  experience: boolean;
  designation: boolean;
  industry: boolean;
  location: boolean;
  education: boolean;
}

export interface ILeadMatchingConfig extends Document {
  key: string;
  matchedThreshold: number;
  almostMatchedThreshold: number;
  weights: ILeadMatchingWeights;
  enabledCriteria: ILeadEnabledCriteria;
  maxResultsPerRequest: number;
  requireAdminReview: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const LeadMatchingConfigSchema = new Schema<ILeadMatchingConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    matchedThreshold: { type: Number, default: 85, min: 1, max: 100 },
    almostMatchedThreshold: { type: Number, default: 60, min: 0, max: 99 },
    weights: {
      skills: { type: Number, default: 30, min: 0, max: 100 },
      experience: { type: Number, default: 20, min: 0, max: 100 },
      designation: { type: Number, default: 20, min: 0, max: 100 },
      industry: { type: Number, default: 10, min: 0, max: 100 },
      location: { type: Number, default: 10, min: 0, max: 100 },
      education: { type: Number, default: 10, min: 0, max: 100 },
    },
    enabledCriteria: {
      skills: { type: Boolean, default: true },
      experience: { type: Boolean, default: true },
      designation: { type: Boolean, default: true },
      industry: { type: Boolean, default: true },
      location: { type: Boolean, default: true },
      education: { type: Boolean, default: true },
    },
    maxResultsPerRequest: { type: Number, default: 50, min: 1, max: 500 },
    requireAdminReview: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const LeadMatchingConfigModel = mongoose.model<ILeadMatchingConfig>(
  'LeadMatchingConfig',
  LeadMatchingConfigSchema
);

export interface ILeadExtractionRequirements {
  jobRole?: string;
  skills: string[];
  industry?: string;
  minExperience?: number;
  maxExperience?: number;
  location?: string;
  education?: string;
  employmentType?: string;
  minSalary?: number;
  maxSalary?: number;
  leadsRequired?: number;
  additionalRequirements?: string;
}

export interface ILeadMatchEntry {
  leadId: mongoose.Types.ObjectId;
  score: number;
  matchedCriteria: string[];
  missingCriteria: string[];
  explanation: string;
}

export type LeadExtractionRequestStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'no_matches_found'
  | 'failed';

export interface ILeadExtractionRequest extends Document {
  employerId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  subscriptionId?: mongoose.Types.ObjectId;
  requirements: ILeadExtractionRequirements;
  status: LeadExtractionRequestStatus;
  requiresAdminReview: boolean;
  adminReviewedAt?: Date;
  adminReviewedBy?: mongoose.Types.ObjectId;
  adminNotes?: string;
  matchedLeads: ILeadMatchEntry[];
  almostMatchedLeads: ILeadMatchEntry[];
  totalMatched: number;
  totalAlmostMatched: number;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LeadMatchEntrySchema = new Schema<ILeadMatchEntry>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'CandidateLead', required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    matchedCriteria: [{ type: String }],
    missingCriteria: [{ type: String }],
    explanation: { type: String, required: true },
  },
  { _id: false }
);

const LeadExtractionRequestSchema = new Schema<ILeadExtractionRequest>(
  {
    employerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    requirements: {
      jobRole: { type: String, trim: true },
      skills: [{ type: String, trim: true }],
      industry: { type: String, trim: true },
      minExperience: { type: Number, min: 0 },
      maxExperience: { type: Number, min: 0 },
      location: { type: String, trim: true },
      education: { type: String, trim: true },
      employmentType: { type: String, trim: true },
      minSalary: { type: Number, min: 0 },
      maxSalary: { type: Number, min: 0 },
      leadsRequired: { type: Number, min: 1 },
      additionalRequirements: { type: String, trim: true },
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'no_matches_found', 'failed'],
      default: 'pending',
      index: true,
    },
    requiresAdminReview: { type: Boolean, default: false },
    adminReviewedAt: { type: Date },
    adminReviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    adminNotes: { type: String, trim: true },
    matchedLeads: [LeadMatchEntrySchema],
    almostMatchedLeads: [LeadMatchEntrySchema],
    totalMatched: { type: Number, default: 0 },
    totalAlmostMatched: { type: Number, default: 0 },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

export const LeadExtractionRequestModel = mongoose.model<ILeadExtractionRequest>(
  'LeadExtractionRequest',
  LeadExtractionRequestSchema
);
