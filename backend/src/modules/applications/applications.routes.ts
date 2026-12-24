import { Router } from 'express';
import { applicationCreateSchema, applicationStatusUpdateSchema } from '@essprout/schemas';
import { APPLICATION_TRANSITIONS } from '@essprout/constants';
import { PERMISSIONS } from '@essprout/permissions';
import { ApplicationModel } from '../../database/models/Application.js';
import { CompanyModel } from '../../database/models/Company.js';
import { JobModel } from '../../database/models/Job.js';
import { CandidateProfile } from '../../database/models/CandidateProfile.js';
import { UserModel } from '../../database/models/User.js';
import { dispatchNotification } from '../../services/notification.service.js';
import {
  authenticate,
  authorizeRoles,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { assertValidTransition } from '../../services/transition.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { createSignedObjectUrl } from '../../services/storage.service.js';
import { getAuthorizedCompanyBranchIds } from '../../services/rbac.service.js';

export const applicationsRouter = Router();

// Candidate job applications are ALWAYS free — never gated by paid career services or premium status.
applicationsRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.APPLY_JOBS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = applicationCreateSchema.parse(req.body);
      if (!parsed.applicationConsent) {
        res.status(400).json({
          success: false,
          message: 'Application consent is required to share your profile with this employer',
        });
        return;
      }

      const job = await JobModel.findOne({
        _id: parsed.jobId,
        status: 'published',
        isDeleted: false,
      });
      if (!job) {
        res.status(404).json({ success: false, message: 'Published job not found' });
        return;
      }

      // Validate required screening questions if configured on the job
      const requiredQuestions = (job.screeningQuestions ?? []).filter((q) => q.required);
      for (const rq of requiredQuestions) {
        const ans = parsed.questionAnswers?.find((a) => a.questionId === rq.id);
        if (!ans || !ans.answer.trim()) {
          res.status(400).json({
            success: false,
            message: `Required screening question missing: ${rq.prompt}`,
          });
          return;
        }
      }

      const existingApp = await ApplicationModel.findOne({
        jobId: job._id,
        candidateId: req.user!.id,
      });
      if (existingApp) {
        if (!(job.allowReapplication && existingApp.status === 'rejected')) {
          res.status(409).json({
            success: false,
            message: 'You have already applied to this job',
          });
          return;
        }
        await ApplicationModel.deleteOne({ _id: existingApp._id });
      }

      const profile = await CandidateProfile.findOne({ userId: req.user!.id }).lean();
      const randomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const applicationCode = `ESS-${new Date().getFullYear()}-${randomCode}`;
      const bodyExtras = req.body as {
        resumeFileName?: string;
        applicantSnapshot?: {
          fullName?: string;
          email?: string;
          phone?: string;
          dateOfBirth?: string;
          gender?: string;
          currentLocation?: string;
          highestQualification?: string;
          college?: string;
          yearOfPassing?: string;
          experienceLevel?: 'fresher' | 'experienced';
          currentCompany?: string;
        };
        additionalDetails?: {
          expectedSalary?: string;
          noticePeriod?: string;
          currentCompany?: string;
          relevantExperience?: string;
          technicalSkills?: string;
          interestReason?: string;
        };
      };

      const application = await ApplicationModel.create({
        applicationCode,
        jobId: job._id,
        candidateId: req.user!.id,
        companyId: job.companyId,
        branchId: job.branchId,
        hiringChannel: 'direct',
        status: 'applied',
        coverNote: parsed.coverNote,
        resumeKey: parsed.resumeKey ?? profile?.resumeS3Key,
        resumeFileName: bodyExtras.resumeFileName,
        applicantSnapshot: bodyExtras.applicantSnapshot,
        additionalDetails: bodyExtras.additionalDetails,
        questionAnswers: parsed.questionAnswers,
        applicationConsent: parsed.applicationConsent,
        history: [
          {
            status: 'applied',
            changedBy: req.user!.id,
            changedAt: new Date(),
            reason: 'Candidate submitted free application',
          },
        ],
      });

      await dispatchNotification({
        userId: req.user!.id,
        eventKey: 'APPLICATION_SUBMITTED',
        title: 'Application Submitted',
        message: `Your free application (${applicationCode}) for ${job.title} has been submitted.`,
        type: 'application',
        link: '/dashboard',
      });

      // Notify company HR / owner team
      try {
        const hrUsers = await UserModel.find({
          companyId: job.companyId,
          role: {
            $in: ['company_owner', 'employer_hr', 'recruitment_manager', 'hr_head', 'hr_operations_manager'],
          },
          isActive: true,
        })
          .select('_id')
          .lean();
        await Promise.all(
          hrUsers.map((hr) =>
            dispatchNotification({
              userId: hr._id.toString(),
              eventKey: 'NEW_APPLICATION_RECEIVED',
              title: 'New Application Received',
              message: `${bodyExtras.applicantSnapshot?.fullName || 'A candidate'} applied for ${job.title} (${applicationCode}).`,
              type: 'application',
              link: '/applications',
            })
          )
        );
      } catch {
        // Non-blocking notification fanout
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'APPLICATION_SUBMITTED',
        targetType: 'Application',
        targetId: application.id,
        metadata: {
          jobId: job.id,
          companyId: job.companyId.toString(),
          branchId: job.branchId?.toString(),
        },
      });

      res.status(201).json({ success: true, message: 'Application submitted', data: application });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.get(
  '/me',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const apps = await ApplicationModel.find({ candidateId: req.user!.id })
        .populate('jobId', 'title location jobType classification status')
        .populate('companyId', 'name logoUrl location')
        .populate('branchId', 'name code location')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Applications fetched', data: apps });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.get(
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
        res.json({ success: true, message: 'Company applications fetched', data: [] });
        return;
      }

      const filter: Record<string, unknown> = { companyId: req.user.companyId };
      if (authorizedBranches !== null) {
        filter.branchId = { $in: authorizedBranches };
      }
      if (req.query.branchId) {
        const reqBranch = String(req.query.branchId);
        if (authorizedBranches !== null && !authorizedBranches.includes(reqBranch)) {
          res.status(403).json({ success: false, message: 'Forbidden: branch outside your scope' });
          return;
        }
        filter.branchId = reqBranch;
      }
      if (req.query.jobId) filter.jobId = String(req.query.jobId);
      if (req.query.status) filter.status = String(req.query.status);

      const apps = await ApplicationModel.find(filter)
        .populate('candidateId', 'fullName email phone')
        .populate('jobId', 'title location jobType branchId')
        .populate('branchId', 'name code location')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Company applications fetched', data: apps });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.get(
  '/:id/candidate-profile',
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
      const app = await ApplicationModel.findById(req.params.id)
        .populate('candidateId', 'fullName email phone')
        .populate('branchId', 'name code location')
        .lean();
      if (!app) {
        res.status(404).json({ success: false, message: 'Application not found' });
        return;
      }
      if (app.companyId.toString() !== req.user?.companyId) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: application belongs to another company',
        });
        return;
      }
      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
      const appBranchId =
        app.branchId && typeof app.branchId === 'object' && '_id' in app.branchId
          ? String((app.branchId as { _id: unknown })._id)
          : app.branchId
            ? String(app.branchId)
            : '';
      if (authorizedBranches !== null && (!appBranchId || !authorizedBranches.includes(appBranchId))) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: application belongs to an unassigned branch',
        });
        return;
      }

      const candidateUserId = (app.candidateId as { _id?: unknown })?._id ?? app.candidateId;
      const profile = await CandidateProfile.findOne({ userId: candidateUserId }).lean();
      const resumeKey = app.resumeKey || profile?.resumeS3Key;
      const resumeSignedUrl = resumeKey ? createSignedObjectUrl(resumeKey, 'GET', 300) : null;

      res.json({
        success: true,
        message: 'Applicant profile fetched',
        data: {
          application: app,
          profile,
          resumeSignedUrl,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.patch(
  '/:id/status',
  authenticate,
  authorizeRoles(
    'company_owner',
    'employer_hr',
    'recruitment_manager',
    'super_admin',
    'hr_head',
    'hr_operations_manager'
  ),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = applicationStatusUpdateSchema.parse(req.body);
      const app = await ApplicationModel.findById(req.params.id);
      if (!app) {
        res.status(404).json({ success: false, message: 'Application not found' });
        return;
      }

      if (req.user!.role !== 'super_admin' && req.user!.companyId) {
        if (app.companyId.toString() !== req.user!.companyId) {
          res.status(403).json({
            success: false,
            message: 'Forbidden: application belongs to another company',
          });
          return;
        }
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        const appBranchId = app.branchId ? String(app.branchId) : '';
        if (authorizedBranches !== null && (!appBranchId || !authorizedBranches.includes(appBranchId))) {
          res.status(403).json({
            success: false,
            message: 'Forbidden: application belongs to an unassigned branch',
          });
          return;
        }
        const company = await CompanyModel.findById(req.user!.companyId).lean();
        if (!company || company.verificationStatus !== 'approved') {
          res.status(403).json({
            success: false,
            message: 'Unapproved employers cannot perform hiring actions',
          });
          return;
        }
      }

      if (app.status === parsed.status) {
        res.json({ success: true, message: `Application is already ${parsed.status}`, data: app });
        return;
      }

      app.status = parsed.status;
      if (parsed.status === 'rejected' && parsed.reason) {
        app.rejectionReason = parsed.reason;
      }
      app.history.push({
        status: parsed.status,
        changedBy: req.user!.id as unknown as typeof app.candidateId,
        changedAt: new Date(),
        reason: parsed.reason,
      });
      await app.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `APPLICATION_${parsed.status.toUpperCase()}`,
        targetType: 'Application',
        targetId: app.id,
        reason: parsed.reason,
      });

      await dispatchNotification({
        userId: app.candidateId.toString(),
        eventKey: 'APPLICATION_STATUS_CHANGED',
        title: 'Application Status Updated',
        message: `Your application status is now ${parsed.status.replace('_', ' ')}.`,
        type: 'application',
      });

      res.json({ success: true, message: 'Application status updated', data: app });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.patch(
  '/:id/withdraw',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const app = await ApplicationModel.findById(req.params.id);
      if (!app) {
        res.status(404).json({ success: false, message: 'Application not found' });
        return;
      }
      if (app.candidateId.toString() !== req.user!.id) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: cannot withdraw another candidate application',
        });
        return;
      }

      assertValidTransition(APPLICATION_TRANSITIONS, app.status, 'withdrawn', 'application');
      app.status = 'withdrawn';
      app.history.push({
        status: 'withdrawn',
        changedBy: req.user!.id as unknown as typeof app.candidateId,
        changedAt: new Date(),
        reason: 'Withdrawn by candidate',
      });
      await app.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'APPLICATION_WITHDRAWN',
        targetType: 'Application',
        targetId: app.id,
      });

      res.json({ success: true, message: 'Application withdrawn', data: app });
    } catch (err) {
      next(err);
    }
  }
);
