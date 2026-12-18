import mongoose, { Schema, type Document } from 'mongoose';

export interface IHotJobPackage extends Document {
  name: string;
  durationDays: number;
  priceINR: number;
  description?: string;
  isActive: boolean;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const HotJobPackageSchema = new Schema<IHotJobPackage>(
  {
    name: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    priceINR: { type: Number, required: true, min: 1 },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const HotJobPackageModel = mongoose.model<IHotJobPackage>(
  'HotJobPackage',
  HotJobPackageSchema
);
