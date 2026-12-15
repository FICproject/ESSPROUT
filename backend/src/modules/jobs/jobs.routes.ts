import { Router } from 'express';
import { jobCreateSchema, jobDecisionSchema } from '@essprout/schemas';
import { JOB_TRANSITIONS } from '@essprout/constants';
import { PERMISSIONS } from '@essprout/permissions';
import type { JobStatus } from '@essprout/types';
import { JobModel } from '../../database/models/Job.js';
import { CompanyModel } from '../../database/models/Company.js';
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

export const jobsRouter = Router();

jobsRouter.get('/', async (req, res, next) => {
  try {
    const {
      q,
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
    if (classification) filter.classification = String(classification);
    if (hiringChannel) filter.hiringChannel = String(hiringChannel);

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));

    const [items, total] = await Promise.all([
      JobModel.find(filter)
        .populate('companyId', 'name logoUrl location')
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
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const jobs = await JobModel.find({ companyId: req.user.companyId, isDeleted: false })
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Company jobs fetched', data: jobs });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.get('/:id', async (req, res, next) => {
  try {
    const job = await JobModel.findOne({ _id: req.params.id, isDeleted: false })
      .populate('companyId', 'name logoUrl location industry website')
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

      const job = await JobModel.create({
        ...parsed,
        hiringChannel: 'direct',
        companyId: req.user.companyId,
        createdBy: req.user.id,
        status: parsed.status ?? 'pending_approval',
      });

      await recordAuditLog({
        actorId: req.user.id,
        action: job.status === 'draft' ? 'JOB_SAVED_DRAFT' : 'JOB_CREATED_PENDING_APPROVAL',
        targetType: 'Job',
        targetId: job.id,
        metadata: { companyId: req.user.companyId },
      });

      res.status(201).json({
        success: true,
        message:
          job.status === 'draft'
            ? 'Job saved as draft'
            : 'Job submitted for Company Owner approval',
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
      const parsed = jobCreateSchema.partial().parse(req.body);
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

      // Company Owners can only approve/reject jobs belonging to their own company
      if (
        req.user!.role === 'company_owner' &&
        job.companyId.toString() !== req.user!.companyId
      ) {
        res.status(403).json({ success: false, message: 'Cannot act on jobs of another company' });
        return;
      }

      const targetStatusMap: Record<
        'submit' | 'approve' | 'reject' | 'pause' | 'expire' | 'close',
        JobStatus
      > = {
        submit: 'pending_approval',
        approve: 'published',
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
      }

      if (parsed.action === 'reject' && !parsed.reason?.trim()) {
        res.status(400).json({ success: false, message: 'Rejection reason is required' });
        return;
      }

      assertValidTransition(JOB_TRANSITIONS, job.status, targetStatus, 'job');

      const beforeStatus = job.status;
      job.status = targetStatus;
      if (targetStatus === 'published') {
        job.approvedBy = job.approvedBy ?? (req.user!.id as unknown as typeof job.approvedBy);
      }
      if (parsed.reason) {
        job.rejectionReason = parsed.reason;
      }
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
        await dispatchNotification({
          userId: job.createdBy.toString(),
          eventKey: `JOB_${targetStatus.toUpperCase()}`,
          title: `Job ${targetStatus === 'published' ? 'Published' : 'Rejected'}`,
          message: `Your job "${job.title}" is now ${targetStatus}.`,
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
