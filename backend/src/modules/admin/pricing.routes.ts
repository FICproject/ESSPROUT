import { Router } from 'express';
import { z } from 'zod';
import {
  CreditAdjustmentHistory,
  PlanVersionHistory,
  Subscription,
  SubscriptionPlan,
} from '../../database/models/Subscription.js';
import { type AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';

export const pricingRouter = Router();

const creditsSchema = z.object({
  jobCredits: z.number().min(0).default(0),
  maxActiveJobs: z.number().min(0).optional(),
  candidateViews: z.number().min(0).default(0),
  hotJobCredits: z.number().min(0).default(0),
  hotJobVisibilityDays: z.number().min(1).default(30),
  candidateSearchPermission: z.boolean().default(false),
  resumeDownloadPermission: z.boolean().default(false),
  candidateContactAccess: z.boolean().default(false),
  advancedSearchFilters: z.boolean().default(false),
  priorityVisibility: z.boolean().default(false),
  leadExtractionEnabled: z.boolean().default(false),
  leadCredits: z.number().min(0).default(0),
});

const pricingPlanSchema = z.object({
  code: z.string().min(2).optional(),
  name: z.string().min(2),
  audience: z.enum(['candidate', 'employer']).default('employer'),
  category: z
    .enum(['job_posting', 'candidate_access', 'hot_vacancy', 'combo', 'candidate'])
    .default('job_posting'),
  shortDescription: z.string().optional().default(''),
  detailedDescription: z.string().optional().default(''),
  displayOrder: z.number().default(0),
  icon: z.string().optional().default('briefcase'),
  isFeatured: z.boolean().default(false),
  isPopular: z.boolean().default(false),
  basePriceINR: z.number().min(0),
  gstApplicable: z.boolean().default(false),
  gstPercent: z.number().min(0).max(100).default(18),
  currency: z.string().default('INR'),
  priceYearlyINR: z.number().min(0).optional(),
  validityDays: z.number().min(1).default(30),
  startPolicy: z.string().default('On payment activation'),
  expiryPolicy: z.string().default('After validity duration'),
  renewalAvailable: z.boolean().default(true),
  credits: creditsSchema.default({}),
  features: z.array(z.string()).default([]),
  status: z.enum(['draft', 'published', 'inactive', 'archived']).default('draft'),
  availableForPurchase: z.boolean().default(true),
  displayOnPricingPage: z.boolean().default(true),
  sellingStartDate: z.string().optional().nullable(),
  sellingEndDate: z.string().optional().nullable(),
});

function computePricing(basePriceINR: number, gstApplicable: boolean, gstPercent: number) {
  const gstAmountINR = gstApplicable ? Math.round((basePriceINR * gstPercent) / 100) : 0;
  const totalPriceINR = basePriceINR + gstAmountINR;
  return { gstAmountINR, totalPriceINR };
}

function generatePlanCode(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  return `${slug}_${Date.now().toString(36)}`;
}

pricingRouter.get('/overview', async (_req, res, next) => {
  try {
    const now = new Date();
    const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [plans, subscriptions] = await Promise.all([
      SubscriptionPlan.find().lean(),
      Subscription.find().lean(),
    ]);

    const totalPlans = plans.length;
    const activePlans = plans.filter((p) => p.isActive && p.status === 'published').length;
    const inactivePlans = totalPlans - activePlans;

    const totalSubscriptions = subscriptions.length;
    const activeSubscriptions = subscriptions.filter(
      (s) => s.status === 'active' && new Date(s.endsAt) >= now
    ).length;
    const expiredSubscriptions = subscriptions.filter(
      (s) => s.status === 'expired' || (s.status === 'active' && new Date(s.endsAt) < now)
    ).length;
    const pendingSubscriptions = subscriptions.filter((s) => s.status === 'pending').length;
    const cancelledSubscriptions = subscriptions.filter((s) => s.status === 'cancelled').length;
    const upcomingExpiries = subscriptions.filter(
      (s) => s.status === 'active' && new Date(s.endsAt) >= now && new Date(s.endsAt) <= soon
    ).length;

    let totalRevenueINR = 0;
    let totalGstINR = 0;
    for (const s of subscriptions) {
      if (s.paymentStatus === 'paid' && s.planSnapshot) {
        totalRevenueINR += Number(s.planSnapshot.totalPriceINR ?? 0);
        totalGstINR += Number(s.planSnapshot.gstAmountINR ?? 0);
      }
    }

    res.json({
      success: true,
      message: 'Pricing overview fetched',
      data: {
        totalPlans,
        activePlans,
        inactivePlans,
        totalPurchases: totalSubscriptions,
        totalSubscriptions,
        activeSubscriptions,
        expiredSubscriptions,
        pendingSubscriptions,
        cancelledSubscriptions,
        upcomingExpiries,
        totalRevenueINR,
        totalGstINR,
      },
    });
  } catch (err) {
    next(err);
  }
});

pricingRouter.get('/plans', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.category && req.query.category !== 'all') {
      filter.category = req.query.category;
    }
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { code: rx }];
    }

    const [plans, purchaseCounts] = await Promise.all([
      SubscriptionPlan.find(filter).sort({ displayOrder: 1, basePriceINR: 1 }).lean(),
      Subscription.aggregate([{ $group: { _id: '$planCode', count: { $sum: 1 } } }]),
    ]);

    const countMap = new Map<string, number>();
    for (const row of purchaseCounts) {
      countMap.set(row._id, row.count);
    }

    const data = plans.map((p) => ({
      ...p,
      purchaseCount: countMap.get(p.code) ?? 0,
    }));

    res.json({ success: true, message: 'Pricing plans fetched', data });
  } catch (err) {
    next(err);
  }
});

