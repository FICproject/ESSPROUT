import mongoose, { Schema, type Document } from 'mongoose';
import type { CareerServiceType, PaymentPurpose, PaymentStatus } from '@essprout/types';

export interface IPayment extends Document {
  userId: mongoose.Types.ObjectId;
  userRole?: string;
  companyId?: mongoose.Types.ObjectId;
  purpose: PaymentPurpose;
  planId?: mongoose.Types.ObjectId;
  planCode?: string;
  planName?: string;
  billingCycle?: 'monthly' | 'yearly' | 'one_time' | 'trial';
  validityDays?: number;
  serviceType?: CareerServiceType | string;
  jobId?: mongoose.Types.ObjectId;
  originalPaymentId?: mongoose.Types.ObjectId;
  transactionType?: 'job_posting' | 'hot_job_upgrade' | 'subscription' | 'other';
  originalJobAmountINR?: number;
  hotJobFullPriceINR?: number;
  upgradeAmountINR?: number;
  upgradeCalculation?: Record<string, unknown>;
  amountINR: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  idempotencyKey?: string;
  status: PaymentStatus;
  invoiceNumber: string;
  paidAt?: Date;
  refundStatus:
    | 'not_applicable'
    | 'refund_pending'
    | 'refund_initiated'
    | 'refund_processed'
    | 'refund_failed';
  refundId?: string;
  refundReference?: string;
  refundAmountINR?: number;
  refundReason?: string;
  refundFailureReason?: string;
  refundInitiatedAt?: Date;
  refundProcessedAt?: Date;
  refundFailedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userRole: { type: String, index: true },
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
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan' },
    planCode: { type: String, trim: true },
    planName: { type: String, trim: true },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly', 'one_time', 'trial'],
    },
    validityDays: { type: Number },
    serviceType: { type: String },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', index: true },
    originalPaymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    transactionType: {
      type: String,
      enum: ['job_posting', 'hot_job_upgrade', 'subscription', 'other'],
      default: 'other',
      index: true,
    },
    originalJobAmountINR: { type: Number },
    hotJobFullPriceINR: { type: Number },
    upgradeAmountINR: { type: Number },
    upgradeCalculation: { type: Schema.Types.Mixed },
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
    paidAt: { type: Date },
    refundStatus: {
      type: String,
      enum: [
        'not_applicable',
        'refund_pending',
        'refund_initiated',
        'refund_processed',
        'refund_failed',
      ],
      default: 'not_applicable',
      index: true,
    },
    refundId: { type: String, index: true },
    refundReference: { type: String, unique: true, sparse: true },
    refundAmountINR: { type: Number },
    refundReason: { type: String },
    refundFailureReason: { type: String },
    refundInitiatedAt: { type: Date },
    refundProcessedAt: { type: Date },
    refundFailedAt: { type: Date },
  },
  { timestamps: true }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
