import mongoose, { Schema, type Document } from 'mongoose';

export interface ILocation extends Document {
  country: string;
  state: string;
  district: string;
  cityTown: string;
  pincode: string;
  displayLabel: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LocationSchema = new Schema<ILocation>(
  {
    country: { type: String, required: true, default: 'India', trim: true, index: true },
    state: { type: String, required: true, trim: true, index: true },
    district: { type: String, required: true, trim: true, index: true },
    cityTown: { type: String, required: true, trim: true, index: true },
    pincode: { type: String, required: true, trim: true, index: true },
    displayLabel: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

LocationSchema.index({ country: 1, state: 1, district: 1, cityTown: 1, pincode: 1 }, { unique: true });

export const LocationModel = mongoose.model<ILocation>('Location', LocationSchema);
