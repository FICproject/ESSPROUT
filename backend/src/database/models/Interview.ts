import mongoose, { Schema, type Document } from 'mongoose';
import type { HiringChannel, InterviewMode, InterviewStatus } from '@essprout/types';

export interface IInterviewRound {
  roundNumber: number;
  roundName: string;
  scheduledAt: Date;
  mode: InterviewMode;
  venue?: string;
  meetingLink?: string;
  interviewerName?: string;
  status: InterviewStatus;
  attendanceStatus: 'pending' | 'attended' | 'not_attended';
}

export interface IInterviewFeedback {
  reviewerId: mongoose.Types.ObjectId;
  rating: number;
  strengths?: string;
  concerns?: string;
  recommendation: 'proceed' | 'hold' | 'reject';
  notes: string;
  submittedAt: Date;
}

export interface IInterview extends Document {
  hiringChannel: HiringChannel;
  applicationId?: mongoose.Types.ObjectId;
  submissionId?: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  jobId?: mongoose.Types.ObjectId;
  requirementId?: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  scheduledAt: Date;
  mode: InterviewMode;
  venue?: string;
  meetingLink?: string;
  interviewerName?: string;
  status: InterviewStatus;
  feedback?: string;
  rounds: IInterviewRound[];
  feedbacks: IInterviewFeedback[];
  createdAt: Date;
  updatedAt: Date;
}

const interviewSchema = new Schema<IInterview>(
  {
    hiringChannel: { type: String, enum: ['direct', 'managed'], default: 'direct', index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', index: true },
    submissionId: { type: Schema.Types.ObjectId, ref: 'CandidateSubmission', index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
    requirementId: { type: Schema.Types.ObjectId, ref: 'ManagedRequirement' },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient', index: true },
    scheduledAt: { type: Date, required: true },
    mode: { type: String, enum: ['online', 'in_person', 'phone'], default: 'online' },
    venue: { type: String },
    meetingLink: { type: String },
    interviewerName: { type: String },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'rescheduled', 'cancelled', 'not_attended'],
      default: 'scheduled',
      index: true,
    },
    feedback: { type: String },
    rounds: [
      {
        roundNumber: { type: Number, required: true },
        roundName: { type: String, required: true },
        scheduledAt: { type: Date, required: true },
        mode: { type: String, enum: ['online', 'in_person', 'phone'], default: 'online' },
        venue: { type: String },
        meetingLink: { type: String },
        interviewerName: { type: String },
        status: {
          type: String,
          enum: ['scheduled', 'completed', 'rescheduled', 'cancelled', 'not_attended'],
          default: 'scheduled',
        },
        attendanceStatus: {
          type: String,
          enum: ['pending', 'attended', 'not_attended'],
          default: 'pending',
        },
      },
    ],
    feedbacks: [
      {
        reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        rating: { type: Number, min: 1, max: 5, required: true },
        strengths: { type: String },
        concerns: { type: String },
        recommendation: { type: String, enum: ['proceed', 'hold', 'reject'], required: true },
        notes: { type: String, required: true },
        submittedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const Interview = mongoose.model<IInterview>('Interview', interviewSchema);