pricingRouter.post('/plans', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = pricingPlanSchema.parse(req.body);
    const { gstAmountINR, totalPriceINR } = computePricing(
      parsed.basePriceINR,
      parsed.gstApplicable,
      parsed.gstPercent
    );
    const code = parsed.code?.trim() || generatePlanCode(parsed.name);
    const isActive = parsed.status === 'published';

    const plan = await SubscriptionPlan.create({
      ...parsed,
      code,
      gstAmountINR,
      totalPriceINR,
      priceMonthlyINR: totalPriceINR,
      priceYearlyINR: parsed.priceYearlyINR ?? totalPriceINR * 10,
      isActive,
      version: 1,
      sellingStartDate: parsed.sellingStartDate ? new Date(parsed.sellingStartDate) : undefined,
      sellingEndDate: parsed.sellingEndDate ? new Date(parsed.sellingEndDate) : undefined,
    });

    await PlanVersionHistory.create({
      planId: plan._id,
      planCode: plan.code,
      version: 1,
      adminId: req.user?.id,
      action: 'PLAN_CREATED',
      newValues: plan.toObject(),
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'PLAN_CREATED',
      targetType: 'SubscriptionPlan',
      targetId: plan.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, message: 'Pricing plan created', data: plan });
  } catch (err) {
    next(err);
  }
});

pricingRouter.patch('/plans/:id', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const existing = await SubscriptionPlan.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Plan not found' });
      return;
    }

    const parsed = pricingPlanSchema.partial().parse(req.body);
    const prevSnapshot = existing.toObject();

    const nextBase = parsed.basePriceINR ?? existing.basePriceINR;
    const nextGstApp = parsed.gstApplicable ?? existing.gstApplicable;
    const nextGstPct = parsed.gstPercent ?? existing.gstPercent;
    const { gstAmountINR, totalPriceINR } = computePricing(nextBase, nextGstApp, nextGstPct);

    const nextStatus = parsed.status ?? existing.status;
    Object.assign(existing, parsed, {
      gstAmountINR,
      totalPriceINR,
      priceMonthlyINR: totalPriceINR,
      isActive: nextStatus === 'published',
      version: (existing.version ?? 1) + 1,
      sellingStartDate:
        parsed.sellingStartDate === null
          ? undefined
          : parsed.sellingStartDate
          ? new Date(parsed.sellingStartDate)
          : existing.sellingStartDate,
      sellingEndDate:
        parsed.sellingEndDate === null
          ? undefined
          : parsed.sellingEndDate
          ? new Date(parsed.sellingEndDate)
          : existing.sellingEndDate,
    });

    await existing.save();

    await PlanVersionHistory.create({
      planId: existing._id,
      planCode: existing.code,
      version: existing.version,
      adminId: req.user?.id,
      action: 'PLAN_UPDATED',
      previousValues: prevSnapshot,
      newValues: existing.toObject(),
      reason: typeof req.body.reason === 'string' ? req.body.reason : undefined,
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'PLAN_UPDATED',
      targetType: 'SubscriptionPlan',
      targetId: existing.id,
      requestId: req.requestId,
      afterSummary: { version: existing.version, totalPriceINR, status: nextStatus },
    });

    res.json({ success: true, message: 'Pricing plan updated', data: existing });
  } catch (err) {
    next(err);
  }
});

pricingRouter.post('/plans/:id/duplicate', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const source = await SubscriptionPlan.findById(req.params.id).lean();
    if (!source) {
      res.status(404).json({ success: false, message: 'Plan not found' });
      return;
    }

    const { _id, __v, createdAt, updatedAt, ...rest } = source as Record<string, unknown>;
    const copy = await SubscriptionPlan.create({
      ...rest,
      code: generatePlanCode(`${source.name}_copy`),
      name: `${source.name} (Copy)`,
      status: 'draft',
      isActive: false,
      version: 1,
    });

    res.status(201).json({ success: true, message: 'Plan duplicated as draft', data: copy });
  } catch (err) {
    next(err);
  }
});

