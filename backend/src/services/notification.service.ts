import mongoose from 'mongoose';
import { NotificationModel } from '../database/models/CandidateExtras.js';
import {
  DeliveryLogModel,
  NotificationPreferenceModel,
} from '../database/models/Notifications.js';

export interface DispatchNotificationInput {
  userId: string;
  eventKey: string;
  title: string;
  message: string;
  type?: 'application' | 'interview' | 'offer' | 'system';
  link?: string;
}

/**
 * Strips sensitive PII (phone numbers, email addresses, S3 keys/URLs) from outbound notification bodies.
 */
export function sanitizeNotificationBody(text: string): string {
  return text
    .replace(/(\+91[\s-]?)?[6-9]\d{9}/g, '[REDACTED_PHONE]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/(resume|company_doc|offer_letter)\/[^\s]+/g, '[REDACTED_DOCUMENT]');
}

export async function dispatchNotification(input: DispatchNotificationInput): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(input.userId)) return;

  const sanitizedMessage = sanitizeNotificationBody(input.message);
  const prefs =
    (await NotificationPreferenceModel.findOne({ userId: input.userId }).lean()) ?? {
      inApp: true,
      email: true,
      sms: false,
      push: false,
      whatsappConsent: false,
    };

  // Anti-spam rate limit: max 30 notifications per user in the last 1 hour
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await DeliveryLogModel.countDocuments({
    userId: input.userId,
    status: 'sent',
    createdAt: { $gte: oneHourAgo },
  });

  if (recentCount >= 30) {
    await DeliveryLogModel.create({
      userId: input.userId,
      eventKey: input.eventKey,
      channel: 'in_app',
      status: 'rate_limited',
      sanitizedPreview: sanitizedMessage.slice(0, 120),
    });
    return;
  }

  let notificationId: mongoose.Types.ObjectId | undefined;
  if (prefs.inApp) {
    const doc = await NotificationModel.create({
      userId: input.userId,
      title: input.title,
      message: sanitizedMessage,
      type: input.type ?? 'system',
      link: input.link,
    });
    notificationId = doc._id as mongoose.Types.ObjectId;
  }

  const channels: Array<{
    channel: 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp';
    enabled: boolean;
  }> = [
    { channel: 'in_app', enabled: prefs.inApp },
    { channel: 'email', enabled: prefs.email },
    { channel: 'sms', enabled: prefs.sms },
    { channel: 'push', enabled: prefs.push },
    { channel: 'whatsapp', enabled: prefs.whatsappConsent },
  ];

  await DeliveryLogModel.insertMany(
    channels.map((c) => ({
      notificationId,
      userId: input.userId,
      eventKey: input.eventKey,
      channel: c.channel,
      status: c.enabled ? 'sent' : 'skipped_preference',
      attemptCount: 1,
      sanitizedPreview: sanitizedMessage.slice(0, 120),
    }))
  );
}
