import mongoose, { Schema, type Document } from 'mongoose';

export type BranchApprovalStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'resubmission_required';

export interface IBranchVerificationHistoryItem {
  status: BranchApprovalStatus;
  action: string;
  actorId?: mongoose.Types.ObjectId;
  actorName?: string;
  remarks?: string;
  timestamp: Date;
}

export interface ICompanyBranch extends Document {
  companyId: mongoose.Types.ObjectId;
  name: string;
  code: string;
  contactNumber?: string;
  email?: string;
  location: string;
  address?: string;
  country?: string;
  state?: string;
  city?: string;
  pinCode?: string;
  aadhaarNumber?: string;
  aadhaarDocUrl?: string;
  panNumber?: string;
  panDocUrl?: string;
  incorporationDocUrl?: string;
  gstNumber?: string;
  cinNumber?: string;
  approvalStatus: BranchApprovalStatus;
  rejectionReason?: string;
  resubmissionNotes?: string;
  submittedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  rejectedAt?: Date;
  verificationHistory: IBranchVerificationHistoryItem[];
  hrManagerId?: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CompanyBranchSchema = new Schema<ICompanyBranch>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    contactNumber: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    location: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    country: { type: String, trim: true, default: 'India' },
    state: { type: String, trim: true },
    city: { type: String, trim: true },
    pinCode: { type: String, trim: true },
    aadhaarNumber: { type: String, trim: true },
    aadhaarDocUrl: { type: String },
    panNumber: { type: String, uppercase: true, trim: true },
    panDocUrl: { type: String },
    incorporationDocUrl: { type: String },
    gstNumber: { type: String, uppercase: true, trim: true },
    cinNumber: { type: String, uppercase: true, trim: true },
    approvalStatus: {
      type: String,
      enum: ['draft', 'pending_approval', 'approved', 'rejected', 'resubmission_required'],
      default: 'pending_approval',
      index: true,
    },
    rejectionReason: { type: String, trim: true },
    resubmissionNotes: { type: String, trim: true },
    submittedAt: { type: Date },
    reviewedAt: { type: Date },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectedAt: { type: Date },
    verificationHistory: [
      {
        status: {
          type: String,
          enum: ['draft', 'pending_approval', 'approved', 'rejected', 'resubmission_required'],
          required: true,
        },
        action: { type: String, required: true },
        actorId: { type: Schema.Types.ObjectId, ref: 'User' },
        actorName: { type: String },
        remarks: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    hrManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

CompanyBranchSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const CompanyBranchModel = mongoose.model<ICompanyBranch>(
  'CompanyBranch',
  CompanyBranchSchema
);
