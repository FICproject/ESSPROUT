import mongoose, { Schema, type Document } from 'mongoose';
import type { HiringChannel, JobClassification, JobStatus } from '@essprout/types';

export interface IJob extends Document {
  title: string;
  category: string;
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
    pincode?: string;
  };
  screeningQuestions?: Array<{
    id: string;
    prompt: string;
    required: boolean;
  }>;
  allowReapplication: boolean;
  jobType: string;
  workMode: string;
  classification: JobClassification;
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
      pincode: { type: String },
    },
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
