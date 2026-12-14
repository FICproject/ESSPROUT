import mongoose, { Schema, type Document } from 'mongoose';
import type { CareerServiceType } from '@essprout/types';

export interface ISubscriptionPlan extends Document {
  code: string;
  name: string;
  audience: 'candidate' | 'employer';
  priceMonthlyINR: number;
  priceYearlyINR: number;
  features: string[];
  isActive: boolean;
}

const SubscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true },
    audience: { type: String, enum: ['candidate', 'employer'], required: true },
    priceMonthlyINR: { type: Number, required: true },
    priceYearlyINR: { type: Number, required: true },
    features: [{ type: String }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const SubscriptionPlan = mongoose.model<ISubscriptionPlan>(
  'SubscriptionPlan',
  SubscriptionPlanSchema
);

export interface ISubscription extends Document {
  userId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  planCode: string;
  billingCycle: 'monthly' | 'yearly' | 'trial';
  status: 'active' | 'expired' | 'cancelled';
  startsAt: Date;
  endsAt: Date;
  paymentId?: mongoose.Types.ObjectId;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    planCode: { type: String, required: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly', 'trial'], default: 'monthly' },
    status: { type: String, enum: ['active', 'expired', 'cancelled'], default: 'active', index: true },
    startsAt: { type: Date, default: Date.now },
    endsAt: { type: Date, required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model<ISubscription>('Subscription', SubscriptionSchema);

export interface ICareerServiceOrder extends Document {
  candidateId: mongoose.Types.ObjectId;
  serviceType: CareerServiceType | string;
  priceINR: number;
  paymentId?: mongoose.Types.ObjectId;
  termsAccepted: boolean;
  receiptNumber?: string;
  assignedProviderId?: mongoose.Types.ObjectId;
  deliverablesNote?: string;
  status:
    | 'pending_payment'
    | 'assigned'
    | 'scheduled'
    | 'in_progress'
    | 'completed'
    | 'refund_requested'
    | 'refunded';
  notes?: string;
}

const CareerServiceOrderSchema = new Schema<ICareerServiceOrder>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    serviceType: { type: String, required: true },
    priceINR: { type: Number, required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    termsAccepted: { type: Boolean, default: true },
    receiptNumber: { type: String },
    assignedProviderId: { type: Schema.Types.ObjectId, ref: 'User' },
    deliverablesNote: { type: String },
    status: {
      type: String,
      enum: [
        'pending_payment',
        'assigned',
        'scheduled',
        'in_progress',
        'completed',
        'refund_requested',
        'refunded',
      ],
      default: 'pending_payment',
      index: true,
    },
    notes: { type: String },
  },
  { timestamps: true }
);

export const CareerServiceOrder = mongoose.model<ICareerServiceOrder>(
  'CareerServiceOrder',
  CareerServiceOrderSchema
);
