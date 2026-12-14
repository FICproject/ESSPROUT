import mongoose, { Schema, type Document } from 'mongoose';
import type { RecruitmentRequestStatus } from '@essprout/types';

export interface IRecruitmentRequest extends Document {
  companyId: mongoose.Types.ObjectId;
  requestedBy: mongoose.Types.ObjectId;
  jobTitle: string;
  headcount: number;
  description: string;
  skills: string[];
  qualifications: string;
  experienceMin: number;
  experienceMax: number;
  salaryMinINR?: number;
  salaryMaxINR?: number;
  location: string;
  workMode: string;
  targetDate?: Date;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: RecruitmentRequestStatus;
  invoiceStatus: 'pending' | 'issued' | 'paid';
  statusHistory: Array<{
    status: RecruitmentRequestStatus;
    changedBy: mongoose.Types.ObjectId;
    changedAt: Date;
    note?: string;
  }>;
  communications: Array<{
    senderId: mongoose.Types.ObjectId;
    senderRole: string;
    message: string;
    sentAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const RecruitmentRequestSchema = new Schema<IRecruitmentRequest>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    jobTitle: { type: String, required: true, trim: true },
    headcount: { type: Number, default: 1, min: 1 },
    description: { type: String, required: true },
    skills: [{ type: String }],
    qualifications: { type: String, required: true },
    experienceMin: { type: Number, default: 0 },
    experienceMax: { type: Number, default: 5 },
    salaryMinINR: { type: Number },
    salaryMaxINR: { type: Number },
    location: { type: String, required: true },
    workMode: { type: String, default: 'On-site' },
    targetDate: { type: Date },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    status: {
      type: String,
      enum: [
        'submitted',
        'review',
        'commercial_confirmation',
        'active',
        'on_hold',
        'fulfilled',
        'cancelled',
      ],
      default: 'submitted',
      index: true,
    },
    invoiceStatus: { type: String, enum: ['pending', 'issued', 'paid'], default: 'pending' },
    statusHistory: [
      {
        status: { type: String, required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        changedAt: { type: Date, default: Date.now },
        note: { type: String },
      },
    ],
    communications: [
      {
        senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        senderRole: { type: String, required: true },
        message: { type: String, required: true },
        sentAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const RecruitmentRequestModel = mongoose.model<IRecruitmentRequest>(
  'RecruitmentRequest',
  RecruitmentRequestSchema
);
