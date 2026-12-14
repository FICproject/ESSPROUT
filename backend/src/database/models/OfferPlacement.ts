import mongoose, { Schema, type Document } from 'mongoose';
import type { HiringChannel } from '@essprout/types';

export interface IOffer extends Document {
  hiringChannel: HiringChannel;
  applicationId?: mongoose.Types.ObjectId;
  submissionId?: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  offeredCTCINR: number;
  joiningDate: Date;
  offerLetterS3Key?: string;
  preJoiningMilestones: string[];
  status: 'released' | 'accepted' | 'declined' | 'withdrawn';
  candidateResponseNote?: string;
  candidateRespondedAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OfferSchema = new Schema<IOffer>(
  {
    hiringChannel: { type: String, enum: ['direct', 'managed'], required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', index: true },
    submissionId: { type: Schema.Types.ObjectId, ref: 'CandidateSubmission', index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient', index: true },
    offeredCTCINR: { type: Number, required: true },
    joiningDate: { type: Date, required: true },
    offerLetterS3Key: { type: String },
    preJoiningMilestones: [{ type: String }],
    status: {
      type: String,
      enum: ['released', 'accepted', 'declined', 'withdrawn'],
      default: 'released',
      index: true,
    },
    candidateResponseNote: { type: String },
    candidateRespondedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const OfferModel = mongoose.model<IOffer>('Offer', OfferSchema);

export interface IPlacement extends Document {
  offerId: mongoose.Types.ObjectId;
  hiringChannel: HiringChannel;
  applicationId?: mongoose.Types.ObjectId;
  submissionId?: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  joiningConfirmedByCandidate: boolean;
  joiningConfirmedAt?: Date;
  employerVerificationEvidence?: string;
  employerVerifiedBy?: mongoose.Types.ObjectId;
  employerVerifiedAt?: Date;
  status: 'pending_joining' | 'joined_verified' | 'closed';
  financeBillingTriggered: boolean;
  closedAt?: Date;
  closedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PlacementSchema = new Schema<IPlacement>(
  {
    offerId: { type: Schema.Types.ObjectId, ref: 'Offer', required: true, unique: true },
    hiringChannel: { type: String, enum: ['direct', 'managed'], required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', index: true },
    submissionId: { type: Schema.Types.ObjectId, ref: 'CandidateSubmission', index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient', index: true },
    joiningConfirmedByCandidate: { type: Boolean, default: false },
    joiningConfirmedAt: { type: Date },
    employerVerificationEvidence: { type: String },
    employerVerifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    employerVerifiedAt: { type: Date },
    status: {
      type: String,
      enum: ['pending_joining', 'joined_verified', 'closed'],
      default: 'pending_joining',
      index: true,
    },
    financeBillingTriggered: { type: Boolean, default: false },
    closedAt: { type: Date },
    closedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PlacementModel = mongoose.model<IPlacement>('Placement', PlacementSchema);
