import mongoose, { Schema, type Document } from 'mongoose';
import type { CareerServiceType } from '@essprout/types';

export type PlanCategory =
  | 'job_posting'
  | 'candidate_access'
  | 'hot_vacancy'
  | 'combo'
  | 'candidate';

export interface IPlanCreditsConfig {
  jobCredits: number;
  maxActiveJobs?: number;
  candidateViews: number;
  hotJobCredits: number;
  hotJobVisibilityDays?: number;
  candidateSearchPermission: boolean;
  resumeDownloadPermission: boolean;
  candidateContactAccess: boolean;
  advancedSearchFilters: boolean;
  priorityVisibility: boolean;
  leadExtractionEnabled: boolean;
  leadCredits: number;
}

export interface ISubscriptionPlan extends Document {
  code: string;
  name: string;
  audience: 'candidate' | 'employer';
  category: PlanCategory;
  shortDescription?: string;
  detailedDescription?: string;
  displayOrder: number;
  icon?: string;
  isFeatured: boolean;
  isPopular: boolean;
  basePriceINR: number;
  gstApplicable: boolean;
  gstPercent: number;
  gstAmountINR: number;
  totalPriceINR: number;
  currency: string;
  priceMonthlyINR: number;
  priceYearlyINR: number;
  validityDays: number;
  startPolicy: string;
  expiryPolicy: string;
  renewalAvailable: boolean;
  credits: IPlanCreditsConfig;
  features: string[];
  status: 'draft' | 'published' | 'inactive' | 'archived';
  availableForPurchase: boolean;
  displayOnPricingPage: boolean;
  sellingStartDate?: Date;
  sellingEndDate?: Date;
  version: number;
  isActive: boolean;
}

const PlanCreditsSchema = new Schema<IPlanCreditsConfig>(
  {
    jobCredits: { type: Number, default: 0 },
    maxActiveJobs: { type: Number },
    candidateViews: { type: Number, default: 0 },
    hotJobCredits: { type: Number, default: 0 },
    hotJobVisibilityDays: { type: Number, default: 30 },
    candidateSearchPermission: { type: Boolean, default: false },
    resumeDownloadPermission: { type: Boolean, default: false },
    candidateContactAccess: { type: Boolean, default: false },
    advancedSearchFilters: { type: Boolean, default: false },
    priorityVisibility: { type: Boolean, default: false },
    leadExtractionEnabled: { type: Boolean, default: false },
    leadCredits: { type: Number, default: 0 },
  },
  { _id: false }
);

const SubscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true },
    audience: { type: String, enum: ['candidate', 'employer'], required: true },
    category: {
      type: String,
      enum: ['job_posting', 'candidate_access', 'hot_vacancy', 'combo', 'candidate'],
      default: 'job_posting',
      index: true,
    },
    shortDescription: { type: String, default: '' },
    detailedDescription: { type: String, default: '' },
    displayOrder: { type: Number, default: 0 },
    icon: { type: String, default: 'briefcase' },
    isFeatured: { type: Boolean, default: false },
    isPopular: { type: Boolean, default: false },
    basePriceINR: { type: Number, default: 0 },
    gstApplicable: { type: Boolean, default: false },
    gstPercent: { type: Number, default: 18 },
    gstAmountINR: { type: Number, default: 0 },
    totalPriceINR: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    priceMonthlyINR: { type: Number, required: true },
    priceYearlyINR: { type: Number, required: true },
    validityDays: { type: Number, default: 30 },
    startPolicy: { type: String, default: 'On payment activation' },
    expiryPolicy: { type: String, default: 'After validity duration' },
    renewalAvailable: { type: Boolean, default: true },
    credits: { type: PlanCreditsSchema, default: () => ({}) },
    features: [{ type: String }],
    status: {
      type: String,
      enum: ['draft', 'published', 'inactive', 'archived'],
      default: 'published',
      index: true,
    },
    availableForPurchase: { type: Boolean, default: true },
    displayOnPricingPage: { type: Boolean, default: true },
    sellingStartDate: { type: Date },
    sellingEndDate: { type: Date },
    version: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const SubscriptionPlan = mongoose.model<ISubscriptionPlan>(
  'SubscriptionPlan',
  SubscriptionPlanSchema
);

export interface IPlanVersionHistory extends Document {
  planId: mongoose.Types.ObjectId;
  planCode: string;
  version: number;
  adminId?: mongoose.Types.ObjectId;
  action: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  reason?: string;
}

