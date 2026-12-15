import mongoose from 'mongoose';
import { NotificationModel } from '../database/models/CandidateExtras.js';
import {
  DeliveryLogModel,
  NotificationPreferenceModel,
  NotificationTemplateModel,
} from '../database/models/Notifications.js';

export interface DispatchNotificationInput {
  userId: string;
  eventKey: string;
  title: string;
  message: string;
  type?: 'application' | 'interview' | 'offer' | 'system';
  link?: string;
  dedupeKey?: string;
  isTransactional?: boolean;
  variables?: Record<string, string>;
}

function renderTemplate(template: string, variables?: Record<string, string>): string {
  if (!variables) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_m, key) => variables[key] ?? '');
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

  let finalTitle = input.title;
  let finalMessage = input.message;
  const tpl = await NotificationTemplateModel.findOne({
    eventKey: input.eventKey,
    channel: 'in_app',
    isActive: true,
  }).lean();
  if (tpl && input.variables) {
    if (tpl.subject) finalTitle = renderTemplate(tpl.subject, input.variables);
    if (tpl.bodyTemplate) finalMessage = renderTemplate(tpl.bodyTemplate, input.variables);
  } else if (input.variables) {
    finalTitle = renderTemplate(finalTitle, input.variables);
    finalMessage = renderTemplate(finalMessage, input.variables);
  }

  const sanitizedMessage = sanitizeNotificationBody(finalMessage);

  // Prevent duplicate notifications for repeated events
  if (input.dedupeKey) {
    const existing = await NotificationModel.findOne({
      userId: input.userId,
      title: finalTitle,
      message: sanitizedMessage,
    }).lean();
    if (existing) return;
  }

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
  const inAppEnabled = input.isTransactional ? true : prefs.inApp;
  const emailEnabled = input.isTransactional ? true : prefs.email;

  if (inAppEnabled) {
    const doc = await NotificationModel.create({
      userId: input.userId,
      title: finalTitle,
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
    { channel: 'in_app', enabled: inAppEnabled },
    { channel: 'email', enabled: emailEnabled },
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
