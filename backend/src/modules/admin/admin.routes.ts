import { Router } from 'express';
import { z } from 'zod';
import { INTERNAL_ROLES, PERMISSIONS } from '@essprout/permissions';
import type { UserRole } from '@essprout/types';
import { UserModel } from '../../database/models/User.js';
import { RoleModel, UserRoleModel } from '../../database/models/Identity.js';
import { CompanyModel } from '../../database/models/Company.js';
import { CandidateProfile } from '../../database/models/CandidateProfile.js';
import { DuplicateFlagModel } from '../../database/models/DuplicateFlag.js';
import { JobModel } from '../../database/models/Job.js';
import { ApplicationModel } from '../../database/models/Application.js';
import { Payment } from '../../database/models/Payment.js';
import { Subscription, SubscriptionPlan } from '../../database/models/Subscription.js';
import { CandidateSubmission } from '../../database/models/ManagedRecruitment.js';
import { Employee } from '../../database/models/Hrms.js';
import { AuditLog } from '../../database/models/AuditLog.js';
import {
  authenticate,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { createSignedObjectUrl } from '../../services/storage.service.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requirePermission(PERMISSIONS.MANAGE_PLATFORM));

adminRouter.get('/overview', async (req, res, next) => {
  try {
    const { startDate, endDate, location, branchId, clientId } = req.query;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const dateRange: Record<string, Date> = {};
    if (startDate) dateRange.$gte = new Date(String(startDate));
    if (endDate) dateRange.$lte = new Date(String(endDate));
    const hasDateFilter = Object.keys(dateRange).length > 0;

    const companyFilter: Record<string, unknown> = { isDeleted: false };
    const jobFilter: Record<string, unknown> = { isDeleted: false };
    const appFilter: Record<string, unknown> = {};
    const subFilter: Record<string, unknown> = { status: 'active' };
    const submissionFilter: Record<string, unknown> = {};

    if (hasDateFilter) {
      companyFilter.createdAt = dateRange;
      jobFilter.createdAt = dateRange;
      appFilter.createdAt = dateRange;
      submissionFilter.createdAt = dateRange;
    }
    if (location) {
      const rx = { $regex: String(location), $options: 'i' };
      companyFilter.location = rx;
      jobFilter.location = rx;
    }
    if (clientId) {
      submissionFilter.clientId = String(clientId);
    }

    const branchEmployeesCount = branchId
      ? await Employee.countDocuments({ branchId: String(branchId) })
      : null;

    const [
      totalCompanies,
      pendingCompanies,
      totalCandidates,
      totalHRs,
      totalJobs,
      hotJobs,
      totalApplications,
      managedSubmissions,
      activeSubscriptions,
      monthlyPayments,
      yearlyPayments,
    ] = await Promise.all([
      CompanyModel.countDocuments(companyFilter),
      CompanyModel.countDocuments({ ...companyFilter, verificationStatus: 'pending' }),
      UserModel.countDocuments({
        role: 'candidate',
        isDeleted: false,
        ...(hasDateFilter ? { createdAt: dateRange } : {}),
      }),
      UserModel.countDocuments({ role: 'employer_hr', isDeleted: false }),
      JobModel.countDocuments(jobFilter),
      JobModel.countDocuments({ ...jobFilter, classification: 'hot', status: 'published' }),
      ApplicationModel.countDocuments(appFilter),
      CandidateSubmission.countDocuments(submissionFilter),
      Subscription.countDocuments(subFilter),
      Payment.aggregate([
        { $match: { status: 'paid', createdAt: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: '$amountINR' } } },
      ]),
      Payment.aggregate([
        { $match: { status: 'paid', createdAt: { $gte: startOfYear } } },
        { $group: { _id: null, total: { $sum: '$amountINR' } } },
      ]),
    ]);

    res.json({
      success: true,
      message: 'Super Admin overview fetched',
      data: {
        totalCompanies,
        pendingCompanies,
        totalCandidates,
        totalHRs,
        totalJobs,
        hotJobs,
        totalApplications,
        managedSubmissions,
        activeSubscriptions,
        branchEmployeesCount,
        monthlyRevenueINR: monthlyPayments[0]?.total ?? 0,
        yearlyRevenueINR: yearlyPayments[0]?.total ?? 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { isDeleted: false };
    if (req.query.role) filter.role = String(req.query.role);
    if (req.query.isActive === 'true') filter.isActive = true;
    if (req.query.isActive === 'false') filter.isActive = false;
    if (req.query.q) {
      const rx = { $regex: String(req.query.q), $options: 'i' };
      filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }];
    }

    const users = await UserModel.find(filter)
      .select('-passwordHash -refreshTokenHash -otpCode')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const userIds = users.map((u) => u._id);
    const roleAssignments = await UserRoleModel.find({
      userId: { $in: userIds },
      isActive: true,
    }).lean();

    const roleMap = new Map<string, string[]>();
    for (const ra of roleAssignments) {
      const key = ra.userId.toString();
      const arr = roleMap.get(key) ?? [];
      arr.push(ra.roleCode);
      roleMap.set(key, arr);
    }

    const enriched = users.map((u) => ({
      ...u,
      assignedRoles: Array.from(new Set([u.role, ...(roleMap.get(u._id.toString()) ?? [])])),
    }));

    res.json({ success: true, message: 'Users fetched', data: enriched });
  } catch (err) {
    next(err);
  }
});

const assignRoleSchema = z.object({
  roleCode: z.string().min(2),
  reason: z.string().optional(),
});

adminRouter.post(
  '/users/:id/roles',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = assignRoleSchema.parse(req.body);
      const user = await UserModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const targetRole = parsed.roleCode as UserRole;
      const roleDoc = await RoleModel.findOne({ code: targetRole });
      if (!roleDoc) {
        res.status(404).json({ success: false, message: 'Role not found' });
        return;
      }

      const existingRoles = await UserRoleModel.find({ userId: user._id, isActive: true });
      const isInternalUser = INTERNAL_ROLES.includes(user.role) || user.role === 'super_admin';
      const isInternalTargetRole = INTERNAL_ROLES.includes(targetRole) || targetRole === 'super_admin';

      // Multi-role assignment is strictly allowed for internal employees only
      if (existingRoles.length >= 1 && (!isInternalUser || !isInternalTargetRole)) {
        res.status(400).json({
          success: false,
          message: 'Multiple roles are only permitted for internal employees',
        });
        return;
      }

      await UserRoleModel.findOneAndUpdate(
        { userId: user._id, roleCode: targetRole },
        {
          userId: user._id,
          roleId: roleDoc._id,
          roleCode: targetRole,
          assignedBy: req.user!.id,
          isActive: true,
        },
        { upsert: true, new: true }
      );

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'USER_ROLE_ASSIGNED',
        targetType: 'User',
        targetId: user.id,
        requestId: req.requestId,
        reason: parsed.reason,
        afterSummary: { roleCode: targetRole },
      });

      res.status(201).json({ success: true, message: `Role ${targetRole} assigned` });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.delete(
  '/users/:id/roles/:roleCode',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const user = await UserModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }
      if (user.role === req.params.roleCode) {
        res.status(400).json({ success: false, message: 'Cannot revoke primary role' });
        return;
      }

      await UserRoleModel.findOneAndUpdate(
        { userId: user._id, roleCode: req.params.roleCode },
        { isActive: false }
      );

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'USER_ROLE_REVOKED',
        targetType: 'User',
        targetId: user.id,
        requestId: req.requestId,
        beforeSummary: { roleCode: req.params.roleCode },
      });

      res.json({ success: true, message: `Role ${req.params.roleCode} revoked` });
    } catch (err) {
      next(err);
    }
  }
);

const toggleUserSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().optional(),
});

adminRouter.patch(
  '/users/:id/status',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = toggleUserSchema.parse(req.body);
      const existing = await UserModel.findById(req.params.id).lean();
      if (!existing) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const user = await UserModel.findByIdAndUpdate(
        req.params.id,
        { isActive: parsed.isActive },
        { new: true }
      ).select('-passwordHash -refreshTokenHash -otpCode');

      await recordAuditLog({
        actorId: req.user!.id,
        action: parsed.isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
        targetType: 'User',
        targetId: existing._id.toString(),
        requestId: req.requestId,
        reason: parsed.reason,
        beforeSummary: { isActive: existing.isActive },
        afterSummary: { isActive: parsed.isActive },
      });

      res.json({ success: true, message: 'User status updated', data: user });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/companies', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { isDeleted: false };
    if (req.query.status) filter.verificationStatus = String(req.query.status);
    const companies = await CompanyModel.find(filter)
      .populate('ownerId', 'fullName email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'All companies fetched', data: companies });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/companies/:id/verification', async (req, res, next) => {
  try {
    const company = await CompanyModel.findOne({ _id: req.params.id, isDeleted: false })
      .populate('ownerId', 'fullName email phone')
      .populate('verificationHistory.reviewedBy', 'fullName email')
      .lean();
    if (!company) {
      res.status(404).json({ success: false, message: 'Company not found' });
      return;
    }

    const signedDocuments = (company.documentKeys ?? []).map((key) =>
      createSignedObjectUrl(key, 'GET', 300)
    );

    res.json({
      success: true,
      message: 'Company verification details fetched',
      data: { company, signedDocuments },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/candidates', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { role: 'candidate', isDeleted: false };
    if (req.query.q) {
      const rx = { $regex: String(req.query.q), $options: 'i' };
      filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }];
    }
    const users = await UserModel.find(filter)
      .select('-passwordHash -refreshTokenHash -otpCode')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const profiles = await CandidateProfile.find({
      userId: { $in: users.map((u) => u._id) },
    }).lean();
    const profMap = new Map(profiles.map((p) => [p.userId.toString(), p]));

    const data = users.map((u) => ({
      ...u,
      profile: profMap.get(u._id.toString()) ?? null,
    }));

    res.json({ success: true, message: 'Candidates fetched', data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/candidates/duplicates', async (_req, res, next) => {
  try {
    // Detect potential duplicates by phone or normalized name without ever auto-merging
    const candidates = await UserModel.find({ role: 'candidate', isDeleted: false })
      .select('fullName email phone')
      .lean();

    const byPhone = new Map<string, typeof candidates>();
    for (const c of candidates) {
      if (!c.phone) continue;
      const list = byPhone.get(c.phone) ?? [];
      list.push(c);
      byPhone.set(c.phone, list);
    }

    for (const [phone, group] of byPhone.entries()) {
      if (group.length > 1) {
        const primary = group[0];
        for (let i = 1; i < group.length; i += 1) {
          await DuplicateFlagModel.updateOne(
            { primaryCandidateId: primary._id, matchedCandidateId: group[i]._id },
            {
              $setOnInsert: {
                primaryCandidateId: primary._id,
                matchedCandidateId: group[i]._id,
                matchReason: `Shared Indian mobile ${phone}`,
                confidence: 'high',
                status: 'pending_review',
              },
            },
            { upsert: true }
          );
        }
      }
    }

    const flags = await DuplicateFlagModel.find()
      .populate('primaryCandidateId', 'fullName email phone')
      .populate('matchedCandidateId', 'fullName email phone')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, message: 'Duplicate review queue fetched', data: flags });
  } catch (err) {
    next(err);
  }
});

const resolveDuplicateSchema = z.object({
  status: z.enum(['confirmed_separate', 'escalated', 'dismissed']),
  reviewerNotes: z.string().min(3),
});

adminRouter.patch(
  '/candidates/duplicates/:flagId',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = resolveDuplicateSchema.parse(req.body);
      const flag = await DuplicateFlagModel.findByIdAndUpdate(
        req.params.flagId,
        {
          status: parsed.status,
          reviewerNotes: parsed.reviewerNotes,
          reviewedBy: req.user!.id,
          reviewedAt: new Date(),
        },
        { new: true }
      );
      if (!flag) {
        res.status(404).json({ success: false, message: 'Duplicate flag not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: `DUPLICATE_FLAG_${parsed.status.toUpperCase()}`,
        targetType: 'DuplicateFlag',
        targetId: flag.id,
        requestId: req.requestId,
        reason: parsed.reviewerNotes,
      });

      res.json({ success: true, message: 'Duplicate flag updated', data: flag });
    } catch (err) {
      next(err);
    }
  }
);

const supportFlagSchema = z.object({
  isFlagged: z.boolean(),
  reason: z.string().min(3),
});

adminRouter.patch(
  '/candidates/:id/flag',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = supportFlagSchema.parse(req.body);
      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.params.id },
        {
          supportFlag: {
            isFlagged: parsed.isFlagged,
            reason: parsed.reason,
            flaggedBy: req.user!.id,
            flaggedAt: new Date(),
          },
        },
        { new: true, upsert: true }
      );

      await recordAuditLog({
        actorId: req.user!.id,
        action: parsed.isFlagged ? 'CANDIDATE_FLAGGED' : 'CANDIDATE_UNFLAGGED',
        targetType: 'CandidateProfile',
        targetId: String(req.params.id),
        requestId: req.requestId,
        reason: parsed.reason,
      });

      res.json({ success: true, message: 'Candidate support flag updated', data: profile });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/candidates/:id/audit', async (req, res, next) => {
  try {
    const logs = await AuditLog.find({
      $or: [{ actorId: req.params.id }, { targetId: req.params.id }],
    })
      .populate('actorId', 'fullName email role')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, message: 'Candidate audit history fetched', data: logs });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/jobs', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { isDeleted: false };
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.classification) filter.classification = String(req.query.classification);
    if (req.query.location) filter.location = { $regex: String(req.query.location), $options: 'i' };
    if (req.query.q) filter.title = { $regex: String(req.query.q), $options: 'i' };

    const jobs = await JobModel.find(filter)
      .populate('companyId', 'name verificationStatus')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, message: 'All jobs fetched', data: jobs });
  } catch (err) {
    next(err);
  }
});

const planSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  audience: z.enum(['candidate', 'employer']),
  priceMonthlyINR: z.number().min(0),
  priceYearlyINR: z.number().min(0),
  features: z.array(z.string()).default([]),
});

adminRouter.post('/plans', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = planSchema.parse(req.body);
    const plan = await SubscriptionPlan.create(parsed);
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'PLAN_CREATED',
      targetType: 'SubscriptionPlan',
      targetId: plan.id,
      requestId: req.requestId,
    });
    res.status(201).json({ success: true, message: 'Subscription plan created', data: plan });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (req, res, next) => {
  try {
    const { q, action, targetType, page = '1', limit = '25' } = req.query;
    const filter: Record<string, unknown> = {};
    if (action) filter.action = { $regex: String(action), $options: 'i' };
    if (targetType) filter.targetType = String(targetType);
    if (q) {
      const rx = { $regex: String(q), $options: 'i' };
      filter.$or = [{ action: rx }, { targetType: rx }, { targetId: rx }, { reason: rx }];
    }

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'fullName email role')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      message: 'Audit logs fetched',
      data: logs,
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

adminRouter.get('/plans', async (_req, res, next) => {
  try {
    const data = await SubscriptionPlan.find().sort({ priceInr: 1 }).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/people', async (_req, res, next) => {
  try {
    const data = await UserModel.find().select('-passwordHash').sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/hot-jobs', async (_req, res, next) => {
  try {
    const data = await JobModel.find({ isHotJob: true }).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments', async (_req, res, next) => {
  try {
    const data = await Payment.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/subscriptions', async (_req, res, next) => {
  try {
    const data = await Subscription.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit', async (_req, res, next) => {
  try {
    const data = await AuditLog.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reports', async (_req, res) => {
  res.json({ success: true, data: [] });
});

adminRouter.get('/support', async (_req, res) => {
  res.json({ success: true, data: [] });
});

adminRouter.get('/notifications', async (_req, res) => {
  res.json({ success: true, data: [] });
});

adminRouter.get('/cms', async (_req, res) => {
  res.json({ success: true, data: [] });
});

adminRouter.get('/settings', async (_req, res) => {
  res.json({ success: true, data: [] });
});

adminRouter.get('/companies', async (_req, res, next) => {
  try {
    const companies = await CompanyModel.find().sort({ createdAt: -1 }).limit(50).lean();
    const data = companies.map((c: any) => ({
      _id: c._id,
      company: c.name,
      owner: c.ownerUserId ? String(c.ownerUserId) : '—',
      status: c.verificationStatus || 'pending',
      subscription: c.subscriptionStatus || 'trial',
      created: c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—',
    }));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/jobs', async (_req, res, next) => {
  try {
    const data = await JobModel.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});
