import mongoose, { Schema, type Document } from 'mongoose';

export interface IEducationItem {
  degree: string;
  institution: string;
  fieldOfStudy?: string;
  startYear?: number;
  endYear?: number;
  grade?: string;
}

export interface IExperienceItem {
  title: string;
  company: string;
  location?: string;
  startDate: Date;
  endDate?: Date;
  isCurrent: boolean;
  description?: string;
}

export interface IResumeVersion {
  version: number;
  s3Key: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  isPrimary: boolean;
  uploadedAt: Date;
}

export interface ICandidateDocument {
  category: 'photo' | 'certificate' | 'id_proof' | 'other';
  title: string;
  s3Key: string;
  uploadedAt: Date;
}

export interface ICandidateProfile extends Document {
  userId: mongoose.Types.ObjectId;
  headline?: string;
  skills: string[];
  experienceYears: number;
  qualification?: string;
  preferredLocations: string[];
  currentCity?: string;
  expectedSalaryINR?: number;
  noticePeriodDays?: number;
  resumeS3Key?: string;
  education: IEducationItem[];
  experience: IExperienceItem[];
  certifications: Array<{ name: string; issuer?: string; year?: number }>;
  languages: string[];
  resumes: IResumeVersion[];
  documents: ICandidateDocument[];
  savedJobs: mongoose.Types.ObjectId[];
  freeTrialEndsAt: Date;
  isPremium: boolean;
  privacySettings: {
    profileVisibility: 'public' | 'employers_only' | 'private';
    managedRecruitmentConsent: boolean;
    communicationConsent: boolean;
    updatedAt: Date;
  };
  supportFlag?: {
    isFlagged: boolean;
    reason?: string;
    flaggedBy?: mongoose.Types.ObjectId;
    flaggedAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const candidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    headline: { type: String },
    skills: [{ type: String, index: true }],
    experienceYears: { type: Number, default: 0 },
    qualification: { type: String },
    preferredLocations: [{ type: String }],
    currentCity: { type: String },
    expectedSalaryINR: { type: Number },
    noticePeriodDays: { type: Number, default: 0 },
    resumeS3Key: { type: String },
    education: [
      {
        degree: { type: String, required: true },
        institution: { type: String, required: true },
        fieldOfStudy: { type: String },
        startYear: { type: Number },
        endYear: { type: Number },
        grade: { type: String },
      },
    ],
    experience: [
      {
        title: { type: String, required: true },
        company: { type: String, required: true },
        location: { type: String },
        startDate: { type: Date, required: true },
        endDate: { type: Date },
        isCurrent: { type: Boolean, default: false },
        description: { type: String },
      },
    ],
    certifications: [
      {
        name: { type: String, required: true },
        issuer: { type: String },
        year: { type: Number },
      },
    ],
    languages: [{ type: String }],
    resumes: [
      {
        version: { type: Number, required: true },
        s3Key: { type: String, required: true },
        fileName: { type: String, required: true },
        mimeType: { type: String, default: 'application/pdf' },
        sizeBytes: { type: Number, default: 0 },
        isPrimary: { type: Boolean, default: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    documents: [
      {
        category: { type: String, enum: ['photo', 'certificate', 'id_proof', 'other'], required: true },
        title: { type: String, required: true },
        s3Key: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    savedJobs: [{ type: Schema.Types.ObjectId, ref: 'Job' }],
    freeTrialEndsAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
    isPremium: { type: Boolean, default: false },
    privacySettings: {
      profileVisibility: {
        type: String,
        enum: ['public', 'employers_only', 'private'],
        default: 'employers_only',
      },
      managedRecruitmentConsent: { type: Boolean, default: true },
      communicationConsent: { type: Boolean, default: true },
      updatedAt: { type: Date, default: Date.now },
    },
    supportFlag: {
      isFlagged: { type: Boolean, default: false },
      reason: { type: String },
      flaggedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      flaggedAt: { type: Date },
    },
  },
  { timestamps: true }
);

export const CandidateProfile = mongoose.model<ICandidateProfile>(
  'CandidateProfile',
  candidateProfileSchema
);
