import mongoose, { Schema, type Document } from 'mongoose';

export interface IDuplicateFlag extends Document {
  primaryCandidateId: mongoose.Types.ObjectId;
  matchedCandidateId: mongoose.Types.ObjectId;
  matchReason: string;
  confidence: 'low' | 'medium' | 'high';
  status: 'pending_review' | 'confirmed_separate' | 'escalated' | 'dismissed';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewerNotes?: string;
  reviewedAt?: Date;
}

const DuplicateFlagSchema = new Schema<IDuplicateFlag>(
  {
    primaryCandidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    matchedCandidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    matchReason: { type: String, required: true },
    confidence: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: {
      type: String,
      enum: ['pending_review', 'confirmed_separate', 'escalated', 'dismissed'],
      default: 'pending_review',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewerNotes: { type: String },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

DuplicateFlagSchema.index({ primaryCandidateId: 1, matchedCandidateId: 1 }, { unique: true });

export const DuplicateFlagModel = mongoose.model<IDuplicateFlag>(
  'DuplicateFlag',
  DuplicateFlagSchema
);
