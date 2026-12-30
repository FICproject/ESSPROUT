import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { paymentVerifySchema } from '@essprout/schemas';
import { CAREER_SERVICE_CATALOG } from '@essprout/constants';
import { PERMISSIONS } from '@essprout/permissions';
import { Payment } from '../../database/models/Payment.js';
import { JobModel } from '../../database/models/Job.js';
import { CandidateProfile } from '../../database/models/CandidateProfile.js';
import { PlacementModel } from '../../database/models/OfferPlacement.js';
import {
  EmployerInvoiceModel,
  RefundModel,
  ServiceCatalogueModel,
  WebhookEventModel,
} from '../../database/models/Finance.js';
import {
  CareerServiceOrder,
  Subscription,
  SubscriptionPlan,
} from '../../database/models/Subscription.js';
import { env } from '../../config/env.js';
import {
  createCloudinaryUploadSignature,
  isCloudinaryConfigured,
  uploadToCloudinary,
} from '../../services/cloudinary.service.js';
import {
  createRazorpayOrder,
  isRazorpayConfigured,
  verifyRazorpayWebhookSignature,
} from '../../services/razorpay.service.js';
import {
  authenticate,
  authorizeRoles,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';

export const paymentsRouter = Router();

paymentsRouter.get('/plans', async (req, res, next) => {
  try {
    const audience = req.query.audience;
    const category = req.query.category;
    const filter: Record<string, unknown> = {
      isActive: true,
      $or: [{ status: 'published' }, { status: { $exists: false } }],
      displayOnPricingPage: { $ne: false },
    };
    if (audience === 'candidate' || audience === 'employer') {
      filter.audience = audience;
    }
    if (typeof category === 'string' && category !== 'all') {
      filter.category = category;
    }
    const items = await SubscriptionPlan.find(filter)
      .sort({ displayOrder: 1, basePriceINR: 1, priceMonthlyINR: 1 })
      .lean();
    res.json({
      success: true,
      message: 'Subscription plans fetched',
      data: items,
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/razorpay/config', (_req, res) => {
  res.json({
    success: true,
    message: 'Razorpay configuration status',
    data: {
      configured: isRazorpayConfigured(),
      keyId: env.RAZORPAY_KEY_ID || null,
    },
  });
});

paymentsRouter.post('/razorpay/registration-order', async (req, res, next) => {
  try {
    if (!isRazorpayConfigured()) {
      res.status(503).json({ success: false, message: 'Razorpay is not configured on the server.' });
      return;
    }
    const planCode = typeof req.body?.planCode === 'string' ? req.body.planCode.trim() : '';
    const plan = planCode
      ? await SubscriptionPlan.findOne({ code: planCode, isActive: true }).lean()
      : null;
    if (!plan) {
      res.status(404).json({ success: false, message: 'Selected subscription plan not found.' });
      return;
    }
    const base = Number((plan as any).basePriceINR ?? (plan as any).priceMonthlyINR ?? 0);
    const gst = (plan as any).gstApplicable
      ? Number((plan as any).gstAmountINR ?? Math.round((base * Number((plan as any).gstPercent ?? 18)) / 100))
      : 0;
    const total = Number((plan as any).totalPriceINR ?? base + gst);
    if (total <= 0) {
      res.status(400).json({ success: false, message: 'Free plans do not require payment.' });
      return;
    }
    const order = await createRazorpayOrder({
      amountINR: total,
      receipt: `emp_reg_${Date.now()}`.slice(0, 40),
      notes: {
        planCode,
        companyName: String(req.body?.companyName || '').slice(0, 60),
        email: String(req.body?.email || '').slice(0, 60),
      },
    });
    res.json({ success: true, message: 'Registration order created', data: order });
  } catch (err) {
    next(err);
  }
});

async function resolvePlanDetails(input: {
  planId?: string;
  planCode?: string;
  planName?: string;
  validityDays?: number;
}) {
  let planDoc = null;
  if (input.planId) {
    try {
      planDoc = await SubscriptionPlan.findById(input.planId).lean();
    } catch {
      planDoc = null;
    }
  }
  if (!planDoc && input.planCode) {
    try {
      planDoc = await SubscriptionPlan.findOne({ code: input.planCode }).lean();
    } catch {
      planDoc = null;
    }
  }
  return {
    planDoc,
    planId: planDoc?._id,
    planCode: planDoc?.code ?? input.planCode,
    planName: planDoc?.name ?? input.planName,
    validityDays: input.validityDays ?? planDoc?.validityDays,
  };
}

function inferPaymentPurpose(
  role: string,
  explicit?: 'candidate_premium' | 'company_subscription' | 'hot_job' | 'featured_job' | 'career_service',
  serviceType?: string
) {
  if (explicit) return explicit;
  if (serviceType) return 'career_service';
  if (role === 'candidate') return 'candidate_premium';
  return 'company_subscription';
}

const razorpayOrderSchema = z.object({
  amountINR: z.number().positive(),
  receipt: z.string().min(1).max(40).optional(),
  notes: z.record(z.string()).optional(),
  purpose: z
    .enum([
      'candidate_premium',
      'company_subscription',
      'hot_job',
      'featured_job',
      'career_service',
    ])
    .optional(),
  companyId: z.string().optional(),
  planId: z.string().optional(),
  planCode: z.string().optional(),
  planName: z.string().optional(),
  billingCycle: z.enum(['monthly', 'yearly', 'one_time', 'trial']).optional(),
  validityDays: z.number().int().positive().optional(),
  serviceType: z.string().optional(),
  termsAccepted: z.boolean().optional(),
  idempotencyKey: z.string().optional(),
});

paymentsRouter.post('/razorpay/order', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = razorpayOrderSchema.parse(req.body);
    const purpose = inferPaymentPurpose(req.user!.role, parsed.purpose, parsed.serviceType);

    if (purpose === 'career_service' && parsed.termsAccepted === false) {
      res.status(400).json({ success: false, message: 'Terms acceptance is required for career services' });
      return;
    }

    if (parsed.idempotencyKey) {
      const existing = await Payment.findOne({ idempotencyKey: parsed.idempotencyKey }).lean();
      if (existing) {
        res.status(200).json({
          success: true,
          message: 'Existing Razorpay order returned (idempotent)',
          data: {
            id: existing.razorpayOrderId,
            amount: Math.round(existing.amountINR * 100),
            currency: existing.currency,
            receipt: existing.invoiceNumber,
            paymentId: existing._id,
            invoiceNumber: existing.invoiceNumber,
          },
        });
        return;
      }
    }

    const planCodeFromNotes = parsed.planCode ?? parsed.notes?.planCode;
    const planDetails = await resolvePlanDetails({
      planId: parsed.planId,
      planCode: planCodeFromNotes,
      planName: parsed.planName ?? parsed.notes?.planName,
      validityDays: parsed.validityDays,
    });

    const receipt = parsed.receipt || `rcpt_${Date.now()}`;
    const order = await createRazorpayOrder({
      amountINR: parsed.amountINR,
      receipt,
      notes: {
        userId: req.user!.id,
        purpose,
        ...(planDetails.planCode ? { planCode: planDetails.planCode } : {}),
        ...(parsed.notes ?? {}),
      },
    });

    const invoiceNumber = `ESS-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const payment = await Payment.create({
      userId: req.user!.id,
      userRole: req.user!.role,
      companyId: parsed.companyId ?? req.user!.companyId,
      purpose,
      transactionType:
        purpose === 'hot_job'
          ? 'hot_job_upgrade'
          : purpose === 'company_subscription'
          ? 'job_posting'
          : 'other',
      planId: planDetails.planId,
      planCode: planDetails.planCode,
      planName: planDetails.planName,
      billingCycle: parsed.billingCycle ?? (purpose === 'career_service' ? 'one_time' : 'monthly'),
      validityDays: planDetails.validityDays,
      serviceType: parsed.serviceType,
      amountINR: parsed.amountINR,
      currency: 'INR',
      razorpayOrderId: order.id,
      invoiceNumber,
      idempotencyKey: parsed.idempotencyKey,
      status: 'created',
    });

    if (purpose === 'career_service' && parsed.serviceType) {
      await CareerServiceOrder.create({
        candidateId: req.user!.id,
        serviceType: parsed.serviceType,
        priceINR: parsed.amountINR,
        paymentId: payment._id,
        termsAccepted: parsed.termsAccepted ?? true,
        status: 'pending_payment',
      });
    }

    res.status(201).json({
      success: true,
      message: 'Razorpay order created',
      data: {
        ...order,
        paymentId: payment._id,
        invoiceNumber: payment.invoiceNumber,
      },
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/cloudinary/signature', authenticate, (req, res, next) => {
  try {
    if (!isCloudinaryConfigured()) {
      res.status(503).json({
        success: false,
        message: 'Cloudinary is not configured in backend/.env',
      });
      return;
    }
    const folder = typeof req.query.folder === 'string' ? req.query.folder : undefined;
    const rt =
      req.query.resourceType === 'image' || req.query.resourceType === 'raw'
        ? req.query.resourceType
        : 'auto';
    const data = createCloudinaryUploadSignature(folder, rt);
    res.json({
      success: true,
      message: 'Cloudinary upload signature generated',
      data,
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post('/cloudinary/upload', authenticate, async (req, res, next) => {
  try {
    if (!isCloudinaryConfigured()) {
      res.status(503).json({
        success: false,
        message: 'Cloudinary is not configured in backend/.env',
      });
      return;
    }
    const parsed = z
      .object({
        file: z.string().min(10),
        folder: z.string().optional(),
        resourceType: z.enum(['auto', 'image', 'raw']).default('auto'),
      })
      .parse(req.body);

    const result = await uploadToCloudinary(parsed.file, parsed.folder, parsed.resourceType);
    res.status(201).json({
      success: true,
      message: 'File uploaded to Cloudinary',
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        format: result.format,
        bytes: result.bytes,
        resourceType: result.resource_type,
      },
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/career-services/catalog', async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const items = await ServiceCatalogueModel.find(filter).sort({ priceINR: 1 }).lean();
    res.json({
      success: true,
      message: 'Optional career services catalog fetched',
      data: items.length > 0 || includeInactive ? items : CAREER_SERVICE_CATALOG,
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post(
  '/career-services/catalog',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          code: z.string().min(2),
          title: z.string().min(2),
          description: z.string().min(5),
          inclusions: z.array(z.string()).default([]),
          deliveryDays: z.number().int().min(1).default(3),
          priceINR: z.number().positive(),
          isActive: z.boolean().default(true),
        })
        .parse(req.body);
      const item = await ServiceCatalogueModel.create(parsed);
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CAREER_SERVICE_CREATED',
        targetType: 'ServiceCatalogue',
        targetId: item.id,
        requestId: req.requestId,
      });
      res.status(201).json({ success: true, message: 'Career service created', data: item });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.patch(
  '/career-services/catalog/:id',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          title: z.string().min(2).optional(),
          description: z.string().min(5).optional(),
          inclusions: z.array(z.string()).optional(),
          deliveryDays: z.number().int().min(1).optional(),
          priceINR: z.number().positive().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);
      const item = await ServiceCatalogueModel.findByIdAndUpdate(req.params.id, parsed, { new: true });
      if (!item) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CAREER_SERVICE_UPDATED',
        targetType: 'ServiceCatalogue',
        targetId: item.id,
        requestId: req.requestId,
      });
      res.json({ success: true, message: 'Career service updated', data: item });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.get(
  '/career-services/orders',
  authenticate,
  authorizeRoles('super_admin', 'admin', 'finance_user', 'counsellor', 'hr_head'),
  async (_req, res, next) => {
    try {
      const orders = await CareerServiceOrder.find()
        .populate('candidateId', 'fullName email')
        .populate('assignedProviderId', 'fullName email')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Career service orders fetched', data: orders });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await SubscriptionPlan.find({ isActive: true }).sort({ priceMonthlyINR: 1 }).lean();
    res.json({ success: true, message: 'Subscription plans fetched', data: plans });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/me', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const filter = req.user?.companyId
      ? { $or: [{ userId: req.user.id }, { companyId: req.user.companyId }] }
      : { userId: req.user!.id };
    const [payments, subscriptions, serviceOrders, invoices] = await Promise.all([
      Payment.find(filter).sort({ createdAt: -1 }).lean(),
      Subscription.find(filter).sort({ createdAt: -1 }).lean(),
      CareerServiceOrder.find({ candidateId: req.user!.id }).sort({ createdAt: -1 }).lean(),
      req.user?.companyId
        ? EmployerInvoiceModel.find({ companyId: req.user.companyId }).sort({ createdAt: -1 }).lean()
        : Promise.resolve([]),
    ]);
    res.json({
      success: true,
      message: 'Billing history fetched',
      data: { payments, subscriptions, serviceOrders, invoices },
    });
  } catch (err) {
    next(err);
  }
});

const createOrderExtendedSchema = z.object({
  purpose: z.enum([
    'candidate_premium',
    'company_subscription',
    'hot_job',
    'featured_job',
    'career_service',
  ]),
  amountINR: z.number().positive(),
  companyId: z.string().optional(),
  planId: z.string().optional(),
  planCode: z.string().optional(),
  planName: z.string().optional(),
  billingCycle: z.enum(['monthly', 'yearly', 'one_time', 'trial']).optional(),
  validityDays: z.number().int().positive().optional(),
  serviceType: z.string().optional(),
  termsAccepted: z.boolean().default(true),
  idempotencyKey: z.string().optional(),
});

paymentsRouter.post('/create-order', authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createOrderExtendedSchema.parse(req.body);
    if (parsed.purpose === 'career_service' && !parsed.termsAccepted) {
      res.status(400).json({ success: false, message: 'Terms acceptance is required for career services' });
      return;
    }

    if (parsed.idempotencyKey) {
      const existing = await Payment.findOne({ idempotencyKey: parsed.idempotencyKey }).lean();
      if (existing) {
        res.status(200).json({
          success: true,
          message: 'Existing payment order returned (idempotent)',
          data: existing,
        });
        return;
      }
    }

    const planDetails = await resolvePlanDetails({
      planId: parsed.planId,
      planCode: parsed.planCode,
      planName: parsed.planName,
      validityDays: parsed.validityDays,
    });

    const razorpayOrderId = `order_${crypto.randomBytes(8).toString('hex')}`;
    const invoiceNumber = `ESS-${Date.now()}-${crypto.randomInt(100, 999)}`;

    const payment = await Payment.create({
      userId: req.user!.id,
      userRole: req.user!.role,
      companyId: parsed.companyId ?? req.user!.companyId,
      purpose: parsed.purpose,
      planId: planDetails.planId,
      planCode: planDetails.planCode,
      planName: planDetails.planName,
      billingCycle: parsed.billingCycle ?? (parsed.purpose === 'career_service' ? 'one_time' : 'monthly'),
      validityDays: planDetails.validityDays,
      serviceType: parsed.serviceType,
      amountINR: parsed.amountINR,
      currency: 'INR',
      razorpayOrderId,
      invoiceNumber,
      idempotencyKey: parsed.idempotencyKey,
      status: 'created',
    });

    if (parsed.purpose === 'career_service' && parsed.serviceType) {
      await CareerServiceOrder.create({
        candidateId: req.user!.id,
        serviceType: parsed.serviceType,
        priceINR: parsed.amountINR,
        paymentId: payment._id,
        termsAccepted: parsed.termsAccepted,
        status: 'pending_payment',
      });
    }

    res.status(201).json({ success: true, message: 'Payment order created', data: payment });
  } catch (err) {
    next(err);
  }
});

async function fulfillPaidOrder(paymentId: string, actorId: string, requestId?: string) {
  const payment = await Payment.findById(paymentId);
  if (!payment) return null;

  const { planDoc } = await resolvePlanDetails({
    planId: payment.planId ? payment.planId.toString() : undefined,
    planCode: payment.planCode,
  });

  const billingCycle: 'monthly' | 'yearly' | 'trial' =
    payment.billingCycle === 'yearly'
      ? 'yearly'
      : payment.billingCycle === 'trial'
      ? 'trial'
      : 'monthly';
  const durationDays =
    payment.validityDays ??
    planDoc?.validityDays ??
    (billingCycle === 'yearly' ? 365 : 30);
  const now = new Date();
  const endsAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  const planSnapshot = planDoc
    ? {
        name: planDoc.name,
        category: planDoc.category,
        basePriceINR: planDoc.basePriceINR ?? payment.amountINR,
        gstApplicable: Boolean(planDoc.gstApplicable),
        gstPercent: planDoc.gstPercent ?? 0,
        gstAmountINR: planDoc.gstAmountINR ?? 0,
        totalPriceINR: planDoc.totalPriceINR ?? payment.amountINR,
        validityDays: durationDays,
        features: planDoc.features ?? [],
        credits: planDoc.credits,
      }
    : undefined;

  const credits = planDoc?.credits
    ? {
        jobTotal: planDoc.credits.jobCredits ?? 0,
        jobUsed: 0,
        candidateViewTotal: planDoc.credits.candidateViews ?? 0,
        candidateViewUsed: 0,
        hotJobTotal: planDoc.credits.hotJobCredits ?? 0,
        hotJobUsed: 0,
        leadTotal: planDoc.credits.leadCredits ?? 0,
        leadUsed: 0,
      }
    : undefined;

  if (payment.purpose === 'candidate_premium') {
    await CandidateProfile.findOneAndUpdate({ userId: payment.userId }, { isPremium: true });
    await Subscription.findOneAndUpdate(
      { paymentId: payment._id },
      {
        $setOnInsert: {
          userId: payment.userId,
          planId: planDoc?._id ?? payment.planId,
          planCode: payment.planCode || planDoc?.code || 'CANDIDATE_PREMIUM',
          billingCycle,
          status: 'active',
          paymentStatus: 'paid',
          startsAt: now,
          endsAt,
          paymentId: payment._id,
          razorpayOrderId: payment.razorpayOrderId,
          razorpayPaymentId: payment.razorpayPaymentId,
          invoiceNumber: payment.invoiceNumber,
          ...(planSnapshot ? { planSnapshot } : {}),
          ...(credits ? { credits } : {}),
        },
      },
      { upsert: true }
    );
  } else if (payment.purpose === 'company_subscription' && payment.companyId) {
    await Subscription.findOneAndUpdate(
      { paymentId: payment._id },
      {
        $setOnInsert: {
          userId: payment.userId,
          companyId: payment.companyId,
          planId: planDoc?._id ?? payment.planId,
          planCode: payment.planCode || planDoc?.code || 'EMPLOYER_GROWTH',
          billingCycle,
          status: 'active',
          paymentStatus: 'paid',
          startsAt: now,
          endsAt,
          paymentId: payment._id,
          razorpayOrderId: payment.razorpayOrderId,
          razorpayPaymentId: payment.razorpayPaymentId,
          invoiceNumber: payment.invoiceNumber,
          ...(planSnapshot ? { planSnapshot } : {}),
          ...(credits ? { credits } : {}),
        },
      },
      { upsert: true }
    );
  } else if (payment.purpose === 'hot_job' && payment.jobId) {
    // Atomically upgrade job to Hot Job only if not already upgraded and paid
    const job = await JobModel.findOne({ _id: payment.jobId, isDeleted: false });
    if (job && !(job.classification === 'hot' && job.hotJobPaymentStatus === 'paid')) {
      const preservedExpiresAt =
        job.jobExpiresAt ||
        new Date(
          (job.jobActivatedAt || job.publishedAt || job.createdAt || now).getTime() +
            30 * 86400000
        );
      job.classification = 'hot';
      job.hotJobPaymentStatus = 'paid';
      job.hotJobUpgradePaymentId = payment._id;
      job.hotJobUpgradeAmountINR = payment.upgradeAmountINR ?? payment.amountINR;
      job.hotJobStartAt = now;
      // Preserve original job expiry date - do NOT restart validity on upgrade
      job.hotJobExpiresAt = preservedExpiresAt;
      if (!job.jobExpiresAt) job.jobExpiresAt = preservedExpiresAt;
      await job.save();
    }
  } else if (payment.purpose === 'career_service') {
    await CareerServiceOrder.findOneAndUpdate(
      { paymentId: payment._id },
      { status: 'scheduled', receiptNumber: `RCPT-${payment.invoiceNumber}` }
    );
  }

  await recordAuditLog({
    actorId,
    action: 'PAYMENT_VERIFIED',
    targetType: 'Payment',
    targetId: payment.id,
    requestId,
    metadata: {
      purpose: payment.purpose,
      amountINR: payment.amountINR,
      planCode: payment.planCode,
      planName: payment.planName,
      billingCycle: payment.billingCycle,
    },
  });

  return payment;
}

paymentsRouter.post('/verify', authenticate, async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = paymentVerifySchema.parse(req.body);
    const secret = env.PAYMENT_KEY_SECRET;
    if (secret && !secret.startsWith('your-')) {
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`${parsed.razorpayOrderId}|${parsed.razorpayPaymentId}`)
        .digest('hex');
      if (expected !== parsed.razorpaySignature) {
        res.status(400).json({ success: false, message: 'Invalid payment signature' });
        return;
      }
    }

    const payment = await Payment.findOneAndUpdate(
      { razorpayOrderId: parsed.razorpayOrderId, userId: req.user!.id },
      {
        razorpayPaymentId: parsed.razorpayPaymentId,
        razorpaySignature: parsed.razorpaySignature,
        status: 'paid',
        paidAt: new Date(),
      },
      { new: true }
    );
    if (!payment) {
      res.status(404).json({ success: false, message: 'Payment order not found' });
      return;
    }

    await fulfillPaidOrder(payment.id, req.user!.id, req.requestId);
    res.json({ success: true, message: 'Payment verified', data: payment });
  } catch (err) {
    next(err);
  }
});

// Idempotent Payment Gateway Webhook
const webhookSchema = z.object({
  idempotencyKey: z.string().min(4),
  eventType: z.string().default('payment.captured'),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
});

paymentsRouter.post('/webhook', async (req: RequestWithId, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (
      env.PAYMENT_WEBHOOK_SECRET &&
      env.PAYMENT_WEBHOOK_SECRET !== 'dev-webhook-secret' &&
      !env.PAYMENT_WEBHOOK_SECRET.startsWith('your-')
    ) {
      const expectedSig = crypto
        .createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET)
        .update(JSON.stringify(req.body))
        .digest('hex');
      if (signature !== expectedSig) {
        res.status(400).json({ success: false, message: 'Invalid webhook signature' });
        return;
      }
    }

    const parsed = webhookSchema.parse(req.body);
    const alreadyProcessed = await WebhookEventModel.findOne({
      idempotencyKey: parsed.idempotencyKey,
    }).lean();
    if (alreadyProcessed) {
      res.status(200).json({
        success: true,
        message: 'Webhook already processed (idempotent)',
        data: { duplicate: true, eventId: alreadyProcessed._id },
      });
      return;
    }

    await WebhookEventModel.create({
      idempotencyKey: parsed.idempotencyKey,
      eventType: parsed.eventType,
      orderId: parsed.razorpayOrderId,
    });

    const isFailure = parsed.eventType.toLowerCase().includes('fail');
    const payment = await Payment.findOneAndUpdate(
      { razorpayOrderId: parsed.razorpayOrderId },
      {
        razorpayPaymentId: parsed.razorpayPaymentId,
        status: isFailure ? 'failed' : 'paid',
        ...(isFailure ? {} : { paidAt: new Date() }),
      },
      { new: true }
    );
    if (payment && !isFailure) {
      await fulfillPaidOrder(payment.id, payment.userId.toString(), req.requestId);
    }

    res.status(200).json({
      success: true,
      message: 'Webhook processed',
      data: { duplicate: false, paymentStatus: payment?.status ?? 'not_found' },
    });
  } catch (err) {
    next(err);
  }
});

// --- Career Service Fulfilment ---
paymentsRouter.patch(
  '/career-services/orders/:id/assign',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const { assignedProviderId } = z.object({ assignedProviderId: z.string().min(1) }).parse(req.body);
      const order = await CareerServiceOrder.findByIdAndUpdate(
        req.params.id,
        { assignedProviderId, status: 'assigned' },
        { new: true }
      );
      if (!order) {
        res.status(404).json({ success: false, message: 'Service order not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CAREER_SERVICE_ASSIGNED',
        targetType: 'CareerServiceOrder',
        targetId: order.id,
        requestId: req.requestId,
      });
      res.json({ success: true, message: 'Service order assigned', data: order });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.patch(
  '/career-services/orders/:id/complete',
  authenticate,
  authorizeRoles('super_admin', 'admin', 'finance_user', 'counsellor', 'hr_head'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const { deliverablesNote } = z.object({ deliverablesNote: z.string().min(3) }).parse(req.body);
      const order = await CareerServiceOrder.findByIdAndUpdate(
        req.params.id,
        { deliverablesNote, status: 'completed' },
        { new: true }
      );
      if (!order) {
        res.status(404).json({ success: false, message: 'Service order not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CAREER_SERVICE_COMPLETED',
        targetType: 'CareerServiceOrder',
        targetId: order.id,
        requestId: req.requestId,
      });
      res.json({ success: true, message: 'Service order completed', data: order });
    } catch (err) {
      next(err);
    }
  }
);

// --- Refunds ---
paymentsRouter.post('/refunds', authenticate, async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = z
      .object({
        paymentId: z.string().min(1),
        serviceOrderId: z.string().optional(),
        invoiceId: z.string().optional(),
        amountINR: z.number().positive(),
        reason: z.string().min(5),
      })
      .parse(req.body);

    const payment = await Payment.findById(parsed.paymentId);
    if (!payment || payment.status !== 'paid') {
      res.status(400).json({ success: false, message: 'Refunds can only be requested on paid transactions' });
      return;
    }

    const refund = await RefundModel.create({
      ...parsed,
      requestedBy: req.user!.id,
      status: 'requested',
    });

    if (parsed.serviceOrderId) {
      await CareerServiceOrder.findByIdAndUpdate(parsed.serviceOrderId, { status: 'refund_requested' });
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'REFUND_REQUESTED',
      targetType: 'Refund',
      targetId: refund.id,
      requestId: req.requestId,
      reason: parsed.reason,
    });

    res.status(201).json({ success: true, message: 'Refund request submitted', data: refund });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get(
  '/refunds',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (_req, res, next) => {
    try {
      const refunds = await RefundModel.find()
        .populate('requestedBy', 'fullName email')
        .populate('paymentId', 'invoiceNumber amountINR purpose')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Refunds fetched', data: refunds });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.patch(
  '/refunds/:id/decision',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          status: z.enum(['approved', 'rejected', 'processed']),
          decisionReason: z.string().min(3, 'Mandatory Finance decision reason is required'),
        })
        .parse(req.body);

      const refund = await RefundModel.findByIdAndUpdate(
        req.params.id,
        {
          status: parsed.status,
          decisionReason: parsed.decisionReason,
          reviewedBy: req.user!.id,
          reviewedAt: new Date(),
        },
        { new: true }
      );
      if (!refund) {
        res.status(404).json({ success: false, message: 'Refund request not found' });
        return;
      }

      if (parsed.status === 'approved' || parsed.status === 'processed') {
        await Payment.findByIdAndUpdate(refund.paymentId, { status: 'refunded' });
        if (refund.serviceOrderId) {
          await CareerServiceOrder.findByIdAndUpdate(refund.serviceOrderId, { status: 'refunded' });
        }
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: `REFUND_${parsed.status.toUpperCase()}`,
        targetType: 'Refund',
        targetId: refund.id,
        requestId: req.requestId,
        reason: parsed.decisionReason,
      });

      res.json({ success: true, message: `Refund ${parsed.status}`, data: refund });
    } catch (err) {
      next(err);
    }
  }
);

// --- Employer Invoices (Strictly separated from Candidate Career Services) ---
paymentsRouter.post(
  '/invoices',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          companyId: z.string().min(1),
          placementId: z.string().optional(),
          billingType: z.enum(['subscription', 'per_job', 'managed_recruitment', 'placement_fee', 'milestone']),
          lines: z
            .array(
              z.object({
                description: z.string().min(2),
                quantity: z.number().int().min(1).default(1),
                unitPriceINR: z.number().min(0),
              })
            )
            .min(1),
          gstRatePercent: z.number().min(0).max(28).default(18),
        })
        .parse(req.body);

      if (parsed.placementId) {
        const placement = await PlacementModel.findById(parsed.placementId).lean();
        if (!placement || !placement.financeBillingTriggered) {
          res.status(400).json({
            success: false,
            message: 'Placement invoice requires verified joining and Finance billing trigger',
          });
          return;
        }
      }

      const lines = parsed.lines.map((l) => ({
        ...l,
        amountINR: l.quantity * l.unitPriceINR,
      }));
      const subtotalINR = lines.reduce((acc, l) => acc + l.amountINR, 0);
      const gstINR = Math.round((subtotalINR * parsed.gstRatePercent) / 100);
      const totalINR = subtotalINR + gstINR;
      const invoiceNumber = `INV-EMP-${Date.now()}-${crypto.randomInt(100, 999)}`;

      const invoice = await EmployerInvoiceModel.create({
        invoiceNumber,
        companyId: parsed.companyId,
        placementId: parsed.placementId,
        billingType: parsed.billingType,
        lines,
        subtotalINR,
        gstINR,
        totalINR,
        status: 'Issued',
        approvedTriggerBy: req.user!.id,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'EMPLOYER_INVOICE_ISSUED',
        targetType: 'EmployerInvoice',
        targetId: invoice.id,
        requestId: req.requestId,
        afterSummary: { totalINR, billingType: parsed.billingType },
      });

      res.status(201).json({ success: true, message: 'Employer invoice issued', data: invoice });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.get(
  '/invoices',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (_req, res, next) => {
    try {
      const invoices = await EmployerInvoiceModel.find()
        .populate('companyId', 'name')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Employer invoices fetched', data: invoices });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.patch(
  '/invoices/:id/status',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          status: z.enum(['Draft', 'Issued', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled', 'Credited']),
          paidINR: z.number().min(0).optional(),
          paymentReference: z.string().optional(),
          reconciliationStatus: z.enum(['unreconciled', 'reconciled']).optional(),
          reason: z.string().min(3),
        })
        .parse(req.body);

      const invoice = await EmployerInvoiceModel.findById(req.params.id);
      if (!invoice) {
        res.status(404).json({ success: false, message: 'Invoice not found' });
        return;
      }

      invoice.status = parsed.status;
      if (parsed.paidINR !== undefined) invoice.paidINR = parsed.paidINR;
      if (parsed.paymentReference) invoice.paymentReferences.push(parsed.paymentReference);
      if (parsed.reconciliationStatus) invoice.reconciliationStatus = parsed.reconciliationStatus;
      await invoice.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `EMPLOYER_INVOICE_${parsed.status.toUpperCase().replace(/\s+/g, '_')}`,
        targetType: 'EmployerInvoice',
        targetId: invoice.id,
        requestId: req.requestId,
        reason: parsed.reason,
      });

      res.json({ success: true, message: 'Invoice updated', data: invoice });
    } catch (err) {
      next(err);
    }
  }
);

// --- Finance Reconciliation Report ---
paymentsRouter.get(
  '/finance/reconciliation',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PAYMENTS),
  async (_req, res, next) => {
    try {
      const [candidatePaid, refundedTotal, employerInvoices] = await Promise.all([
        Payment.aggregate([
          { $match: { purpose: { $in: ['career_service', 'candidate_premium'] }, status: 'paid' } },
          { $group: { _id: null, totalINR: { $sum: '$amountINR' }, count: { $sum: 1 } } },
        ]),
        RefundModel.aggregate([
          { $match: { status: { $in: ['approved', 'processed'] } } },
          { $group: { _id: null, totalINR: { $sum: '$amountINR' }, count: { $sum: 1 } } },
        ]),
        EmployerInvoiceModel.find().lean(),
      ]);

      const employerInvoicedINR = employerInvoices.reduce((acc, i) => acc + i.totalINR, 0);
      const employerCollectedINR = employerInvoices.reduce((acc, i) => acc + i.paidINR, 0);
      const overdueInvoices = employerInvoices.filter((i) => i.status === 'Overdue');
      const unreconciledCount = employerInvoices.filter(
        (i) => i.reconciliationStatus === 'unreconciled'
      ).length;

      res.json({
        success: true,
        message: 'Finance reconciliation report generated',
        data: {
          candidateServicesRevenueINR: candidatePaid[0]?.totalINR ?? 0,
          candidateServicesCount: candidatePaid[0]?.count ?? 0,
          refundedINR: refundedTotal[0]?.totalINR ?? 0,
          employerInvoicedINR,
          employerCollectedINR,
          employerOutstandingINR: Math.max(0, employerInvoicedINR - employerCollectedINR),
          overdueInvoicesCount: overdueInvoices.length,
          overdueInvoicesINR: overdueInvoices.reduce((acc, i) => acc + Math.max(0, i.totalINR - i.paidINR), 0),
          unreconciledInvoicesCount: unreconciledCount,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post('/razorpay/refund-webhook', async (req: RequestWithId, res, next) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = JSON.stringify(req.body || {});
    if (
      env.PAYMENT_WEBHOOK_SECRET &&
      env.PAYMENT_WEBHOOK_SECRET !== 'dev-webhook-secret' &&
      !verifyRazorpayWebhookSignature(rawBody, signature, env.PAYMENT_WEBHOOK_SECRET)
    ) {
      res.status(400).json({ success: false, message: 'Invalid Razorpay webhook signature' });
      return;
    }

    const event = String(req.body?.event || '');
    const refundEntity = req.body?.payload?.refund?.entity;
    const paymentId = refundEntity?.payment_id ? String(refundEntity.payment_id) : undefined;
    const refundId = refundEntity?.id ? String(refundEntity.id) : undefined;

    if (!paymentId || !['refund.created', 'refund.processed', 'refund.failed'].includes(event)) {
      res.json({ success: true, message: 'Event ignored' });
      return;
    }

    const payment = await Payment.findOne({ razorpayPaymentId: paymentId });
    if (!payment) {
      res.status(404).json({ success: false, message: 'Payment record not found' });
      return;
    }

    // Idempotent state transitions
    const now = new Date();
    if (refundId && !payment.refundId) payment.refundId = refundId;
    if (event === 'refund.created' && payment.refundStatus !== 'refund_processed') {
      payment.refundStatus = 'refund_pending';
      payment.refundInitiatedAt = payment.refundInitiatedAt || now;
    } else if (event === 'refund.processed') {
      payment.refundStatus = 'refund_processed';
      payment.status = 'refunded';
      payment.refundProcessedAt = now;
      payment.refundFailureReason = undefined;
    } else if (event === 'refund.failed' && payment.refundStatus !== 'refund_processed') {
      payment.refundStatus = 'refund_failed';
      payment.refundFailedAt = now;
      payment.refundFailureReason =
        refundEntity?.error_description || refundEntity?.status || 'Razorpay refund failed';
    }
    await payment.save();

    await recordAuditLog({
      actorId: payment.userId.toString(),
      action: `RAZORPAY_${event.replace('.', '_').toUpperCase()}`,
      targetType: 'Payment',
      targetId: payment.id,
      metadata: { refundId, paymentId, refundStatus: payment.refundStatus },
    });

    res.json({ success: true, message: `Webhook ${event} processed`, data: { refundStatus: payment.refundStatus } });
  } catch (err) {
    next(err);
  }
});
