import mongoose, { Schema, type Document } from 'mongoose';
import type { RecruitmentPipelineStage } from '@essprout/types';

export interface IManagedClient extends Document {
  companyId?: mongoose.Types.ObjectId;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  accountOwnerId?: mongoose.Types.ObjectId;
  serviceScope?: string;
  agreementStatus: 'active' | 'paused' | 'closed';
  feePercentage: number;
  contacts: Array<{
    name: string;
    email: string;
    phone: string;
    designation?: string;
  }>;
  agreements: Array<{
    title: string;
    feePercentage: number;
    billingMilestones?: string;
    validUntil?: Date;
    status: 'draft' | 'active' | 'expired';
  }>;
  communications: Array<{
    senderId: mongoose.Types.ObjectId;
    channel: string;
    message: string;
    sentAt: Date;
  }>;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ManagedClientSchema = new Schema<IManagedClient>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    companyName: { type: String, required: true, trim: true, index: true },
    contactName: { type: String, required: true, trim: true },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    contactPhone: { type: String, required: true },
    location: { type: String, required: true },
    accountOwnerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    serviceScope: { type: String, default: 'End-to-End Managed Recruitment' },
    agreementStatus: {
      type: String,
      enum: ['active', 'paused', 'closed'],
      default: 'active',
      index: true,
    },
    feePercentage: { type: Number, default: 8.33 },
    contacts: [
      {
        name: { type: String, required: true },
        email: { type: String, required: true },
        phone: { type: String, required: true },
        designation: { type: String },
      },
    ],
    agreements: [
      {
        title: { type: String, required: true },
        feePercentage: { type: Number, default: 8.33 },
        billingMilestones: { type: String },
        validUntil: { type: Date },
        status: { type: String, enum: ['draft', 'active', 'expired'], default: 'active' },
      },
    ],
    communications: [
      {
        senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        channel: { type: String, default: 'email' },
        message: { type: String, required: true },
        sentAt: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const ManagedClient = mongoose.model<IManagedClient>('ManagedClient', ManagedClientSchema);

export interface IManagedRequirement extends Document {
  clientId: mongoose.Types.ObjectId;
  recruitmentRequestId?: mongoose.Types.ObjectId;
  title: string;
  location: string;
  openings: number;
  skills: string[];
  salaryMinINR?: number;
  salaryMaxINR?: number;
  assignedRecruiterId?: mongoose.Types.ObjectId;
  assignedTeam?: string;
  branchId?: mongoose.Types.ObjectId;
  targetDate?: Date;
  assignmentHistory: Array<{
    assignedTo: mongoose.Types.ObjectId;
    assignedBy: mongoose.Types.ObjectId;
    assignedAt: Date;
    reason?: string;
  }>;
  status: 'open' | 'on_hold' | 'filled' | 'closed';
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ManagedRequirementSchema = new Schema<IManagedRequirement>(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient', required: true, index: true },
    recruitmentRequestId: { type: Schema.Types.ObjectId, ref: 'RecruitmentRequest', index: true },
    title: { type: String, required: true, trim: true, index: true },
    location: { type: String, required: true },
    openings: { type: Number, default: 1, min: 1 },
    skills: [{ type: String }],
    salaryMinINR: { type: Number },
    salaryMaxINR: { type: Number },
    assignedRecruiterId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    assignedTeam: { type: String },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    targetDate: { type: Date },
    assignmentHistory: [
      {
        assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        assignedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        assignedAt: { type: Date, default: Date.now },
        reason: { type: String },
      },
    ],
    status: {
      type: String,
      enum: ['open', 'on_hold', 'filled', 'closed'],
      default: 'open',
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const ManagedRequirement = mongoose.model<IManagedRequirement>(
  'ManagedRequirement',
  ManagedRequirementSchema
);

export interface ICandidateSubmission extends Document {
  requirementId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  recruiterId: mongoose.Types.ObjectId;
  hiringChannel: 'managed';
  stage: RecruitmentPipelineStage;
  sourceChannel: string;
  contactAttempts: number;
  lastOutcome?: string;
  nextFollowUpAt?: Date;
  submittedAt?: Date;
  submittedBy?: mongoose.Types.ObjectId;
  notes?: string;
  activities: Array<{
    actorId: mongoose.Types.ObjectId;
    type: 'call' | 'email' | 'whatsapp' | 'note';
    outcome: string;
    notes?: string;
    nextFollowUpAt?: Date;
    createdAt: Date;
  }>;
  stageHistory: Array<{
    stage: RecruitmentPipelineStage;
    changedBy: mongoose.Types.ObjectId;
    changedAt: Date;
    reason?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const CandidateSubmissionSchema = new Schema<ICandidateSubmission>(
  {
    requirementId: {
      type: Schema.Types.ObjectId,
      ref: 'ManagedRequirement',
      required: true,
      index: true,
    },
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recruiterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hiringChannel: { type: String, enum: ['managed'], default: 'managed', immutable: true },
    stage: {
      type: String,
      enum: [
        'new_candidate',
        'contacted',
        'counselling',
        'screening',
        'shortlisted',
        'submitted',
        'interview',
        'selected',
        'offer',
        'joined',
      ],
      default: 'new_candidate',
      index: true,
    },
    sourceChannel: { type: String, default: 'essprout_pool' },
    contactAttempts: { type: Number, default: 0 },
    lastOutcome: { type: String },
    nextFollowUpAt: { type: Date, index: true },
    submittedAt: { type: Date },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
    activities: [
      {
        actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        type: { type: String, enum: ['call', 'email', 'whatsapp', 'note'], default: 'call' },
        outcome: { type: String, required: true },
        notes: { type: String },
        nextFollowUpAt: { type: Date },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    stageHistory: [
      {
        stage: { type: String, required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        changedAt: { type: Date, default: Date.now },
        reason: { type: String },
      },
    ],
  },
  { timestamps: true }
);

CandidateSubmissionSchema.index({ requirementId: 1, candidateId: 1 }, { unique: true });

export const CandidateSubmission = mongoose.model<ICandidateSubmission>(
  'CandidateSubmission',
  CandidateSubmissionSchema
);

export interface ICounsellingSession extends Document {
  candidateId: mongoose.Types.ObjectId;
  submissionId?: mongoose.Types.ObjectId;
  counsellorId: mongoose.Types.ObjectId;
  sessionDate: Date;
  channel: 'phone' | 'video' | 'in_person';
  jobTermsDisclosed: boolean;
  candidateQuestions?: string;
  notes: string;
  outcome: 'Interested' | 'Not Interested' | 'Unreachable' | 'Follow-up' | 'ready' | 'needs_upskilling' | 'follow_up';
  candidateConsentCaptured: boolean;
  nextFollowUpAt?: Date;
  createdAt: Date;
}

const CounsellingSessionSchema = new Schema<ICounsellingSession>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    submissionId: { type: Schema.Types.ObjectId, ref: 'CandidateSubmission', index: true },
    counsellorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sessionDate: { type: Date, default: Date.now },
    channel: { type: String, enum: ['phone', 'video', 'in_person'], default: 'phone' },
    jobTermsDisclosed: { type: Boolean, default: true },
    candidateQuestions: { type: String },
    notes: { type: String, required: true },
    outcome: {
      type: String,
      enum: [
        'Interested',
        'Not Interested',
        'Unreachable',
        'Follow-up',
        'ready',
        'needs_upskilling',
        'follow_up',
      ],
      default: 'Interested',
    },
    candidateConsentCaptured: { type: Boolean, default: false },
    nextFollowUpAt: { type: Date },
  },
  { timestamps: true }
);

export const CounsellingSession = mongoose.model<ICounsellingSession>(
  'CounsellingSession',
  CounsellingSessionSchema
);

export interface IScreeningReview extends Document {
  candidateId: mongoose.Types.ObjectId;
  submissionId?: mongoose.Types.ObjectId;
  reviewerId: mongoose.Types.ObjectId;
  educationVerified: boolean;
  qualificationVerified: boolean;
  experienceVerified: boolean;
  skillsVerified: boolean;
  locationVerified: boolean;
  jobCriteriaVerified: boolean;
  skillsScore: number;
  outcome: 'Pass' | 'Fail' | 'Pending' | 'Clarification Needed';
  remarks: string;
  passed: boolean;
  createdAt: Date;
}

const ScreeningReviewSchema = new Schema<IScreeningReview>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    submissionId: { type: Schema.Types.ObjectId, ref: 'CandidateSubmission', index: true },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    educationVerified: { type: Boolean, default: false },
    qualificationVerified: { type: Boolean, default: false },
    experienceVerified: { type: Boolean, default: false },
    skillsVerified: { type: Boolean, default: false },
    locationVerified: { type: Boolean, default: false },
    jobCriteriaVerified: { type: Boolean, default: false },
    skillsScore: { type: Number, min: 0, max: 10, default: 7 },
    outcome: {
      type: String,
      enum: ['Pass', 'Fail', 'Pending', 'Clarification Needed'],
      default: 'Pass',
    },
    remarks: { type: String, required: true },
    passed: { type: Boolean, required: true },
  },
  { timestamps: true }
);

export const ScreeningReview = mongoose.model<IScreeningReview>(
  'ScreeningReview',
  ScreeningReviewSchema
);

export interface IPlacementOffer extends Document {
  submissionId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  offeredCTCINR: number;
  joiningDate: Date;
  offerLetterS3Key?: string;
  status: 'issued' | 'accepted' | 'declined' | 'joined';
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PlacementOfferSchema = new Schema<IPlacementOffer>(
  {
    submissionId: {
      type: Schema.Types.ObjectId,
      ref: 'CandidateSubmission',
      required: true,
      unique: true,
    },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'ManagedClient', required: true, index: true },
    offeredCTCINR: { type: Number, required: true },
    joiningDate: { type: Date, required: true },
    offerLetterS3Key: { type: String },
    status: {
      type: String,
      enum: ['issued', 'accepted', 'declined', 'joined'],
      default: 'issued',
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const PlacementOffer = mongoose.model<IPlacementOffer>(
  'PlacementOffer',
  PlacementOfferSchema
);
