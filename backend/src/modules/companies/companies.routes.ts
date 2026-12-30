import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  companyBranchCreateSchema,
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
import { CompanyBranchModel } from '../../database/models/CompanyBranch.js';
import { CandidateLeadModel } from '../../database/models/CandidateLead.js';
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
import { getAuthorizedCompanyBranchIds } from '../../services/rbac.service.js';

export const companiesRouter = Router();

companiesRouter.get('/public', async (_req, res, next) => {
  try {
    const [companies, jobCounts] = await Promise.all([
      CompanyModel.find({ verificationStatus: 'approved', isDeleted: false })
        .select(
          'name logoUrl industry businessType location city state size yearOfEstablishment website description aboutCompany'
        )
        .sort({ createdAt: -1 })
        .lean(),
      JobModel.aggregate([
        { $match: { status: 'published', isDeleted: false } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map<string, number>();
    for (const row of jobCounts) {
      countMap.set(String(row._id), row.count);
    }
    const data = companies.map((c) => ({
      ...c,
      id: String(c._id),
      openRolesCount: countMap.get(String(c._id)) ?? 0,
    }));
    res.json({ success: true, message: 'Approved companies fetched', data });
  } catch (err) {
    next(err);
  }
});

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

      const branchesRaw = await CompanyBranchModel.find({ companyId: cid, isActive: true })
        .populate('hrManagerId', 'fullName email role')
        .sort({ createdAt: -1 })
        .lean();

      const branches = await Promise.all(
        branchesRaw.map(async (b) => {
          const [vacanciesCount, applicationsCount] = await Promise.all([
            JobModel.countDocuments({ companyId: cid, branchId: b._id, isDeleted: false }),
            ApplicationModel.countDocuments({ companyId: cid, branchId: b._id }),
          ]);
          return { ...b, vacanciesCount, applicationsCount };
        })
      );

      const pendingInvoicesINR = invoices.reduce(
        (acc, inv) => acc + Math.max(0, inv.totalINR - inv.paidINR),
        0
      );

      res.json({
        success: true,
        message: 'Company overview fetched',
        data: {
          company,
          branches,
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
      if (['pending', 'docs_requested', 'rejected'].includes(prevStatus)) {
        company.verificationStatus = 'pending';
        company.verificationHistory.push({
          status: 'pending',
          reviewedBy: req.user!.id as unknown as typeof company.ownerId,
          reviewedAt: new Date(),
          reason:
            prevStatus === 'pending'
              ? 'Employer submitted company profile for Admin verification'
              : 'Employer resubmitted updated details/documents for verification',
        });
        await company.save();
        await dispatchNotification({
          userId: req.user!.id,
          eventKey: 'COMPANY_SUBMITTED_FOR_VERIFICATION',
          title: 'Company Submitted for Verification',
          message: `Your company "${company.name}" has been submitted for Admin verification.`,
          type: 'system',
        });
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
      const existing = await CompanyModel.findOne({ ownerId: req.user!.id, isDeleted: false }).lean();
      if (!existing) {
        res.status(404).json({ success: false, message: 'Company not found' });
        return;
      }
      if (existing.profileStatus === 'completed') {
        res.status(403).json({
          success: false,
          message: 'Company profile has already been submitted and cannot be modified.',
        });
        return;
      }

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
  '/branches',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', 'recruitment_manager', 'hr_head', 'hr_operations_manager', 'super_admin', 'admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const authorizedBranchIds = await getAuthorizedCompanyBranchIds(req.user!);
      const filter: Record<string, unknown> = { isActive: true };
      if (req.user!.companyId) filter.companyId = req.user!.companyId;
      if (authorizedBranchIds !== null) {
        filter._id = { $in: authorizedBranchIds };
      }

      const branches = await CompanyBranchModel.find(filter)
        .populate('hrManagerId', 'fullName email role')
        .sort({ createdAt: -1 })
        .lean();

      const enriched = await Promise.all(
        branches.map(async (b) => {
          const [vacanciesCount, publishedCount, applicationsCount] = await Promise.all([
            JobModel.countDocuments({ branchId: b._id, isDeleted: false }),
            JobModel.countDocuments({ branchId: b._id, status: 'published', isDeleted: false }),
            ApplicationModel.countDocuments({ branchId: b._id }),
          ]);
          const maskedAadhaar = b.aadhaarNumber
            ? `XXXX-XXXX-${String(b.aadhaarNumber).replace(/\D/g, '').slice(-4)}`
            : undefined;
          return {
            ...b,
            aadhaarNumberMasked: maskedAadhaar,
            approvalStatus: b.approvalStatus || 'pending_approval',
            vacanciesCount,
            publishedCount,
            applicationsCount,
          };
        })
      );

      res.json({ success: true, message: 'Company branches fetched', data: enriched });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/branches',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Register your company before adding branches' });
        return;
      }
      const branchInputSchema = z.object({
        name: z.string().min(1),
        code: z.string().min(1),
        location: z.string().min(1),
        address: z.string().optional(),
        contactNumber: z.string().optional(),
        email: z.string().optional(),
        state: z.string().optional(),
        city: z.string().optional(),
        pinCode: z.string().optional(),
        aadhaarNumber: z.string().optional(),
        aadhaarDocUrl: z.string().optional(),
        panNumber: z.string().optional(),
        panDocUrl: z.string().optional(),
        incorporationDocUrl: z.string().optional(),
        gstNumber: z.string().optional(),
        cinNumber: z.string().optional(),
        approvalStatus: z.enum(['draft', 'pending_approval']).optional(),
      });
      const parsed = branchInputSchema.parse(req.body);
      const targetStatus = parsed.approvalStatus === 'draft' ? 'draft' : 'pending_approval';

      const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
      const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
      const normalizedPan = parsed.panNumber?.trim().toUpperCase();
      const normalizedGst = parsed.gstNumber?.trim().toUpperCase();

      if (normalizedPan && !PAN_REGEX.test(normalizedPan)) {
        res.status(400).json({
          success: false,
          message: 'Invalid Company PAN format. Expected format: ABCDE1234F (5 letters, 4 digits, 1 letter).',
        });
        return;
      }
      if (normalizedGst && !GST_REGEX.test(normalizedGst)) {
        res.status(400).json({
          success: false,
          message: 'Invalid GST Number format. Expected a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5).',
        });
        return;
      }

      if (targetStatus === 'pending_approval') {
        const missing: string[] = [];
        if (!parsed.aadhaarNumber?.trim()) missing.push("Owner's Aadhaar Number");
        if (!parsed.aadhaarDocUrl?.trim()) missing.push("Owner's Aadhaar Document");
        if (!normalizedPan) missing.push('Company PAN Number');
        if (!parsed.panDocUrl?.trim()) missing.push('Company PAN Document');
        if (!parsed.incorporationDocUrl?.trim()) missing.push('Certificate of Incorporation');
        if (!normalizedGst) missing.push('GST Number');
        if (!parsed.cinNumber?.trim()) missing.push('CIN Number');
        if (!parsed.address?.trim()) missing.push('Complete Branch Address');
        if (missing.length > 0) {
          res.status(400).json({
            success: false,
            message: `Missing required branch verification fields: ${missing.join(', ')}`,
          });
          return;
        }
      }

      const now = new Date();
      const branch = await CompanyBranchModel.create({
        ...parsed,
        code: parsed.code.toUpperCase(),
        panNumber: normalizedPan,
        gstNumber: normalizedGst,
        cinNumber: parsed.cinNumber?.toUpperCase(),
        companyId: req.user.companyId,
        approvalStatus: targetStatus,
        submittedAt: targetStatus === 'pending_approval' ? now : undefined,
        verificationHistory: [
          {
            status: targetStatus,
            action: targetStatus === 'draft' ? 'SAVED_DRAFT' : 'SUBMITTED',
            actorId: req.user.id,
            remarks:
              targetStatus === 'draft'
                ? 'Branch registration saved as draft'
                : 'Branch registration submitted for Admin verification',
            timestamp: now,
          },
        ],
      });

      await recordAuditLog({
        actorId: req.user.id,
        action:
          targetStatus === 'draft' ? 'COMPANY_BRANCH_DRAFT_SAVED' : 'COMPANY_BRANCH_SUBMITTED',
        targetType: 'CompanyBranch',
        targetId: branch.id,
        metadata: { companyId: req.user.companyId, code: branch.code, status: targetStatus },
      });

      res.status(201).json({
        success: true,
        message:
          targetStatus === 'draft'
            ? 'Branch saved as draft'
            : 'Branch submitted for Admin verification',
        data: branch,
      });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/branches/:branchId',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const payload = z
        .object({
          name: z.string().min(1).optional(),
          code: z.string().min(1).optional(),
          location: z.string().min(1).optional(),
          address: z.string().optional(),
          aadhaarNumber: z.string().optional(),
          aadhaarDocUrl: z.string().optional(),
          panNumber: z.string().optional(),
          panDocUrl: z.string().optional(),
          incorporationDocUrl: z.string().optional(),
          gstNumber: z.string().optional(),
          cinNumber: z.string().optional(),
          resubmit: z.boolean().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);

      const branch = await CompanyBranchModel.findOne({
        _id: req.params.branchId,
        companyId: req.user!.companyId,
      });
      if (!branch) {
        res.status(404).json({ success: false, message: 'Branch not found' });
        return;
      }

      if (payload.name !== undefined) branch.name = payload.name.trim();
      if (payload.code !== undefined) branch.code = payload.code.trim().toUpperCase();
      if (payload.location !== undefined) branch.location = payload.location.trim();
      if (payload.address !== undefined) branch.address = payload.address.trim();
      if (payload.aadhaarNumber !== undefined) branch.aadhaarNumber = payload.aadhaarNumber.trim();
      if (payload.aadhaarDocUrl !== undefined) branch.aadhaarDocUrl = payload.aadhaarDocUrl;
      const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
      const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
      if (payload.panNumber !== undefined) {
        const normalizedPan = payload.panNumber.trim().toUpperCase();
        if (normalizedPan && !PAN_REGEX.test(normalizedPan)) {
          res.status(400).json({
            success: false,
            message: 'Invalid Company PAN format. Expected format: ABCDE1234F (5 letters, 4 digits, 1 letter).',
          });
          return;
        }
        branch.panNumber = normalizedPan;
      }
      if (payload.panDocUrl !== undefined) branch.panDocUrl = payload.panDocUrl;
      if (payload.incorporationDocUrl !== undefined)
        branch.incorporationDocUrl = payload.incorporationDocUrl;
      if (payload.gstNumber !== undefined) {
        const normalizedGst = payload.gstNumber.trim().toUpperCase();
        if (normalizedGst && !GST_REGEX.test(normalizedGst)) {
          res.status(400).json({
            success: false,
            message: 'Invalid GST Number format. Expected a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5).',
          });
          return;
        }
        branch.gstNumber = normalizedGst;
      }
      if (payload.cinNumber !== undefined) branch.cinNumber = payload.cinNumber.trim().toUpperCase();
      if (payload.isActive !== undefined) branch.isActive = payload.isActive;

      if (payload.resubmit) {
        branch.approvalStatus = 'pending_approval';
        branch.submittedAt = new Date();
        branch.rejectionReason = undefined;
        branch.verificationHistory.push({
          status: 'pending_approval',
          action: 'RESUBMITTED',
          actorId: req.user!.id as unknown as typeof branch.companyId,
          remarks: 'Branch registration resubmitted for Admin verification',
          timestamp: new Date(),
        });
      }
      await branch.save();

      res.json({ success: true, message: 'Branch updated', data: branch });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.delete(
  '/branches/:branchId',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const branch = await CompanyBranchModel.findOneAndDelete({
        _id: req.params.branchId,
        companyId: req.user!.companyId,
      });
      if (!branch) {
        res.status(404).json({ success: false, message: 'Branch not found' });
        return;
      }
      res.json({ success: true, message: 'Branch deleted', data: branch });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/branches/:branchId/assign-manager',
  authenticate,
  authorizeRoles('company_owner'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { hrManagerId } = z.object({ hrManagerId: z.string().min(1) }).parse(req.body);
      const branch = await CompanyBranchModel.findOne({
        _id: req.params.branchId,
        companyId: req.user!.companyId,
      });
      if (!branch) {
        res.status(404).json({ success: false, message: 'Branch not found' });
        return;
      }

      if (branch.approvalStatus && branch.approvalStatus !== 'approved') {
        res.status(403).json({
          success: false,
          message: 'HR Manager assignment is available only after Admin approval of this branch.',
        });
        return;
      }

      const manager = await UserModel.findOne({ _id: hrManagerId, isDeleted: false });
      if (!manager) {
        res.status(404).json({ success: false, message: 'HR Manager user not found' });
        return;
      }

      branch.hrManagerId = manager._id;
      await branch.save();

      await UserModel.findByIdAndUpdate(manager._id, {
        companyId: req.user!.companyId,
        $addToSet: { assignedBranchIds: branch._id },
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'BRANCH_HR_MANAGER_ASSIGNED',
        targetType: 'CompanyBranch',
        targetId: branch.id,
        metadata: { hrManagerId: manager.id },
      });

      res.json({ success: true, message: 'HR Manager assigned to branch', data: branch });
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
        role: { $in: ['employer_hr', 'recruitment_manager'] },
        isDeleted: false,
      })
        .select('-passwordHash -refreshTokenHash -otpCode')
        .populate('branchId', 'name code location')
        .populate('assignedBranchIds', 'name code location')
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
      if (req.user.role === 'recruitment_manager' && parsed.role !== 'employer_hr') {
        res.status(403).json({
          success: false,
          message: 'HR Managers can only add HR employees',
        });
        return;
      }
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
        role: parsed.role,
        companyId: req.user.companyId,
        branchId: parsed.branchId,
        assignedBranchIds: parsed.assignedBranchIds ?? (parsed.branchId ? [parsed.branchId] : []),
        isVerified: true,
        isActive: true,
      });

      if (parsed.role === 'recruitment_manager' && (parsed.assignedBranchIds?.length || parsed.branchId)) {
        const bIds = parsed.assignedBranchIds?.length ? parsed.assignedBranchIds : [parsed.branchId!];
        await CompanyBranchModel.updateMany(
          { _id: { $in: bIds }, companyId: req.user.companyId },
          { hrManagerId: hrUser._id }
        );
      }

      await EmployerUserModel.create({
        companyId: req.user.companyId,
        userId: hrUser._id,
        role: parsed.role === 'employer_hr' ? 'employer_hr' : 'company_owner',
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'HR_ACCOUNT_CREATED',
        targetType: 'User',
        targetId: hrUser.id,
        metadata: { companyId: req.user.companyId, role: parsed.role, branchId: parsed.branchId },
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
          branchId: hrUser.branchId?.toString(),
          assignedBranchIds: hrUser.assignedBranchIds.map((b) => b.toString()),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/hr-accounts/:userId',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_HR_ACCOUNTS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const parsed = z
        .object({
          fullName: z.string().min(2).optional(),
          role: z.enum(['employer_hr', 'recruitment_manager']).optional(),
          branchId: z.string().nullable().optional(),
        })
        .parse(req.body);

      const updateFields: Record<string, unknown> = {};
      if (parsed.fullName !== undefined) updateFields.fullName = parsed.fullName;
      if (parsed.role !== undefined) updateFields.role = parsed.role;
      if (parsed.branchId !== undefined) {
        if (parsed.branchId) {
          updateFields.branchId = parsed.branchId;
          updateFields.assignedBranchIds = [parsed.branchId];
        } else {
          updateFields.branchId = null;
          updateFields.assignedBranchIds = [];
        }
      }

      const hrUser = await UserModel.findOneAndUpdate(
        {
          _id: req.params.userId,
          companyId: req.user.companyId,
          role: { $in: ['employer_hr', 'recruitment_manager'] },
          isDeleted: false,
        },
        updateFields,
        { new: true }
      ).select('-passwordHash -refreshTokenHash -otpCode');

      if (!hrUser) {
        res.status(404).json({ success: false, message: 'Company HR user not found' });
        return;
      }

      const employerUserUpdate: Record<string, unknown> = {};
      if (parsed.role !== undefined) employerUserUpdate.role = parsed.role;
      if (parsed.branchId !== undefined) {
        employerUserUpdate.branchId = parsed.branchId || null;
        employerUserUpdate.assignedBranchIds = parsed.branchId ? [parsed.branchId] : [];
      }
      if (Object.keys(employerUserUpdate).length > 0) {
        await EmployerUserModel.findOneAndUpdate(
          { companyId: req.user.companyId, userId: hrUser._id },
          employerUserUpdate
        );
      }

      res.json({ success: true, message: 'HR user updated', data: hrUser });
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
          role: { $in: ['employer_hr', 'recruitment_manager'] },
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

companiesRouter.delete(
  '/hr-accounts/:userId',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_HR_ACCOUNTS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const hrUser = await UserModel.findOneAndUpdate(
        {
          _id: req.params.userId,
          companyId: req.user.companyId,
          role: { $in: ['employer_hr', 'recruitment_manager'] },
          isDeleted: false,
        },
        {
          isDeleted: true,
          isActive: false,
          $unset: { refreshTokenHash: 1 },
        },
        { new: true }
      ).select('-passwordHash -refreshTokenHash -otpCode');

      if (!hrUser) {
        res.status(404).json({ success: false, message: 'Company HR user not found' });
        return;
      }

      await Promise.all([
        SessionModel.updateMany(
          { userId: hrUser._id, isRevoked: false },
          { isRevoked: true, revokedAt: new Date() }
        ),
        EmployerUserModel.findOneAndUpdate(
          { companyId: req.user.companyId, userId: hrUser._id },
          { isActive: false }
        ),
        CompanyBranchModel.updateMany(
          { companyId: req.user.companyId, hrManagerId: hrUser._id },
          { $unset: { hrManagerId: 1 } }
        ),
      ]);

      await recordAuditLog({
        actorId: req.user.id,
        action: 'EMPLOYER_HR_DELETED',
        targetType: 'User',
        targetId: hrUser.id,
        metadata: { companyId: req.user.companyId },
      });

      res.json({ success: true, message: 'HR user deleted', data: hrUser });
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
  '/leads',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', 'recruitment_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user?.companyId) {
        res.status(400).json({ success: false, message: 'Company context required' });
        return;
      }
      const filter: Record<string, unknown> = { isActive: true, approvalStatus: 'approved' };
      if (req.query.q) {
        const rx = { $regex: String(req.query.q), $options: 'i' };
        filter.$or = [{ fullName: rx }, { skills: rx }, { location: rx }, { qualification: rx }, { category: rx }];
      }
      if (req.query.location) {
        filter.location = { $regex: String(req.query.location), $options: 'i' };
      }
      const leads = await CandidateLeadModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
      res.json({ success: true, message: 'Candidate leads fetched', data: leads });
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
      const ticketId = `SUP-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const ticket = await SupportTicketModel.create({
        ticketId,
        userId: req.user!.id,
        userRole: req.user!.role,
        companyId: req.user!.companyId,
        ...parsed,
      });
      res.status(201).json({ success: true, message: 'Support ticket created', data: ticket });
    } catch (err) {
      next(err);
    }
  }
);
