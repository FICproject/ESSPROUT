import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  companyCreateSchema,
  companyVerificationSchema,
  createHrAccountSchema,
  recruitmentRequestSchema,
  supportTicketSchema,
} from '@essprout/schemas';
import {
  COMPANY_VERIFICATION_TRANSITIONS,
  RECRUITMENT_REQUEST_TRANSITIONS,
} from '@essprout/constants';
import { PERMISSIONS } from '@essprout/permissions';
import { normalizeIndianPhone } from '@essprout/utils';
import { z } from 'zod';
import { CompanyModel } from '../../database/models/Company.js';
import { EmployerDocumentModel, EmployerUserModel } from '../../database/models/EmployerExtras.js';
import { CandidateSubmission } from '../../database/models/ManagedRecruitment.js';
import { RecruitmentRequestModel } from '../../database/models/RecruitmentRequest.js';
import { SupportTicketModel, NotificationModel } from '../../database/models/CandidateExtras.js';
import { UserModel } from '../../database/models/User.js';
import { SessionModel } from '../../database/models/Identity.js';
import { JobModel } from '../../database/models/Job.js';
import { ApplicationModel } from '../../database/models/Application.js';
import { Interview } from '../../database/models/Interview.js';
import { EmployerInvoiceModel } from '../../database/models/Finance.js';
import {
  authenticate,
  authorizeRoles,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { assertValidTransition } from '../../services/transition.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { dispatchNotification } from '../../services/notification.service.js';

export const companiesRouter = Router();

companiesRouter.get('/', async (_req, res, next) => {
  try {
    const companies = await CompanyModel.find({
      verificationStatus: 'approved',
      isDeleted: false,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, message: 'Companies fetched', data: companies });
  } catch (err) {
    next(err);
  }
});

companiesRouter.get(
  '/me',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const company = req.user?.companyId
        ? await CompanyModel.findOne({ _id: req.user.companyId, isDeleted: false }).lean()
        : await CompanyModel.findOne({ ownerId: req.user!.id, isDeleted: false }).lean();

      if (!company) {
        res.status(404).json({ success: false, message: 'Company profile not found' });
        return;
      }
      res.json({ success: true, message: 'Company fetched', data: company });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.get(
  '/overview',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const company = req.user?.companyId
        ? await CompanyModel.findOne({ _id: req.user.companyId, isDeleted: false }).lean()
        : await CompanyModel.findOne({ ownerId: req.user!.id, isDeleted: false }).lean();

      if (!company) {
        res.status(404).json({ success: false, message: 'Company profile not found' });
        return;
      }

      const cid = company._id;
      const [
        totalJobs,
        activeVacancies,
        pendingJobApprovals,
        totalApplicants,
        shortlistedApplicants,
        rejectedApplicants,
        selectedAndJoined,
        upcomingInterviews,
        managedRequestsCount,
        invoices,
        unreadNotifications,
      ] = await Promise.all([
        JobModel.countDocuments({ companyId: cid, isDeleted: false }),
        JobModel.countDocuments({ companyId: cid, status: 'published', isDeleted: false }),
        JobModel.countDocuments({ companyId: cid, status: 'pending_approval', isDeleted: false }),
        ApplicationModel.countDocuments({ companyId: cid }),
        ApplicationModel.countDocuments({ companyId: cid, status: 'shortlisted' }),
        ApplicationModel.countDocuments({ companyId: cid, status: 'rejected' }),
        ApplicationModel.countDocuments({
          companyId: cid,
          status: { $in: ['selected', 'offer_released', 'offer_accepted', 'joined'] },
        }),
        Interview.countDocuments({ companyId: cid, status: { $in: ['scheduled', 'rescheduled'] } }),
        RecruitmentRequestModel.countDocuments({ companyId: cid }),
        EmployerInvoiceModel.find({ companyId: cid }).lean(),
        NotificationModel.countDocuments({ userId: req.user!.id, isRead: false }),
      ]);

      const pendingInvoicesINR = invoices.reduce(
        (acc, inv) => acc + Math.max(0, inv.totalINR - inv.paidINR),
        0
      );

      res.json({
        success: true,
        message: 'Company overview fetched',
        data: {
          company,
          totalJobs,
          activeVacancies,
          pendingJobApprovals,
          totalApplicants,
          shortlistedApplicants,
          rejectedApplicants,
          selectedAndJoined,
          upcomingInterviews,
          managedRequestsCount,
          invoicesCount: invoices.length,
          pendingInvoicesINR,
          unreadNotifications,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/me/submit-verification',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const company = await CompanyModel.findOne({ ownerId: req.user!.id, isDeleted: false });
      if (!company) {
        res.status(404).json({ success: false, message: 'Company profile not found' });
        return;
      }
      const prevStatus = company.verificationStatus;
      if (['docs_requested', 'rejected'].includes(prevStatus)) {
        company.verificationStatus = 'pending';
        company.verificationHistory.push({
          status: 'pending',
          reviewedBy: req.user!.id as unknown as typeof company.ownerId,
          reviewedAt: new Date(),
          reason: 'Employer submitted updated details/documents for verification',
        });
        await company.save();
      }
      res.json({ success: true, message: 'Company submitted for Admin verification', data: company });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const existing = await CompanyModel.findOne({ ownerId: req.user!.id, isDeleted: false });
      if (existing) {
        res.status(409).json({ success: false, message: 'Company already registered for this owner' });
        return;
      }

      const parsed = companyCreateSchema.parse(req.body);
      const company = await CompanyModel.create({
        ...parsed,
        phone: normalizeIndianPhone(parsed.phone),
        ownerId: req.user!.id,
        verificationStatus: 'pending',
      });

      await UserModel.findByIdAndUpdate(req.user!.id, { companyId: company._id });
      await EmployerUserModel.create({
        companyId: company._id,
        userId: req.user!.id,
        role: 'company_owner',
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'COMPANY_REGISTERED',
        targetType: 'Company',
        targetId: company.id,
      });

      res.status(201).json({ success: true, message: 'Company registered', data: company });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.put(
  '/me',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = companyCreateSchema.partial().parse(req.body);
      const update: Record<string, unknown> = { ...parsed };
      if (parsed.phone) update.phone = normalizeIndianPhone(parsed.phone);

      const company = await CompanyModel.findOneAndUpdate(
        { ownerId: req.user!.id, isDeleted: false },
        update,
        { new: true }
      );
      if (!company) {
        res.status(404).json({ success: false, message: 'Company not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'COMPANY_UPDATED',
        targetType: 'Company',
        targetId: company.id,
      });

      res.json({ success: true, message: 'Company updated', data: company });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.get(
  '/hr-accounts',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_HR_ACCOUNTS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const hrUsers = await UserModel.find({
        companyId: req.user.companyId,
        role: 'employer_hr',
        isDeleted: false,
      })
        .select('-passwordHash -refreshTokenHash -otpCode')
        .sort({ createdAt: -1 })
        .lean();

      res.json({ success: true, message: 'HR accounts fetched', data: hrUsers });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/hr-accounts',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_HR_ACCOUNTS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Register your company before adding HR users' });
        return;
      }
      const parsed = createHrAccountSchema.parse(req.body);
      const existing = await UserModel.findOne({ email: parsed.email.toLowerCase() });
      if (existing) {
        res.status(409).json({ success: false, message: 'Email already registered' });
        return;
      }

      const passwordHash = await bcrypt.hash(parsed.password, 12);
      const hrUser = await UserModel.create({
        fullName: parsed.fullName,
        email: parsed.email.toLowerCase(),
        phone: normalizeIndianPhone(parsed.phone),
        passwordHash,
        role: 'employer_hr',
        companyId: req.user.companyId,
        isVerified: true,
        isActive: true,
      });

      await EmployerUserModel.create({
        companyId: req.user.companyId,
        userId: hrUser._id,
        role: 'employer_hr',
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'HR_ACCOUNT_CREATED',
        targetType: 'User',
        targetId: hrUser.id,
        metadata: { companyId: req.user.companyId },
      });

      res.status(201).json({
        success: true,
        message: 'HR account created',
        data: {
          id: hrUser.id,
          fullName: hrUser.fullName,
          email: hrUser.email,
          phone: hrUser.phone,
          role: hrUser.role,
          companyId: hrUser.companyId?.toString(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/hr-accounts/:userId/status',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_HR_ACCOUNTS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const parsed = z.object({ isActive: z.boolean() }).parse(req.body);
      const hrUser = await UserModel.findOneAndUpdate(
        {
          _id: req.params.userId,
          companyId: req.user.companyId,
          role: 'employer_hr',
          isDeleted: false,
        },
        {
          isActive: parsed.isActive,
          ...(parsed.isActive ? {} : { $unset: { refreshTokenHash: 1 } }),
        },
        { new: true }
      ).select('-passwordHash -refreshTokenHash -otpCode');

      if (!hrUser) {
        res.status(404).json({ success: false, message: 'Company HR user not found' });
        return;
      }

      if (!parsed.isActive) {
        await SessionModel.updateMany(
          { userId: hrUser._id, isRevoked: false },
          { isRevoked: true, revokedAt: new Date() }
        );
      }

      await EmployerUserModel.findOneAndUpdate(
        { companyId: req.user.companyId, userId: hrUser._id },
        { isActive: parsed.isActive }
      );

      await recordAuditLog({
        actorId: req.user.id,
        action: parsed.isActive ? 'EMPLOYER_HR_ACTIVATED' : 'EMPLOYER_HR_DEACTIVATED',
        targetType: 'User',
        targetId: hrUser.id,
        metadata: { companyId: req.user.companyId },
      });

      res.json({ success: true, message: 'Company user status updated', data: hrUser });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/:id/verify',
  authenticate,
  requirePermission(PERMISSIONS.APPROVE_COMPANIES),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = companyVerificationSchema.parse(req.body);
      const company = await CompanyModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!company) {
        res.status(404).json({ success: false, message: 'Company not found' });
        return;
      }

      assertValidTransition(
        COMPANY_VERIFICATION_TRANSITIONS,
        company.verificationStatus,
        parsed.status,
        'company verification'
      );

      const beforeStatus = company.verificationStatus;
      company.verificationStatus = parsed.status;
      company.verificationReason = parsed.reason;
      company.verificationHistory.push({
        status: parsed.status,
        reviewedBy: req.user!.id as unknown as typeof company.ownerId,
        reviewedAt: new Date(),
        reason: parsed.reason,
      });
      await company.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `COMPANY_${parsed.status.toUpperCase()}`,
        targetType: 'Company',
        targetId: company.id,
        reason: parsed.reason,
        beforeSummary: { verificationStatus: beforeStatus },
        afterSummary: { verificationStatus: parsed.status },
      });

      await dispatchNotification({
        userId: company.ownerId.toString(),
        eventKey: 'EMPLOYER_VERIFIED',
        title: 'Company Verification Updated',
        message: `${company.name} verification status is now ${parsed.status}.`,
        type: 'system',
      });

      res.json({ success: true, message: `Company status updated to ${parsed.status}`, data: company });
    } catch (err) {
      next(err);
    }
  }
);

const docUploadSchema = z.object({
  docType: z.enum(['gst', 'pan', 'incorporation', 'other']).default('other'),
  fileName: z.string().min(1),
  s3Key: z.string().min(1),
});

companiesRouter.get(
  '/documents',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const docs = await EmployerDocumentModel.find({ companyId: req.user.companyId })
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Company documents fetched', data: docs });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/documents',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const parsed = docUploadSchema.parse(req.body);
      const doc = await EmployerDocumentModel.create({
        companyId: req.user.companyId,
        uploadedBy: req.user.id,
        ...parsed,
      });
      await CompanyModel.findByIdAndUpdate(req.user.companyId, {
        $addToSet: { documentKeys: parsed.s3Key },
      });
      res.status(201).json({ success: true, message: 'Verification document attached', data: doc });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.get(
  '/recruitment-requests',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', 'super_admin', 'hr_head', 'recruitment_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const isInternal = ['super_admin', 'hr_head', 'recruitment_manager'].includes(req.user!.role);
      const filter = isInternal ? {} : { companyId: req.user!.companyId };
      const items = await RecruitmentRequestModel.find(filter)
        .populate('companyId', 'name location')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Managed recruitment requests fetched', data: items });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.get(
  '/managed-submissions',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const submissions = await CandidateSubmission.find({
        companyId: req.user.companyId,
        stage: { $in: ['submitted', 'interview', 'selected', 'offer', 'joined'] },
      })
        .populate('requirementId', 'title location')
        .populate('candidateId', 'fullName')
        .sort({ submittedAt: -1 })
        .lean();
      res.json({ success: true, message: 'Authorized managed submissions fetched', data: submissions });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/recruitment-requests',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const parsed = recruitmentRequestSchema.parse(req.body);
      const reqDoc = await RecruitmentRequestModel.create({
        ...parsed,
        targetDate: parsed.targetDate ? new Date(parsed.targetDate) : undefined,
        companyId: req.user.companyId,
        requestedBy: req.user.id,
        status: 'submitted',
        statusHistory: [
          {
            status: 'submitted',
            changedBy: req.user.id,
            changedAt: new Date(),
            note: 'Employer submitted managed recruitment request',
          },
        ],
      });
      await recordAuditLog({
        actorId: req.user.id,
        action: 'RECRUITMENT_REQUEST_SUBMITTED',
        targetType: 'RecruitmentRequest',
        targetId: reqDoc.id,
      });
      res.status(201).json({ success: true, message: 'Managed recruitment request submitted', data: reqDoc });
    } catch (err) {
      next(err);
    }
  }
);

const reqStatusSchema = z.object({
  status: z.enum([
    'submitted',
    'review',
    'commercial_confirmation',
    'active',
    'on_hold',
    'fulfilled',
    'cancelled',
  ]),
  note: z.string().optional(),
});

companiesRouter.patch(
  '/recruitment-requests/:id/status',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', 'super_admin', 'hr_head', 'recruitment_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = reqStatusSchema.parse(req.body);
      const item = await RecruitmentRequestModel.findById(req.params.id);
      if (!item) {
        res.status(404).json({ success: false, message: 'Recruitment request not found' });
        return;
      }
      const isEmployer = ['company_owner', 'employer_hr'].includes(req.user!.role);
      if (isEmployer && item.companyId.toString() !== req.user!.companyId) {
        res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
        return;
      }
      if (isEmployer && parsed.status !== 'cancelled') {
        res.status(403).json({ success: false, message: 'Employers can only cancel their own requests' });
        return;
      }

      assertValidTransition(
        RECRUITMENT_REQUEST_TRANSITIONS,
        item.status,
        parsed.status,
        'recruitment request'
      );

      item.status = parsed.status;
      item.statusHistory.push({
        status: parsed.status,
        changedBy: req.user!.id as unknown as typeof item.requestedBy,
        changedAt: new Date(),
        note: parsed.note,
      });
      await item.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `RECRUITMENT_REQUEST_${parsed.status.toUpperCase()}`,
        targetType: 'RecruitmentRequest',
        targetId: item.id,
        reason: parsed.note,
      });

      res.json({ success: true, message: 'Recruitment request status updated', data: item });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.get(
  '/support-tickets',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const tickets = await SupportTicketModel.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Support tickets fetched', data: tickets });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/support-tickets',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = supportTicketSchema.parse(req.body);
      const ticket = await SupportTicketModel.create({
        userId: req.user!.id,
        ...parsed,
      });
      res.status(201).json({ success: true, message: 'Support ticket created', data: ticket });
    } catch (err) {
      next(err);
    }
  }
);
