import mongoose, { Schema, type Document } from 'mongoose';
import type { ApplicationStatus, HiringChannel } from '@essprout/types';

export interface IApplication extends Document {
  jobId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  hiringChannel: HiringChannel;
  status: ApplicationStatus;
  coverNote?: string;
  resumeKey?: string;
  questionAnswers?: Array<{
    questionId: string;
    prompt: string;
    answer: string;
  }>;
  applicationConsent: boolean;
  rejectionReason?: string;
  history: Array<{
    status: ApplicationStatus;
    changedBy: mongoose.Types.ObjectId;
    changedAt: Date;
    reason?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const ApplicationSchema = new Schema<IApplication>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'CompanyBranch', index: true },
    hiringChannel: { type: String, enum: ['direct', 'managed'], default: 'direct', index: true },
    status: {
      type: String,
      enum: [
        'applied',
        'under_review',
        'screening',
        'shortlisted',
        'interview_scheduled',
        'interview_completed',
        'selected',
        'offer_released',
        'offer_accepted',
        'joined',
        'rejected',
        'withdrawn',
        'on_hold',
        'not_attended',
      ],
      default: 'applied',
      index: true,
    },
    coverNote: { type: String },
    resumeKey: { type: String },
    questionAnswers: [
      {
        questionId: { type: String, required: true },
        prompt: { type: String, required: true },
        answer: { type: String, required: true },
      },
    ],
    applicationConsent: { type: Boolean, default: true },
    rejectionReason: { type: String },
    history: [
      {
        status: { type: String, required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        changedAt: { type: Date, default: Date.now },
        reason: { type: String },
      },
    ],
  },
  { timestamps: true }
);

ApplicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

export const ApplicationModel = mongoose.model<IApplication>('Application', ApplicationSchema);
