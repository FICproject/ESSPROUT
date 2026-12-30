import { Router } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { jobCreateSchema, jobDecisionSchema } from '@essprout/schemas';
import { JOB_TRANSITIONS } from '@essprout/constants';
import { PERMISSIONS, hasPermission } from '@essprout/permissions';
import type { JobStatus } from '@essprout/types';
import { JobModel } from '../../database/models/Job.js';
import { HotJobPackageModel } from '../../database/models/HotJobPackage.js';
import { Payment } from '../../database/models/Payment.js';
import { Subscription } from '../../database/models/Subscription.js';
import { CompanyModel } from '../../database/models/Company.js';
import { CompanyBranchModel } from '../../database/models/CompanyBranch.js';
import { UserModel } from '../../database/models/User.js';
import { JobApprovalModel } from '../../database/models/EmployerExtras.js';
import { LocationModel } from '../../database/models/Location.js';
import {
  authenticate,
  authorizeRoles,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { assertValidTransition } from '../../services/transition.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { dispatchNotification } from '../../services/notification.service.js';
import { getAuthorizedCompanyBranchIds } from '../../services/rbac.service.js';
import { createRazorpayOrder, isRazorpayConfigured } from '../../services/razorpay.service.js';
import {
  calculateProratedHotJobUpgrade,
  consumeJobQuotaAtomically,
  getEmployerQuotaSummary,
  releaseJobQuotaAtomically,
  roundINR,
} from '../../services/quota.service.js';

export const jobsRouter = Router();

async function notifyManagersAndOwner(
  companyId: string,
  title: string,
  message: string,
  eventKey = 'JOB_PENDING_APPROVAL'
) {
  const recipients = await UserModel.find({
    companyId,
    role: { $in: ['recruitment_manager', 'company_owner'] },
    isActive: true,
    isDeleted: false,
  })
    .select('_id')
    .lean();

  await Promise.all(
    recipients.map((u) =>
      dispatchNotification({
        userId: u._id.toString(),
        eventKey,
        title,
        message,
        type: 'system',
      })
    )
  );
}

jobsRouter.get('/', async (req, res, next) => {
  try {
    const {
      q,
      companyId,
      location,
      state,
      district,
      pincode,
      industry,
      skills,
      qualification,
      experienceMin,
      experienceMax,
      salaryMin,
      salaryMax,
      category,
      jobType,
      workMode,
      classification,
      hiringChannel,
      page = '1',
      limit = '20',
    } = req.query;

    const filter: Record<string, unknown> = { status: 'published', isDeleted: false };
    if (companyId && /^[0-9a-fA-F]{24}$/.test(String(companyId))) {
      filter.companyId = String(companyId);
    }
    if (q) {
      const rx = { $regex: String(q), $options: 'i' };
      filter.$or = [{ title: rx }, { skills: rx }, { category: rx }];
    }
    if (location) filter.location = { $regex: String(location), $options: 'i' };
    if (state) filter['locationDetails.state'] = { $regex: String(state), $options: 'i' };
    if (district) filter['locationDetails.district'] = { $regex: String(district), $options: 'i' };
    if (pincode) filter['locationDetails.pincode'] = String(pincode);
    if (industry) filter.industry = String(industry);
    if (qualification) filter.qualification = { $regex: String(qualification), $options: 'i' };
    if (skills) {
      const skillList = String(skills)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (skillList.length > 0) filter.skills = { $in: skillList };
    }
    if (experienceMin !== undefined) filter.experienceMax = { $gte: Number(experienceMin) };
    if (experienceMax !== undefined) filter.experienceMin = { $lte: Number(experienceMax) };
    if (salaryMin !== undefined) filter.salaryMax = { $gte: Number(salaryMin) };
    if (salaryMax !== undefined) filter.salaryMin = { $lte: Number(salaryMax) };
    if (category) filter.category = String(category);
    if (jobType) filter.jobType = String(jobType);
    if (workMode) filter.workMode = String(workMode);
    if (classification) {
      filter.classification = String(classification);
    }
    if (hiringChannel) filter.hiringChannel = String(hiringChannel);

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));

    const [items, total] = await Promise.all([
      JobModel.find(filter)
        .populate('companyId', 'name logoUrl location')
        .populate('branchId', 'name code location')
        .sort({ isFeatured: -1, createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      JobModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      message: 'Jobs fetched',
      data: items,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get('/category-counts', async (_req, res, next) => {
  try {
    const rows = await JobModel.aggregate([
      { $match: { status: 'published', isDeleted: false } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const counts: Record<string, number> = {};
    for (const r of rows) {
      if (r._id) counts[String(r._id)] = Number(r.count);
    }
    res.json({ success: true, message: 'Category counts fetched', data: counts });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get('/hot-packages', async (_req, res, next) => {
  try {
    const packages = await HotJobPackageModel.find({ isActive: true })
      .sort({ priceINR: 1 })
      .lean();
    res.json({ success: true, message: 'Hot job packages fetched', data: packages });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get('/locations', async (_req, res, next) => {
  try {
    const [jobLocations, masterCities] = await Promise.all([
      JobModel.distinct('location', { status: 'published', isDeleted: false }),
      LocationModel.distinct('cityTown', { isActive: true }),
    ]);
    const merged = Array.from(new Set([...masterCities, ...jobLocations])).sort();
    res.json({ success: true, message: 'Locations fetched', data: merged });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get(
  '/company',
  authenticate,
  authorizeRoles(
    'company_owner',
    'employer_hr',
    'recruitment_manager',
    'hr_head',
    'hr_operations_manager'
  ),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user);
      if (authorizedBranches !== null && authorizedBranches.length === 0) {
        res.json({ success: true, message: 'Company jobs fetched', data: [] });
        return;
      }

      const filter: Record<string, unknown> = {
        companyId: req.user.companyId,
        isDeleted: false,
      };
      if (authorizedBranches !== null) {
        filter.branchId = { $in: authorizedBranches };
      }
      if (req.query.branchId) {
        const requestedBranchId = String(req.query.branchId);
        if (authorizedBranches !== null && !authorizedBranches.includes(requestedBranchId)) {
          res.status(403).json({ success: false, message: 'Forbidden: branch outside your scope' });
          return;
        }
        filter.branchId = requestedBranchId;
      }
      if (req.query.status) {
        filter.status = String(req.query.status);
      }

      const jobs = await JobModel.find(filter)
        .populate('branchId', 'name code location hrManagerId')
        .populate('createdBy', 'name email role')
        .populate('reviewedBy', 'name email role')
        .populate('approvedBy', 'name email role')
        .populate('rejectedBy', 'name email role')
        .populate('publishedBy', 'name email role')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Company jobs fetched', data: jobs });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.get(
  '/company/summary',
  authenticate,
  authorizeRoles(
    'company_owner',
    'employer_hr',
    'recruitment_manager',
    'hr_head',
    'hr_operations_manager'
  ),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user);
      if (authorizedBranches !== null && authorizedBranches.length === 0) {
        res.json({
          success: true,
          message: 'Company job summary fetched',
          data: {
            total: 0,
            draft: 0,
            pendingApproval: 0,
            approved: 0,
            published: 0,
            rejected: 0,
            paused: 0,
            closed: 0,
          },
        });
        return;
      }
      const filter: Record<string, unknown> = { companyId: req.user.companyId, isDeleted: false };
      if (authorizedBranches !== null) {
        filter.branchId = { $in: authorizedBranches };
      }
      const jobs = await JobModel.find(filter).select('status').lean();
      const countBy = (st: string) => jobs.filter((j) => j.status === st).length;
      res.json({
        success: true,
        message: 'Company job summary fetched',
        data: {
          total: jobs.length,
          draft: countBy('draft'),
          pendingApproval: countBy('pending_approval'),
          approved: countBy('approved'),
          published: countBy('published'),
          rejected: countBy('rejected'),
          paused: countBy('paused'),
          closed: countBy('closed'),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.get(
  '/company/quota',
  authenticate,
  authorizeRoles(
    'company_owner',
    'employer_hr',
    'recruitment_manager',
    'hr_head',
    'hr_operations_manager'
  ),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const summary = await getEmployerQuotaSummary(req.user.companyId);
      res.json({
        success: true,
        message: 'Employer job posting quota fetched',
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.get('/:id', async (req, res, next) => {
  try {
    const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false })
      .populate('companyId', 'name logoUrl location industry website')
      .populate('branchId', 'name code location')
      .lean();
    if (!job || job.status !== 'published') {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }
    res.json({ success: true, message: 'Job fetched', data: job });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.CREATE_JOBS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = jobCreateSchema.parse(req.body);
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }

      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user);
      let resolvedBranchId = parsed.branchId;

      if (resolvedBranchId) {
        const branch = await CompanyBranchModel.findOne({
          _id: resolvedBranchId,
          companyId: req.user.companyId,
        }).lean();
        if (!branch) {
          res.status(404).json({ success: false, message: 'Branch not found for this company' });
          return;
        }
        if (authorizedBranches !== null && !authorizedBranches.includes(resolvedBranchId)) {
          res.status(403).json({
            success: false,
            message: 'Forbidden: cannot create vacancy for an unassigned branch',
          });
          return;
        }
      } else if (authorizedBranches !== null) {
        if (authorizedBranches.length === 0) {
          res.status(403).json({
            success: false,
            message: 'Forbidden: no branch assigned to your account',
          });
          return;
        }
        resolvedBranchId = authorizedBranches[0];
      }

      const canApprove = hasPermission(req.user.role, PERMISSIONS.APPROVE_JOBS);
      let requestedStatus: JobStatus = parsed.status ?? (canApprove ? 'published' : 'pending_approval');

      if (!canApprove && ['approved', 'published'].includes(requestedStatus)) {
        res.status(403).json({
          success: false,
          message:
            'HR employees cannot approve or publish vacancies without HR Manager approval',
        });
        return;
      }

      // Company Owner and HR Manager publish normal jobs directly (unless explicitly saving as draft/approved)
      if (canApprove && parsed.classification !== 'hot' && !['draft', 'approved'].includes(requestedStatus)) {
        requestedStatus = 'published';
      }

      // Hot jobs require payment before publishing
      if (canApprove && parsed.classification === 'hot' && !parsed.status) {
        requestedStatus = 'pending_approval';
      }

      if (requestedStatus === 'published') {
        const company = await CompanyModel.findById(req.user.companyId).lean();
        if (!company || company.verificationStatus !== 'approved') {
          res.status(403).json({
            success: false,
            message: 'Unapproved employers cannot publish jobs until platform verification is approved',
          });
          return;
        }
      }

      let hotJobPackageId: string | undefined;
      let hotJobAmountINR: number | undefined;
      let hotJobPaymentStatus: 'not_required' | 'pending' = 'not_required';

      if (parsed.classification === 'hot') {
        if (!parsed.hotJobPackageId) {
          res.status(400).json({ success: false, message: 'Hot Job promotion package is required' });
          return;
        }
        const pkg = await HotJobPackageModel.findOne({
          _id: parsed.hotJobPackageId,
          isActive: true,
        }).lean();
        if (!pkg) {
          res.status(404).json({ success: false, message: 'Hot Job promotion package not found' });
          return;
        }
        if (requestedStatus === 'published') {
          res.status(400).json({
            success: false,
            message: 'Hot Jobs require payment and HR Manager approval before publishing',
          });
          return;
        }
        hotJobPackageId = pkg._id.toString();
        hotJobAmountINR = pkg.priceINR;
        hotJobPaymentStatus = 'pending';
      }

      const now = new Date();
      const jobObjectId = new mongoose.Types.ObjectId();

      // Mandatory paid job posting entitlement check & atomic quota reservation
      let consumedSubscription = null;
      if (requestedStatus !== 'draft') {
        consumedSubscription = await consumeJobQuotaAtomically(req.user.companyId, jobObjectId);
        if (!consumedSubscription) {
          const summary = await getEmployerQuotaSummary(req.user.companyId);
          if (summary.hasCandidateAccessPlan && !summary.hasJobPostingPlan) {
            res.status(402).json({
              success: false,
              code: 'CANDIDATE_ACCESS_ONLY',
              message:
                'You have an active Candidate Access Plan, but a Job Posting Plan is required to post vacancies. Please purchase a Job Posting Plan to continue.',
            });
            return;
          }
          res.status(402).json({
            success: false,
            code: 'JOB_QUOTA_EXHAUSTED',
            message:
              'No active paid job posting quota available. Please purchase a job posting subscription plan before posting a new job.',
          });
          return;
        }
      }

      const planValidityDays = Number(consumedSubscription?.planSnapshot?.validityDays ?? 30);
      const planTotalPrice = Number(consumedSubscription?.planSnapshot?.totalPriceINR ?? 0);
      const planJobTotal = Math.max(1, Number(consumedSubscription?.credits?.jobTotal ?? 1));
      const originalJobAmountINR = planTotalPrice > 0 ? roundINR(planTotalPrice / planJobTotal) : undefined;
      const jobExpiresAt = new Date(now.getTime() + planValidityDays * 86400000);

      let job;
      try {
        job = await JobModel.create({
          _id: jobObjectId,
          ...parsed,
          hotJobPackageId,
          hotJobAmountINR,
          hotJobPaymentStatus,
          subscriptionId: consumedSubscription?._id,
          postingPaymentId: consumedSubscription?.paymentId,
          originalJobAmountINR,
          jobActivatedAt: requestedStatus === 'published' ? now : undefined,
          jobExpiresAt: requestedStatus === 'published' ? jobExpiresAt : undefined,
          branchId: resolvedBranchId,
          hiringChannel: 'direct',
          companyId: req.user.companyId,
          createdBy: req.user.id,
          status: requestedStatus,
          reviewedBy: ['approved', 'published'].includes(requestedStatus) ? req.user.id : undefined,
          reviewedAt: ['approved', 'published'].includes(requestedStatus) ? now : undefined,
          approvedBy: ['approved', 'published'].includes(requestedStatus) ? req.user.id : undefined,
          publishedBy: requestedStatus === 'published' ? req.user.id : undefined,
          publishedAt: requestedStatus === 'published' ? now : undefined,
          statusHistory: [
            {
              status: requestedStatus,
              actorId: req.user.id,
              remarks:
                requestedStatus === 'draft'
                  ? 'Vacancy saved as draft'
                  : requestedStatus === 'published'
                    ? 'Vacancy created and published'
                    : requestedStatus === 'approved'
                      ? 'Vacancy created and approved'
                      : 'Vacancy submitted for approval',
              timestamp: now,
            },
          ],
        });
      } catch (createErr) {
        if (consumedSubscription) {
          await releaseJobQuotaAtomically(consumedSubscription._id, jobObjectId);
        }
        throw createErr;
      }

      await recordAuditLog({
        actorId: req.user.id,
        action: job.status === 'draft' ? 'JOB_SAVED_DRAFT' : 'JOB_CREATED',
        targetType: 'Job',
        targetId: job.id,
        metadata: { companyId: req.user.companyId, branchId: resolvedBranchId, status: job.status },
      });

      if (job.status === 'pending_approval') {
        await notifyManagersAndOwner(
          req.user.companyId,
          'New Job Pending Approval',
          `A new job "${job.title}" was submitted by HR and is pending approval.`
        );
      }

      res.status(201).json({
        success: true,
        message:
          job.status === 'draft'
            ? 'Job saved as draft'
            : job.status === 'published'
              ? 'Job created and published'
              : job.status === 'approved'
                ? 'Job created and approved'
                : 'Job submitted for HR Manager approval',
        data: job,
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.CREATE_JOBS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!job) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }
      if (job.companyId.toString() !== req.user?.companyId) {
        res.status(403).json({ success: false, message: 'Forbidden: cannot edit another company job' });
        return;
      }
      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
      if (
        authorizedBranches !== null &&
        (!job.branchId || !authorizedBranches.includes(job.branchId.toString()))
      ) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: cannot edit vacancy outside your assigned branch',
        });
        return;
      }

      const parsed = jobCreateSchema.partial().parse(req.body);
      if (parsed.branchId && authorizedBranches !== null && !authorizedBranches.includes(parsed.branchId)) {
        res.status(403).json({ success: false, message: 'Forbidden: cannot move vacancy to unassigned branch' });
        return;
      }
      const canApprove = hasPermission(req.user!.role, PERMISSIONS.APPROVE_JOBS);
      if (parsed.status && ['approved', 'published'].includes(parsed.status) && !canApprove) {
        res.status(403).json({
          success: false,
          message: 'HR employees cannot approve or publish vacancies directly',
        });
        return;
      }
      Object.assign(job, parsed);
      await job.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'JOB_UPDATED',
        targetType: 'Job',
        targetId: job.id,
      });

      res.json({ success: true, message: 'Job updated', data: job });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.patch(
  '/:id/submit',
  authenticate,
  requirePermission(PERMISSIONS.CREATE_JOBS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!job) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }
      if (job.companyId.toString() !== req.user?.companyId) {
        res.status(403).json({ success: false, message: 'Forbidden: cannot submit another company job' });
        return;
      }
      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
      if (
        authorizedBranches !== null &&
        (!job.branchId || !authorizedBranches.includes(job.branchId.toString()))
      ) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: cannot submit vacancy outside your assigned branch',
        });
        return;
      }
      assertValidTransition(JOB_TRANSITIONS, job.status, 'pending_approval', 'job');
      const beforeStatus = job.status;
      job.status = 'pending_approval';
      job.statusHistory.push({
        status: 'pending_approval',
        actorId: req.user!.id as unknown as typeof job.createdBy,
        remarks: typeof req.body?.remarks === 'string' ? req.body.remarks : 'Submitted for approval',
        timestamp: new Date(),
      });
      await job.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'JOB_SUBMITTED_FOR_APPROVAL',
        targetType: 'Job',
        targetId: job.id,
        beforeSummary: { status: beforeStatus },
        afterSummary: { status: 'pending_approval' },
      });

      await notifyManagersAndOwner(
        job.companyId.toString(),
        'New Job Pending Approval',
        `Job "${job.title}" was submitted by HR and is pending approval.`
      );

      res.json({ success: true, message: 'Job submitted for HR Manager approval', data: job });
    } catch (err) {
      next(err);
    }
  }
);

async function resolveHotJobPricing(job: any, packageId?: string) {
  let pkg = null;
  if (packageId) {
    pkg = await HotJobPackageModel.findOne({ _id: packageId, isActive: true }).lean();
  }
  if (!pkg) {
    pkg = await HotJobPackageModel.findOne({ isActive: true }).sort({ priceINR: 1 }).lean();
  }
  const hotJobFullPriceINR = Number(pkg?.priceINR ?? 0);

  let normalJobFullPriceINR = Number(job.originalJobAmountINR ?? 0);
  let defaultValidityDays = Number(pkg?.durationDays ?? 30);

  if (job.subscriptionId) {
    const sub = await Subscription.findById(job.subscriptionId).lean();
    if (sub) {
      if (!normalJobFullPriceINR && sub.planSnapshot?.totalPriceINR) {
        const jobTotal = Math.max(1, Number(sub.credits?.jobTotal ?? 1));
        normalJobFullPriceINR = roundINR(Number(sub.planSnapshot.totalPriceINR) / jobTotal);
      }
      if (sub.planSnapshot?.validityDays) {
        defaultValidityDays = Number(sub.planSnapshot.validityDays);
      }
    }
  }

  return { pkg, hotJobFullPriceINR, normalJobFullPriceINR, defaultValidityDays };
}

jobsRouter.get(
  '/:id/hot-upgrade-quote',
  authenticate,
  authorizeRoles('company_owner', 'recruitment_manager', 'hr_head', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!job) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }
      if (job.companyId.toString() !== req.user?.companyId) {
        res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
        return;
      }
      if (job.status !== 'published' || job.classification !== 'normal') {
        res.status(400).json({
          success: false,
          message: 'Only published Normal Jobs can be upgraded to Hot Jobs',
        });
        return;
      }

      const packageId = typeof req.query.hotJobPackageId === 'string' ? req.query.hotJobPackageId : undefined;
      const { pkg, hotJobFullPriceINR, normalJobFullPriceINR, defaultValidityDays } =
        await resolveHotJobPricing(job, packageId);

      if (!pkg || hotJobFullPriceINR <= 0) {
        res.status(404).json({
          success: false,
          message: 'No active Hot Job package configured by Admin',
        });
        return;
      }

      const { error, quote } = calculateProratedHotJobUpgrade({
        job,
        normalJobFullPriceINR,
        hotJobFullPriceINR,
        defaultValidityDays,
      });

      if (error || !quote) {
        res.status(400).json({ success: false, message: error || 'Unable to calculate upgrade amount' });
        return;
      }

      res.json({
        success: true,
        message: 'Prorated Hot Job upgrade quote calculated',
        data: {
          jobId: job._id,
          jobTitle: job.title,
          hotJobPackageId: pkg._id,
          hotJobPackageName: pkg.name,
          originalPaymentId: job.postingPaymentId,
          ...quote,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.post(
  '/:id/hot-upgrade-order',
  authenticate,
  authorizeRoles('company_owner', 'recruitment_manager', 'hr_head'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!job) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }
      if (job.companyId.toString() !== req.user?.companyId) {
        res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
        return;
      }
      if (job.status !== 'published' || job.classification !== 'normal') {
        res.status(400).json({
          success: false,
          message: 'Only published Normal Jobs can be upgraded to Hot Jobs',
        });
        return;
      }
      if (job.hotJobPaymentStatus === 'paid') {
        res.status(409).json({
          success: false,
          message: 'This job has already been upgraded to a Hot Job',
        });
        return;
      }

      const packageId = typeof req.body?.hotJobPackageId === 'string' ? req.body.hotJobPackageId : undefined;
      const { pkg, hotJobFullPriceINR, normalJobFullPriceINR, defaultValidityDays } =
        await resolveHotJobPricing(job, packageId);

      if (!pkg || hotJobFullPriceINR <= 0) {
        res.status(404).json({
          success: false,
          message: 'No active Hot Job package configured by Admin',
        });
        return;
      }

      const { error, quote } = calculateProratedHotJobUpgrade({
        job,
        normalJobFullPriceINR,
        hotJobFullPriceINR,
        defaultValidityDays,
      });

      if (error || !quote) {
        res.status(400).json({ success: false, message: error || 'Unable to calculate upgrade amount' });
        return;
      }

      if (!isRazorpayConfigured()) {
        res.status(503).json({
          success: false,
          message: 'Razorpay is not configured on the server',
        });
        return;
      }

      const order = await createRazorpayOrder({
        amountINR: quote.upgradeAmountINR,
        receipt: `hot_${job._id.toString().slice(-8)}_${Date.now()}`.slice(0, 40),
        notes: {
          jobId: job._id.toString(),
          purpose: 'hot_job',
          transactionType: 'hot_job_upgrade',
          packageId: pkg._id.toString(),
        },
      });

      const invoiceNumber = `ESS-HOT-${Date.now()}-${crypto.randomInt(100, 999)}`;
      const payment = await Payment.create({
        userId: req.user!.id,
        userRole: req.user!.role,
        companyId: req.user!.companyId,
        purpose: 'hot_job',
        transactionType: 'hot_job_upgrade',
        jobId: job._id,
        originalPaymentId: job.postingPaymentId,
        originalJobAmountINR: quote.normalJobFullPriceINR,
        hotJobFullPriceINR: quote.hotJobFullPriceINR,
        upgradeAmountINR: quote.upgradeAmountINR,
        upgradeCalculation: quote as unknown as Record<string, unknown>,
        billingCycle: 'one_time',
        amountINR: quote.upgradeAmountINR,
        currency: 'INR',
        razorpayOrderId: order.id,
        invoiceNumber,
        status: 'created',
      });

      job.hotJobPackageId = pkg._id;
      job.hotJobPaymentStatus = 'pending';
      job.hotJobAmountINR = quote.hotJobFullPriceINR;
      job.hotJobUpgradeAmountINR = quote.upgradeAmountINR;
      job.hotJobUpgradeCalculation = quote;
      await job.save();

      res.status(201).json({
        success: true,
        message: 'Hot Job upgrade order created',
        data: {
          ...order,
          paymentId: payment._id,
          invoiceNumber: payment.invoiceNumber,
          quote,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.post(
  '/:id/convert-to-hot',
  authenticate,
  requirePermission(PERMISSIONS.APPROVE_JOBS),
  async (_req: AuthenticatedRequest, res) => {
    res.status(402).json({
      success: false,
      message:
        'Free Hot Job conversion is disabled. Use /hot-upgrade-quote and /hot-upgrade-order to complete verified Razorpay payment.',
    });
  }
);

jobsRouter.post(
  '/:id/hot-payment',
  authenticate,
  authorizeRoles('company_owner'),
  async (_req: AuthenticatedRequest, res) => {
    res.status(402).json({
      success: false,
      message:
        'Direct Hot Job payment simulation is disabled. Complete payment through Razorpay Checkout and backend verification.',
    });
  }
);

jobsRouter.patch(
  '/:id/decision',
  authenticate,
  requirePermission(PERMISSIONS.APPROVE_JOBS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = jobDecisionSchema.parse(req.body);
      const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!job) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }

      if (
        ['admin', 'super_admin'].includes(req.user!.role) &&
        job.classification === 'hot' &&
        ['approve', 'publish'].includes(parsed.action)
      ) {
        res.status(403).json({
          success: false,
          message: 'Admins cannot approve or publish Hot Jobs. Only the assigned HR Manager can approve them.',
        });
        return;
      }

      if (!['admin', 'super_admin'].includes(req.user!.role)) {
        if (job.companyId.toString() !== req.user!.companyId) {
          res.status(403).json({ success: false, message: 'Cannot act on jobs of another company' });
          return;
        }
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        if (
          authorizedBranches !== null &&
          (!job.branchId || !authorizedBranches.includes(job.branchId.toString()))
        ) {
          res.status(403).json({
            success: false,
            message: 'Forbidden: cannot act on vacancies outside your assigned branch',
          });
          return;
        }
      }

      if (parsed.action === 'publish' && !['approved', 'paused'].includes(job.status)) {
        res.status(400).json({
          success: false,
          message: 'Only approved vacancies can be published',
        });
        return;
      }

      const targetStatusMap: Record<
        'submit' | 'approve' | 'publish' | 'reject' | 'pause' | 'expire' | 'close',
        JobStatus
      > = {
        submit: 'pending_approval',
        approve: parsed.approveOnly ? 'approved' : 'published',
        publish: 'published',
        reject: 'rejected',
        pause: 'paused',
        expire: 'expired',
        close: 'closed',
      };
      const targetStatus = targetStatusMap[parsed.action];

      if (targetStatus === 'published') {
        const company = await CompanyModel.findById(job.companyId).lean();
        if (!company || company.verificationStatus !== 'approved') {
          res.status(403).json({
            success: false,
            message: 'Unapproved employers cannot publish jobs until platform verification is approved',
          });
          return;
        }
        if (job.classification === 'hot' && job.hotJobPaymentStatus !== 'paid') {
          res.status(400).json({
            success: false,
            message: 'Hot Job payment must be completed before publishing',
          });
          return;
        }
      }

      if (parsed.action === 'reject' && !parsed.reason?.trim()) {
        res.status(400).json({ success: false, message: 'Rejection reason is required' });
        return;
      }

      assertValidTransition(JOB_TRANSITIONS, job.status, targetStatus, 'job');

      const beforeStatus = job.status;
      const now = new Date();
      job.status = targetStatus;
      if (['approved', 'published', 'rejected'].includes(targetStatus)) {
        job.reviewedBy = req.user!.id as unknown as typeof job.reviewedBy;
        job.reviewedAt = now;
      }
      if (targetStatus === 'approved') {
        job.approvedBy = req.user!.id as unknown as typeof job.approvedBy;
      }
      if (targetStatus === 'published') {
        job.approvedBy = job.approvedBy ?? (req.user!.id as unknown as typeof job.approvedBy);
        job.publishedBy = req.user!.id as unknown as typeof job.publishedBy;
        job.publishedAt = now;
        if (job.classification === 'hot') {
          const pkg = job.hotJobPackageId
            ? await HotJobPackageModel.findById(job.hotJobPackageId).lean()
            : null;
          const durationDays = pkg?.durationDays ?? 7;
          job.hotJobStartAt = now;
          job.hotJobExpiresAt = new Date(now.getTime() + durationDays * 86400000);
        }
      }
      if (targetStatus === 'rejected') {
        job.rejectedBy = req.user!.id as unknown as typeof job.rejectedBy;
        if (job.classification === 'hot' && job.hotJobPaymentStatus === 'paid') {
          job.hotJobPaymentStatus = 'refunded';
          await recordAuditLog({
            actorId: req.user!.id,
            action: 'HOT_JOB_REFUND_TRIGGERED',
            targetType: 'Job',
            targetId: job.id,
            metadata: { amountINR: job.hotJobAmountINR },
          });
        }
      }
      if (parsed.reason) {
        job.approvalRemarks = parsed.reason;
        if (targetStatus === 'rejected') {
          job.rejectionReason = parsed.reason;
        }
      }
      job.statusHistory.push({
        status: targetStatus,
        actorId: req.user!.id as unknown as typeof job.createdBy,
        remarks: parsed.reason,
        timestamp: now,
      });
      await job.save();

      await JobApprovalModel.create({
        jobId: job._id,
        companyId: job.companyId,
        actorId: req.user!.id,
        action: parsed.action,
        fromStatus: beforeStatus,
        toStatus: targetStatus,
        reason: parsed.reason,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: `JOB_${targetStatus.toUpperCase()}`,
        targetType: 'Job',
        targetId: job.id,
        reason: parsed.reason,
        beforeSummary: { status: beforeStatus },
        afterSummary: { status: targetStatus },
      });

      if (['published', 'rejected'].includes(targetStatus) && job.createdBy) {
        const reasonSuffix =
          targetStatus === 'rejected' && parsed.reason ? ` Reason: ${parsed.reason}` : '';
        await dispatchNotification({
          userId: job.createdBy.toString(),
          eventKey: `JOB_${targetStatus.toUpperCase()}`,
          title: `Job ${targetStatus === 'published' ? 'Approved & Published' : 'Rejected'}`,
          message: `Your job "${job.title}" is now ${targetStatus}.${reasonSuffix}`,
          type: 'system',
        });
      }

      res.json({
        success: true,
        message: `Job ${targetStatus.replace('_', ' ')}`,
        data: job,
      });
    } catch (err) {
      next(err);
    }
  }
);
