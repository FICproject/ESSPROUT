import mongoose, { Schema, type Document } from 'mongoose';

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
  jobType: string;
  workMode: string;
  classification: 'Normal' | 'Hot';
  isFeatured: boolean;
  immediateJoining: boolean;
  applicationDeadline?: Date;
  companyId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  status: 'Pending Approval' | 'Published' | 'Rejected' | 'Closed';
  rejectionReason?: string;
  isDeleted: boolean;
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
    jobType: { type: String, required: true, index: true },
    workMode: { type: String, required: true, index: true },
    classification: { type: String, enum: ['Normal', 'Hot'], default: 'Normal', index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    immediateJoining: { type: Boolean, default: false },
    applicationDeadline: { type: Date },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['Pending Approval', 'Published', 'Rejected', 'Closed'],
      default: 'Pending Approval',
      index: true,
    },
    rejectionReason: { type: String },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const JobModel = mongoose.model<IJob>('Job', JobSchema);
