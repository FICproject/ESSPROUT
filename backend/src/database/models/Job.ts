import mongoose, { Schema, type Document } from 'mongoose';
import type { HiringChannel, JobClassification, JobStatus } from '@essprout/types';

export interface IJob extends Document {
  title: string;
  category: string;
  department?: string;
  description: string;
  skills: string[];
  experienceMin: number;
  experienceMax: number;
  qualification: string;
  salaryMin?: number;
  salaryMax?: number;
  vacancies: number;
  location: string;
  locationId?: mongoose.Types.ObjectId;
  industry?: string;
  locationDetails?: {
    state?: string;
    district?: string;
    city?: string;
    area?: string;
    workAddress?: string;
    pincode?: string;
  };
  salaryPeriod?: string;
  salaryType?: string;
  salaryCurrency?: string;
  incentives?: string;
  benefits?: string[];
  showSalaryToCandidates?: boolean;
  preferredQualification?: string;
  preferredSkills?: string[];
  ageCriteria?: string;
  languages?: string[];
  certifications?: string[];
  responsibilities?: string[];
  dailyActivities?: string;
  softSkills?: string[];
  toolsAndTech?: string[];
  additionalRequirements?: string;
  expectedJoiningDate?: Date;
  resumeRequired?: boolean;
  additionalDocuments?: string;
  applicationInstructions?: string;
  interviewMode?: string;
  interviewRoundsCount?: number;
  interviewLocation?: string;
  interviewInstructions?: string;
  preferredInterviewProcess?: string;
  screeningQuestions?: Array<{
    id: string;
    prompt: string;
    required: boolean;
  }>;
  allowReapplication: boolean;
  jobType: string;
  workMode: string;
  classification: JobClassification;
  hotJobPackageId?: mongoose.Types.ObjectId;
  hotJobPaymentStatus: 'not_required' | 'pending' | 'paid' | 'failed' | 'refunded';
  hotJobAmountINR?: number;
  hotJobStartAt?: Date;
  hotJobExpiresAt?: Date;
  subscriptionId?: mongoose.Types.ObjectId;
  postingPaymentId?: mongoose.Types.ObjectId;
  originalJobAmountINR?: number;
  jobActivatedAt?: Date;
  jobExpiresAt?: Date;
  hotJobUpgradePaymentId?: mongoose.Types.ObjectId;
  hotJobUpgradeAmountINR?: number;
  hotJobUpgradeCalculation?: {
    normalJobFullPriceINR: number;
    hotJobFullPriceINR: number;
    totalValidityDays: number;
    remainingValidityDays: number;
    unusedNormalValueINR: number;
    remainingHotValueINR: number;
    upgradeAmountINR: number;
    calculatedAt: Date;
  };
  hiringChannel: HiringChannel;
  isFeatured: boolean;
  immediateJoining: boolean;
  applicationDeadline?: Date;
  companyId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  reviewedBy?: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  rejectedBy?: mongoose.Types.ObjectId;
  publishedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  publishedAt?: Date;
  approvalRemarks?: string;
  status: JobStatus;
  rejectionReason?: string;
  statusHistory: Array<{
    status: JobStatus;
    actorId: mongoose.Types.ObjectId;
    remarks?: string;
    timestamp: Date;
  }>;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const JobSchema = new Schema<IJob>(
  {
    title: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, index: true },
    department: { type: String, trim: true },
    description: { type: String, required: true },
    skills: [{ type: String, index: true }],
    experienceMin: { type: Number, default: 0 },
    experienceMax: { type: Number, default: 5 },
    qualification: { type: String, required: true },
    salaryMin: { type: Number },
    salaryMax: { type: Number },
    vacancies: { type: Number, default: 1, min: 1 },
    location: { type: String, required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location', index: true },
    industry: { type: String, index: true },
    locationDetails: {
      state: { type: String },
      district: { type: String },
      city: { type: String },
      area: { type: String },
      workAddress: { type: String },
      pincode: { type: String },
    },
    salaryPeriod: { type: String, default: 'Annual' },
    salaryType: { type: String, default: 'Fixed' },
    salaryCurrency: { type: String, default: 'INR' },
    incentives: { type: String },
    benefits: [{ type: String }],
    showSalaryToCandidates: { type: Boolean, default: true },
    preferredQualification: { type: String },
    preferredSkills: [{ type: String }],
    ageCriteria: { type: String },
    languages: [{ type: String }],
    certifications: [{ type: String }],
    responsibilities: [{ type: String }],
    dailyActivities: { type: String },
    softSkills: [{ type: String }],
    toolsAndTech: [{ type: String }],
    additionalRequirements: { type: String },
    expectedJoiningDate: { type: Date },
    resumeRequired: { type: Boolean, default: true },
    additionalDocuments: { type: String },
    applicationInstructions: { type: String },
    interviewMode: { type: String, default: 'Online' },
    interviewRoundsCount: { type: Number, default: 2 },
    interviewLocation: { type: String },
    interviewInstructions: { type: String },
    preferredInterviewProcess: { type: String },
    screeningQuestions: [
      {
        id: { type: String, required: true },
        prompt: { type: String, required: true },
        required: { type: Boolean, default: false },
      },
    ],
    allowReapplication: { type: Boolean, default: false },
    jobType: { type: String, required: true, index: true },
    workMode: { type: String, required: true, index: true },
    classification: { type: String, enum: ['normal', 'hot'], default: 'normal', index: true },
    hotJobPackageId: { type: Schema.Types.ObjectId, ref: 'HotJobPackage' },
    hotJobPaymentStatus: {
      type: String,
      enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
      default: 'not_required',
      index: true,
    },
    hotJobAmountINR: { type: Number },
    hotJobStartAt: { type: Date },
    hotJobExpiresAt: { type: Date, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription', index: true },
    postingPaymentId: { type: Schema.Types.ObjectId, ref: 'Payment', index: true },
    originalJobAmountINR: { type: Number },
    jobActivatedAt: { type: Date },
    jobExpiresAt: { type: Date, index: true },
    hotJobUpgradePaymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    hotJobUpgradeAmountINR: { type: Number },
    hotJobUpgradeCalculation: { type: Schema.Types.Mixed },
    hiringChannel: { type: String, enum: ['direct', 'managed'], default: 'direct', index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    immediateJoining: { type: Boolean, default: false },
    applicationDeadline: { type: Date },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'CompanyBranch', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    publishedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    publishedAt: { type: Date },
    approvalRemarks: { type: String },
    status: {
      type: String,
      enum: [
        'pending_approval',
        'approved',
        'published',
        'rejected',
        'paused',
        'expired',
        'closed',
        'draft',
      ],
      default: 'pending_approval',
      index: true,
    },
    rejectionReason: { type: String },
    statusHistory: [
      {
        status: { type: String, required: true },
        actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        remarks: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const JobModel = mongoose.model<IJob>('Job', JobSchema);
