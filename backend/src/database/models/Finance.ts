import mongoose, { Schema, type Document } from 'mongoose';

export interface IServiceCatalogue extends Document {
  code: string;
  title: string;
  description: string;
  inclusions: string[];
  deliveryDays: number;
  priceINR: number;
  isActive: boolean;
}

const ServiceCatalogueSchema = new Schema<IServiceCatalogue>(
  {
    code: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    inclusions: [{ type: String }],
    deliveryDays: { type: Number, default: 3 },
    priceINR: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const ServiceCatalogueModel = mongoose.model<IServiceCatalogue>(
  'ServiceCatalogue',
  ServiceCatalogueSchema
);

export interface IWebhookEvent extends Document {
  idempotencyKey: string;
  provider: 'razorpay';
  eventType: string;
  orderId: string;
  processedAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>(
  {
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    provider: { type: String, default: 'razorpay' },
    eventType: { type: String, required: true },
    orderId: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const WebhookEventModel = mongoose.model<IWebhookEvent>(
  'WebhookEvent',
  WebhookEventSchema
);

export interface IRefund extends Document {
  paymentId: mongoose.Types.ObjectId;
  serviceOrderId?: mongoose.Types.ObjectId;
  invoiceId?: mongoose.Types.ObjectId;
  requestedBy: mongoose.Types.ObjectId;
  amountINR: number;
  reason: string;
  status: 'requested' | 'approved' | 'rejected' | 'processed';
  reviewedBy?: mongoose.Types.ObjectId;
  decisionReason?: string;
  reviewedAt?: Date;
}

const RefundSchema = new Schema<IRefund>(
  {
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    serviceOrderId: { type: Schema.Types.ObjectId, ref: 'CareerServiceOrder' },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'EmployerInvoice' },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amountINR: { type: Number, required: true },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'processed'],
      default: 'requested',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decisionReason: { type: String },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const RefundModel = mongoose.model<IRefund>('Refund', RefundSchema);

export interface IEmployerInvoice extends Document {
  invoiceNumber: string;
  companyId: mongoose.Types.ObjectId;
  placementId?: mongoose.Types.ObjectId;
  billingType: 'subscription' | 'per_job' | 'managed_recruitment' | 'placement_fee' | 'milestone';
  lines: Array<{
    description: string;
    quantity: number;
    unitPriceINR: number;
    amountINR: number;
  }>;
  subtotalINR: number;
  gstINR: number;
  totalINR: number;
  paidINR: number;
  status: 'Draft' | 'Issued' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Cancelled' | 'Credited';
  paymentReferences: string[];
  reconciliationStatus: 'unreconciled' | 'reconciled';
  approvedTriggerBy: mongoose.Types.ObjectId;
  dueDate?: Date;
}

const EmployerInvoiceSchema = new Schema<IEmployerInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    placementId: { type: Schema.Types.ObjectId, ref: 'Placement', index: true },
    billingType: {
      type: String,
      enum: ['subscription', 'per_job', 'managed_recruitment', 'placement_fee', 'milestone'],
      required: true,
    },
    lines: [
      {
        description: { type: String, required: true },
        quantity: { type: Number, default: 1 },
        unitPriceINR: { type: Number, required: true },
        amountINR: { type: Number, required: true },
      },
    ],
    subtotalINR: { type: Number, required: true },
    gstINR: { type: Number, default: 0 },
    totalINR: { type: Number, required: true },
    paidINR: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Draft', 'Issued', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled', 'Credited'],
      default: 'Draft',
      index: true,
    },
    paymentReferences: [{ type: String }],
    reconciliationStatus: {
      type: String,
      enum: ['unreconciled', 'reconciled'],
      default: 'unreconciled',
      index: true,
    },
    approvedTriggerBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date },
  },
  { timestamps: true }
);

export const EmployerInvoiceModel = mongoose.model<IEmployerInvoice>(
  'EmployerInvoice',
  EmployerInvoiceSchema
);