pricingRouter.get('/plans/:id/history', async (req, res, next) => {
  try {
    const data = await PlanVersionHistory.find({ planId: req.params.id })
      .populate('adminId', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Plan version history fetched', data });
  } catch (err) {
    next(err);
  }
});

pricingRouter.get('/subscriptions', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    const items = await Subscription.find(filter)
      .populate('userId', 'fullName email phone')
      .populate('companyId', 'name email contactPhone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Subscriptions fetched', data: items });
  } catch (err) {
    next(err);
  }
});

pricingRouter.get('/subscriptions/:id', async (req, res, next) => {
  try {
    const sub = await Subscription.findById(req.params.id)
      .populate('userId', 'fullName email phone')
      .populate('companyId', 'name email contactPhone')
      .lean();
    if (!sub) {
      res.status(404).json({ success: false, message: 'Subscription not found' });
      return;
    }
    const adjustments = await CreditAdjustmentHistory.find({ subscriptionId: sub._id })
      .populate('adminId', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      success: true,
      message: 'Subscription details fetched',
      data: { ...sub, creditAdjustments: adjustments },
    });
  } catch (err) {
    next(err);
  }
});

pricingRouter.post(
  '/subscriptions/:id/adjust-credits',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          creditType: z.enum(['job', 'candidate_view', 'hot_job']),
          adjustmentType: z.enum(['add', 'remove']),
          quantity: z.number().int().positive(),
          reason: z.string().min(2),
          remarks: z.string().optional(),
        })
        .parse(req.body);

      const sub = await Subscription.findById(req.params.id);
      if (!sub) {
        res.status(404).json({ success: false, message: 'Subscription not found' });
        return;
      }

      if (!sub.credits) {
        sub.credits = {
          jobTotal: 0,
          jobUsed: 0,
          candidateViewTotal: 0,
          candidateViewUsed: 0,
          hotJobTotal: 0,
          hotJobUsed: 0,
          leadTotal: 0,
          leadUsed: 0,
        };
      }

      const key =
        parsed.creditType === 'job'
          ? 'jobTotal'
          : parsed.creditType === 'candidate_view'
          ? 'candidateViewTotal'
          : 'hotJobTotal';
      const previousBalance = Number(sub.credits[key] ?? 0);
      const delta = parsed.adjustmentType === 'add' ? parsed.quantity : -parsed.quantity;
      const newBalance = Math.max(0, previousBalance + delta);
      sub.credits[key] = newBalance;
      sub.markModified('credits');
      await sub.save();

      const history = await CreditAdjustmentHistory.create({
        adminId: req.user!.id,
        companyId: sub.companyId,
        subscriptionId: sub._id,
        creditType: parsed.creditType,
        adjustmentType: parsed.adjustmentType,
        previousBalance,
        adjustedQuantity: parsed.quantity,
        newBalance,
        reason: parsed.reason,
        remarks: parsed.remarks,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CREDITS_ADJUSTED',
        targetType: 'Subscription',
        targetId: sub.id,
        requestId: req.requestId,
        afterSummary: {
          creditType: parsed.creditType,
          previousBalance,
          newBalance,
          reason: parsed.reason,
        },
      });

      res.json({
        success: true,
        message: 'Credits adjusted',
        data: { subscription: sub, adjustment: history },
      });
    } catch (err) {
      next(err);
    }
  }
);

pricingRouter.post(
  '/subscriptions/:id/extend-validity',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          newEndsAt: z.string().min(4),
          reason: z.string().min(2),
          remarks: z.string().optional(),
        })
        .parse(req.body);

      const sub = await Subscription.findById(req.params.id);
      if (!sub) {
        res.status(404).json({ success: false, message: 'Subscription not found' });
        return;
      }

      const previousEndsAt = sub.endsAt;
      const nextEndsAt = new Date(parsed.newEndsAt);
      sub.endsAt = nextEndsAt;
      if (sub.status === 'expired' && nextEndsAt > new Date()) {
        sub.status = 'active';
      }
      sub.validityHistory.push({
        previousEndsAt,
        newEndsAt: nextEndsAt,
        reason: parsed.reason,
        remarks: parsed.remarks,
        adminId: req.user!.id as unknown as typeof sub.userId,
        changedAt: new Date(),
      });
      await sub.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'SUBSCRIPTION_EXTENDED',
        targetType: 'Subscription',
        targetId: sub.id,
        requestId: req.requestId,
        afterSummary: { previousEndsAt, newEndsAt: nextEndsAt, reason: parsed.reason },
      });

      res.json({ success: true, message: 'Subscription validity updated', data: sub });
    } catch (err) {
      next(err);
    }
  }
);
