import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '@essprout/permissions';
import { NotificationModel, SupportTicketModel } from '../../database/models/CandidateExtras.js';
import { UserModel } from '../../database/models/User.js';
import {
  DeliveryLogModel,
  NotificationPreferenceModel,
  NotificationTemplateModel,
} from '../../database/models/Notifications.js';
import {
  authenticate,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { dispatchNotification } from '../../services/notification.service.js';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/me', async (req: AuthenticatedRequest, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));

    const [items, total, unreadCount] = await Promise.all([
      NotificationModel.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      NotificationModel.countDocuments({ userId: req.user!.id }),
      NotificationModel.countDocuments({ userId: req.user!.id, isRead: false }),
    ]);

    res.json({
      success: true,
      message: 'Notifications fetched',
      data: { items, unreadCount },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req: AuthenticatedRequest, res, next) => {
  try {
    const item = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { isRead: true },
      { new: true }
    );
    res.json({ success: true, message: 'Notification marked read', data: item });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/unread', async (req: AuthenticatedRequest, res, next) => {
  try {
    const item = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { isRead: false },
      { new: true }
    );
    res.json({ success: true, message: 'Notification marked unread', data: item });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/read-all', async (req: AuthenticatedRequest, res, next) => {
  try {
    await NotificationModel.updateMany({ userId: req.user!.id, isRead: false }, { isRead: true });
    res.json({ success: true, message: 'All notifications marked read' });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get('/preferences', async (req: AuthenticatedRequest, res, next) => {
  try {
    const prefs =
      (await NotificationPreferenceModel.findOne({ userId: req.user!.id }).lean()) ??
      (await NotificationPreferenceModel.create({ userId: req.user!.id })).toObject();
    res.json({ success: true, message: 'Notification preferences fetched', data: prefs });
  } catch (err) {
    next(err);
  }
});

const prefsSchema = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  sms: z.boolean(),
  push: z.boolean(),
  whatsappConsent: z.boolean(),
  language: z.string().min(2).max(10).default('en'),
});

notificationsRouter.put('/preferences', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = prefsSchema.parse(req.body);
    const prefs = await NotificationPreferenceModel.findOneAndUpdate(
      { userId: req.user!.id },
      parsed,
      { new: true, upsert: true }
    );
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'NOTIFICATION_PREFERENCES_UPDATED',
      targetType: 'NotificationPreference',
      targetId: prefs.id,
      requestId: req.requestId,
      afterSummary: parsed,
    });
    res.json({ success: true, message: 'Preferences updated', data: prefs });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get(
  '/templates',
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (_req, res, next) => {
    try {
      const templates = await NotificationTemplateModel.find().sort({ eventKey: 1 }).lean();
      res.json({ success: true, message: 'Templates fetched', data: templates });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.post(
  '/templates',
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          eventKey: z.string().min(2),
          channel: z.enum(['in_app', 'email', 'sms', 'push', 'whatsapp']).default('in_app'),
          language: z.string().default('en'),
          subject: z.string().optional(),
          bodyTemplate: z.string().min(3),
          isActive: z.boolean().default(true),
        })
        .parse(req.body);
      const tpl = await NotificationTemplateModel.findOneAndUpdate(
        { eventKey: parsed.eventKey, channel: parsed.channel, language: parsed.language },
        parsed,
        { upsert: true, new: true }
      );
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'NOTIFICATION_TEMPLATE_SAVED',
        targetType: 'NotificationTemplate',
        targetId: tpl.id,
        requestId: req.requestId,
      });
      res.status(201).json({ success: true, message: 'Notification template saved', data: tpl });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.get(
  '/delivery-logs',
  requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = {};
      if (req.query.eventKey) filter.eventKey = String(req.query.eventKey);
      if (req.query.channel) filter.channel = String(req.query.channel);
      const logs = await DeliveryLogModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
      res.json({ success: true, message: 'Delivery logs fetched', data: logs });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.post(
  '/broadcast',
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          audience: z.enum(['all', 'candidates', 'employers', 'internal_hr']).default('all'),
          title: z.string().min(2),
          message: z.string().min(5),
        })
        .parse(req.body);

      const userFilter: Record<string, unknown> = { isDeleted: false, isActive: true };
      if (parsed.audience === 'candidates') userFilter.role = 'candidate';
      else if (parsed.audience === 'employers') userFilter.role = { $in: ['company_owner', 'employer_hr'] };
      else if (parsed.audience === 'internal_hr') {
        userFilter.role = { $nin: ['candidate', 'company_owner', 'employer_hr'] };
      }

      const targets = await UserModel.find(userFilter).select('_id').limit(200).lean();
      await Promise.all(
        targets.map((u) =>
          dispatchNotification({
            userId: u._id.toString(),
            eventKey: 'ADMIN_BROADCAST',
            title: parsed.title,
            message: parsed.message,
            type: 'system',
          })
        )
      );

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'NOTIFICATION_BROADCAST',
        targetType: 'Notification',
        targetId: parsed.audience,
        requestId: req.requestId,
        afterSummary: { count: targets.length, title: parsed.title },
      });

      res.status(201).json({
        success: true,
        message: `Broadcast sent to ${targets.length} users`,
        data: { sentCount: targets.length },
      });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.get('/support-tickets', async (req: AuthenticatedRequest, res, next) => {
  try {
    const isAdmin = ['super_admin', 'admin'].includes(req.user!.role);
    const filter: Record<string, unknown> = isAdmin ? {} : { userId: req.user!.id };
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.priority) filter.priority = String(req.query.priority);
    if (req.query.category) filter.category = String(req.query.category);
    if (isAdmin && req.query.role) filter.userRole = String(req.query.role);

    const tickets = await SupportTicketModel.find(filter)
      .populate('userId', 'fullName email role phone')
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    const sanitized = isAdmin
      ? tickets
      : tickets.map((t) => ({
          ...t,
          messages: (t.messages || []).filter((m) => !m.isInternal),
        }));

    res.json({ success: true, message: 'Support tickets fetched', data: sanitized });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/support-tickets', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z
      .object({
        subject: z.string().min(3),
        category: z.enum(['profile', 'application', 'technical', 'billing', 'other']).default('other'),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
        message: z.string().min(5),
        attachmentUrl: z.string().optional(),
      })
      .parse(req.body);

    const ticketId = `TKT-${new Date().getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`;
    const ticket = await SupportTicketModel.create({
      ticketId,
      userId: req.user!.id,
      userRole: req.user!.role,
      companyId: req.user!.companyId,
      subject: parsed.subject,
      category: parsed.category,
      priority: parsed.priority,
      message: parsed.message,
      status: 'open',
      messages: [
        {
          senderId: req.user!.id,
          senderRole: req.user!.role,
          message: parsed.message,
          isInternal: false,
          attachmentUrl: parsed.attachmentUrl,
          createdAt: new Date(),
        },
      ],
    });
    res.status(201).json({ success: true, message: 'Support ticket created', data: ticket });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post(
  '/support-tickets/:id/reply',
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          message: z.string().min(1),
          isInternal: z.boolean().optional(),
          attachmentUrl: z.string().optional(),
        })
        .parse(req.body);

      const isAdmin = ['super_admin', 'admin'].includes(req.user!.role);
      const ticket = await SupportTicketModel.findById(req.params.id);
      if (!ticket) {
        res.status(404).json({ success: false, message: 'Ticket not found' });
        return;
      }
      if (!isAdmin && ticket.userId.toString() !== req.user!.id) {
        res.status(403).json({ success: false, message: 'Forbidden: not your ticket' });
        return;
      }

      ticket.messages.push({
        senderId: req.user!.id as unknown as typeof ticket.userId,
        senderRole: req.user!.role,
        message: parsed.message.trim(),
        isInternal: isAdmin ? Boolean(parsed.isInternal) : false,
        attachmentUrl: parsed.attachmentUrl,
        createdAt: new Date(),
      });
      await ticket.save();

      res.status(201).json({ success: true, message: 'Reply added', data: ticket });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.patch(
  '/support-tickets/:id/status',
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          status: z
            .enum([
              'open',
              'in_progress',
              'awaiting_user_response',
              'resolved',
              'closed',
              'reopened',
            ])
            .optional(),
          priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
        })
        .parse(req.body);

      const isAdmin = ['super_admin', 'admin'].includes(req.user!.role);
      const ticket = await SupportTicketModel.findById(req.params.id);
      if (!ticket) {
        res.status(404).json({ success: false, message: 'Ticket not found' });
        return;
      }

      if (!isAdmin) {
        if (ticket.userId.toString() !== req.user!.id) {
          res.status(403).json({ success: false, message: 'Forbidden: not your ticket' });
          return;
        }
        if (parsed.status === 'reopened' && ticket.status === 'resolved') {
          ticket.status = 'reopened';
          await ticket.save();
          res.json({ success: true, message: 'Ticket reopened', data: ticket });
          return;
        }
        res.status(403).json({
          success: false,
          message: 'Only Admin can update ticket status or priority',
        });
        return;
      }

      if (parsed.status) ticket.status = parsed.status;
      if (parsed.priority) ticket.priority = parsed.priority;
      await ticket.save();

      res.json({ success: true, message: 'Ticket updated', data: ticket });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.post('/push-token', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z
      .object({
        token: z.string().min(10),
        platform: z.enum(['android', 'ios', 'web']).default('android'),
      })
      .parse(req.body);

    await UserModel.findByIdAndUpdate(req.user!.id, {
      $pull: { pushTokens: { token: parsed.token } },
    });
    await UserModel.findByIdAndUpdate(req.user!.id, {
      $push: {
        pushTokens: { token: parsed.token, platform: parsed.platform, registeredAt: new Date() },
      },
    });

    res.status(201).json({ success: true, message: 'Push token registered' });
  } catch (err) {
    next(err);
  }
});
