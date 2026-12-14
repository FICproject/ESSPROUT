import mongoose, { Schema, type Document } from 'mongoose';

export interface ICandidateProfile extends Document {
  userId: mongoose.Types.ObjectId;
  headline?: string;
  skills: string[];
  experienceYears: number;
  qualification?: string;
  preferredLocations: string[];
  resumeS3Key?: string;
  freeTrialEndsAt: Date;
  isPremium: boolean;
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
    resumeS3Key: { type: String },
    freeTrialEndsAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
    isPremium: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const CandidateProfile = mongoose.model<ICandidateProfile>('CandidateProfile', candidateProfileSchema);
