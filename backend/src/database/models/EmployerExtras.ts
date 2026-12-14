import mongoose, { Schema, type Document } from 'mongoose';

export interface IEmployerUser extends Document {
  companyId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'company_owner' | 'employer_hr';
  isActive: boolean;
}

const EmployerUserSchema = new Schema<IEmployerUser>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['company_owner', 'employer_hr'], required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

EmployerUserSchema.index({ companyId: 1, userId: 1 }, { unique: true });

export const EmployerUserModel = mongoose.model<IEmployerUser>('EmployerUser', EmployerUserSchema);

export interface IEmployerDocument extends Document {
  companyId: mongoose.Types.ObjectId;
  uploadedBy: mongoose.Types.ObjectId;
  docType: 'gst' | 'pan' | 'incorporation' | 'other';
  fileName: string;
  s3Key: string;
  status: 'submitted' | 'verified' | 'rejected';
}

const EmployerDocumentSchema = new Schema<IEmployerDocument>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    docType: { type: String, enum: ['gst', 'pan', 'incorporation', 'other'], default: 'other' },
    fileName: { type: String, required: true },
    s3Key: { type: String, required: true },
    status: { type: String, enum: ['submitted', 'verified', 'rejected'], default: 'submitted' },
  },
  { timestamps: true }
);

export const EmployerDocumentModel = mongoose.model<IEmployerDocument>(
  'EmployerDocument',
  EmployerDocumentSchema
);

export interface IJobApproval extends Document {
  jobId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  actorId: mongoose.Types.ObjectId;
  action: string;
  fromStatus: string;
  toStatus: string;
  reason?: string;
}

const JobApprovalSchema = new Schema<IJobApproval>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    fromStatus: { type: String, required: true },
    toStatus: { type: String, required: true },
    reason: { type: String },
  },
  { timestamps: true }
);

export const JobApprovalModel = mongoose.model<IJobApproval>('JobApproval', JobApprovalSchema);
