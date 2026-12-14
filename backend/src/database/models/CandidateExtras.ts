import mongoose, { Schema, type Document } from 'mongoose';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  type: 'application' | 'interview' | 'offer' | 'system';
  isRead: boolean;
  link?: string;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['application', 'interview', 'offer', 'system'], default: 'system' },
    isRead: { type: Boolean, default: false, index: true },
    link: { type: String },
  },
  { timestamps: true }
);

export const NotificationModel = mongoose.model<INotification>('Notification', NotificationSchema);

export interface ISupportTicket extends Document {
  userId: mongoose.Types.ObjectId;
  subject: string;
  category: 'profile' | 'application' | 'technical' | 'billing' | 'other';
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: Date;
}

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true },
    category: {
      type: String,
      enum: ['profile', 'application', 'technical', 'billing', 'other'],
      default: 'other',
    },
    message: { type: String, required: true },
    status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open', index: true },
  },
  { timestamps: true }
);

export const SupportTicketModel = mongoose.model<ISupportTicket>(
  'SupportTicket',
  SupportTicketSchema
);

export interface IPrivacyRequest extends Document {
  userId: mongoose.Types.ObjectId;
  requestType: 'data_access' | 'correction' | 'deletion';
  details: string;
  status: 'submitted' | 'in_review' | 'completed';
  createdAt: Date;
}

const PrivacyRequestSchema = new Schema<IPrivacyRequest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestType: {
      type: String,
      enum: ['data_access', 'correction', 'deletion'],
      required: true,
    },
    details: { type: String, required: true },
    status: { type: String, enum: ['submitted', 'in_review', 'completed'], default: 'submitted' },
  },
  { timestamps: true }
);

export const PrivacyRequestModel = mongoose.model<IPrivacyRequest>(
  'PrivacyRequest',
  PrivacyRequestSchema
);
