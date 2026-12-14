import mongoose, { Schema, type Document } from 'mongoose';

export interface INotificationPreference extends Document {
  userId: mongoose.Types.ObjectId;
  inApp: boolean;
  email: boolean;
  sms: boolean;
  push: boolean;
  whatsappConsent: boolean;
  language: string;
}

const NotificationPreferenceSchema = new Schema<INotificationPreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
    sms: { type: Boolean, default: false },
    push: { type: Boolean, default: false },
    whatsappConsent: { type: Boolean, default: false },
    language: { type: String, default: 'en' },
  },
  { timestamps: true }
);

export const NotificationPreferenceModel = mongoose.model<INotificationPreference>(
  'NotificationPreference',
  NotificationPreferenceSchema
);

export interface INotificationTemplate extends Document {
  eventKey: string;
  channel: 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp';
  language: string;
  subject: string;
  bodyTemplate: string;
  isActive: boolean;
}

const NotificationTemplateSchema = new Schema<INotificationTemplate>(
  {
    eventKey: { type: String, required: true, index: true },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'sms', 'push', 'whatsapp'],
      required: true,
    },
    language: { type: String, default: 'en' },
    subject: { type: String, required: true },
    bodyTemplate: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

NotificationTemplateSchema.index({ eventKey: 1, channel: 1, language: 1 }, { unique: true });

export const NotificationTemplateModel = mongoose.model<INotificationTemplate>(
  'NotificationTemplate',
  NotificationTemplateSchema
);

export interface IDeliveryLog extends Document {
  notificationId?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  eventKey: string;
  channel: 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp';
  status: 'queued' | 'sent' | 'skipped_preference' | 'rate_limited' | 'failed';
  attemptCount: number;
  sanitizedPreview: string;
  errorMessage?: string;
}

const DeliveryLogSchema = new Schema<IDeliveryLog>(
  {
    notificationId: { type: Schema.Types.ObjectId, ref: 'Notification' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventKey: { type: String, required: true, index: true },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'sms', 'push', 'whatsapp'],
      required: true,
    },
    status: {
      type: String,
      enum: ['queued', 'sent', 'skipped_preference', 'rate_limited', 'failed'],
      default: 'sent',
      index: true,
    },
    attemptCount: { type: Number, default: 1 },
    sanitizedPreview: { type: String, required: true },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

export const DeliveryLogModel = mongoose.model<IDeliveryLog>('DeliveryLog', DeliveryLogSchema);