const PlanVersionHistorySchema = new Schema<IPlanVersionHistory>(
  {
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true, index: true },
    planCode: { type: String, required: true },
    version: { type: Number, required: true },
    adminId: { type: Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    previousValues: { type: Schema.Types.Mixed },
    newValues: { type: Schema.Types.Mixed },
    reason: { type: String },
  },
  { timestamps: true }
);

export const PlanVersionHistory = mongoose.model<IPlanVersionHistory>(
  'PlanVersionHistory',
  PlanVersionHistorySchema
);

export interface ISubscriptionSnapshot {
  name: string;
  category: PlanCategory;
  basePriceINR: number;
  gstApplicable: boolean;
  gstPercent: number;
  gstAmountINR: number;
  totalPriceINR: number;
  validityDays: number;
  features: string[];
  credits: IPlanCreditsConfig;
}

export interface ISubscriptionCredits {
  jobTotal: number;
  jobUsed: number;
  candidateViewTotal: number;
  candidateViewUsed: number;
  hotJobTotal: number;
  hotJobUsed: number;
  leadTotal: number;
  leadUsed: number;
}

export interface IValidityHistoryItem {
  previousEndsAt: Date;
  newEndsAt: Date;
  reason: string;
  remarks?: string;
  adminId?: mongoose.Types.ObjectId;
  changedAt: Date;
}

export interface ISubscription extends Document {
  userId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  planId?: mongoose.Types.ObjectId;
  planCode: string;
  billingCycle: 'monthly' | 'yearly' | 'trial';
  status: 'active' | 'pending' | 'expired' | 'cancelled';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  startsAt: Date;
  endsAt: Date;
  paymentId?: mongoose.Types.ObjectId;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  invoiceNumber?: string;
  planSnapshot?: ISubscriptionSnapshot;
  credits: ISubscriptionCredits;
  jobIds: mongoose.Types.ObjectId[];
  validityHistory: IValidityHistoryItem[];
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan' },
    planCode: { type: String, required: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly', 'trial'], default: 'monthly' },
    status: {
      type: String,
      enum: ['active', 'pending', 'expired', 'cancelled'],
      default: 'active',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'paid',
    },
    startsAt: { type: Date, default: Date.now },
    endsAt: { type: Date, required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    invoiceNumber: { type: String },
    planSnapshot: { type: Schema.Types.Mixed },
    credits: {
      jobTotal: { type: Number, default: 0 },
      jobUsed: { type: Number, default: 0 },
      candidateViewTotal: { type: Number, default: 0 },
      candidateViewUsed: { type: Number, default: 0 },
      hotJobTotal: { type: Number, default: 0 },
      hotJobUsed: { type: Number, default: 0 },
      leadTotal: { type: Number, default: 0 },
      leadUsed: { type: Number, default: 0 },
    },
    jobIds: [{ type: Schema.Types.ObjectId, ref: 'Job' }],
    validityHistory: [
      {
        previousEndsAt: { type: Date, required: true },
        newEndsAt: { type: Date, required: true },
        reason: { type: String, required: true },
        remarks: { type: String },
        adminId: { type: Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const Subscription = mongoose.model<ISubscription>('Subscription', SubscriptionSchema);

export interface ICreditAdjustmentHistory extends Document {
  adminId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  subscriptionId: mongoose.Types.ObjectId;
  creditType: 'job' | 'candidate_view' | 'hot_job';
  adjustmentType: 'add' | 'remove';
  previousBalance: number;
  adjustedQuantity: number;
  newBalance: number;
  reason: string;
  remarks?: string;
}

const CreditAdjustmentHistorySchema = new Schema<ICreditAdjustmentHistory>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription', required: true, index: true },
    creditType: { type: String, enum: ['job', 'candidate_view', 'hot_job'], required: true },
    adjustmentType: { type: String, enum: ['add', 'remove'], required: true },
    previousBalance: { type: Number, required: true },
    adjustedQuantity: { type: Number, required: true },
    newBalance: { type: Number, required: true },
    reason: { type: String, required: true },
    remarks: { type: String },
  },
  { timestamps: true }
);

export const CreditAdjustmentHistory = mongoose.model<ICreditAdjustmentHistory>(
  'CreditAdjustmentHistory',
  CreditAdjustmentHistorySchema
);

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
