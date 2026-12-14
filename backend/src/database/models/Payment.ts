import mongoose, { Schema, type Document } from 'mongoose';
import type { CareerServiceType, PaymentPurpose, PaymentStatus } from '@essprout/types';

export interface IPayment extends Document {
  userId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  purpose: PaymentPurpose;
  serviceType?: CareerServiceType;
  amountINR: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  idempotencyKey?: string;
  status: PaymentStatus;
  invoiceNumber: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    purpose: {
      type: String,
      enum: [
        'candidate_premium',
        'company_subscription',
        'hot_job',
        'featured_job',
        'career_service',
      ],
      required: true,
    },
    serviceType: {
      type: String,
      enum: ['resume_writing', 'mock_interview', 'career_counselling', 'linkedin_optimization'],
    },
    amountINR: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },
    idempotencyKey: { type: String, unique: true, sparse: true },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    invoiceNumber: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
