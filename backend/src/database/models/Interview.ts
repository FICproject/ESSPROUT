import mongoose, { Schema, type Document } from 'mongoose';

export interface IInterview extends Document {
  applicationId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  scheduledAt: Date;
  mode: 'online' | 'in_person' | 'phone';
  meetingLink?: string;
  interviewerName?: string;
  status: 'scheduled' | 'completed' | 'rescheduled' | 'cancelled';
  feedback?: string;
  createdAt: Date;
  updatedAt: Date;
}

const interviewSchema = new Schema<IInterview>(
  {
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    scheduledAt: { type: Date, required: true },
    mode: { type: String, enum: ['online', 'in_person', 'phone'], default: 'online' },
    meetingLink: { type: String },
    interviewerName: { type: String },
    status: { type: String, enum: ['scheduled', 'completed', 'rescheduled', 'cancelled'], default: 'scheduled' },
    feedback: { type: String },
  },
  { timestamps: true }
);

export const Interview = mongoose.model<IInterview>('Interview', interviewSchema);
