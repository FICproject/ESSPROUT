import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import {
  candidateSubmissionSchema,
  counsellingSessionSchema,
  managedClientSchema,
  managedRequirementSchema,
  placementOfferSchema,
  screeningReviewSchema,
  submissionStageUpdateSchema,
} from '@essprout/schemas';
import { RECRUITMENT_STAGE_TRANSITIONS } from '@essprout/constants';
import { PERMISSIONS } from '@essprout/permissions';
import { normalizeIndianPhone } from '@essprout/utils';
import {
  CandidateSubmission,
  CounsellingSession,
  ManagedClient,
  ManagedRequirement,
  PlacementOffer,
  ScreeningReview,
} from '../../database/models/ManagedRecruitment.js';
import { RecruitmentRequestModel } from '../../database/models/RecruitmentRequest.js';
import { DuplicateFlagModel } from '../../database/models/DuplicateFlag.js';
import { Employee, HrmsTask, TargetModel } from '../../database/models/Hrms.js';
import { Interview } from '../../database/models/Interview.js';
import { PlacementModel } from '../../database/models/OfferPlacement.js';
import { UserModel } from '../../database/models/User.js';
import {
  authenticate,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { assertValidTransition } from '../../services/transition.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { getScopedInternalUserIds } from '../../services/rbac.service.js';

export const recruitmentRouter = Router();

recruitmentRouter.use(authenticate, requirePermission(PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE));

// --- Client CRM ---
recruitmentRouter.get('/clients', async (req: AuthenticatedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (
      (req.user!.role === 'recruitment_manager' &&
        (req.user!.employeeScope?.branchId || req.user!.employeeScope?.departmentId)) ||
      req.user!.role === 'team_leader'
    ) {
      const scopedIds = await getScopedInternalUserIds(req.user!);
      if (scopedIds) filter.accountOwnerId = { $in: scopedIds };
    }
    const clients = await ManagedClient.find(filter)
      .populate('accountOwnerId', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Managed clients fetched', data: clients });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/clients', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = managedClientSchema.parse(req.body);
    const client = await ManagedClient.create({
      ...parsed,
      companyId: req.body.companyId,
      accountOwnerId: req.body.accountOwnerId ?? req.user!.id,
      contactPhone: normalizeIndianPhone(parsed.contactPhone),
      createdBy: req.user!.id,
    });
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'MANAGED_CLIENT_CREATED',
      targetType: 'ManagedClient',
      targetId: client.id,
      requestId: req.requestId,
    });
    res.status(201).json({ success: true, message: 'Managed client created', data: client });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/clients/:id/agreements', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(2),
      feePercentage: z.number().min(0).max(50).default(8.33),
      billingMilestones: z.string().optional(),
      validUntil: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const client = await ManagedClient.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          agreements: {
            ...parsed,
            validUntil: parsed.validUntil ? new Date(parsed.validUntil) : undefined,
            status: 'active',
          },
        },
        agreementStatus: 'active',
        feePercentage: parsed.feePercentage,
      },
      { new: true }
    );
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'CLIENT_AGREEMENT_ADDED',
      targetType: 'ManagedClient',
      targetId: client.id,
      requestId: req.requestId,
    });
    res.status(201).json({ success: true, message: 'Client agreement added', data: client });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.patch('/clients/:id', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = managedClientSchema
      .partial()
      .extend({
        accountOwnerId: z.string().optional(),
        agreementStatus: z.enum(['draft', 'active', 'expired']).optional(),
      })
      .parse(req.body);
    const update: Record<string, unknown> = { ...parsed };
    if (parsed.contactPhone) update.contactPhone = normalizeIndianPhone(parsed.contactPhone);

    const client = await ManagedClient.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'MANAGED_CLIENT_UPDATED',
      targetType: 'ManagedClient',
      targetId: client.id,
      requestId: req.requestId,
    });
    res.json({ success: true, message: 'Managed client updated', data: client });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.get('/requests', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.status) filter.status = String(req.query.status);
    const requests = await RecruitmentRequestModel.find(filter)
      .populate('companyId', 'name location verificationStatus')
      .populate('requestedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Managed recruitment requests fetched', data: requests });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.patch(
  '/requests/:id/status',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          status: z.enum([
            'review',
            'commercial_confirmation',
            'active',
            'on_hold',
            'fulfilled',
            'cancelled',
          ]),
          note: z.string().optional(),
        })
        .parse(req.body);

      const reqDoc = await RecruitmentRequestModel.findById(req.params.id);
      if (!reqDoc) {
        res.status(404).json({ success: false, message: 'Recruitment request not found' });
        return;
      }

      reqDoc.status = parsed.status;
      reqDoc.statusHistory.push({
        status: parsed.status,
        changedBy: req.user!.id as unknown as typeof reqDoc.requestedBy,
        changedAt: new Date(),
        note: parsed.note,
      });
      await reqDoc.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `RECRUITMENT_REQUEST_${parsed.status.toUpperCase()}`,
        targetType: 'RecruitmentRequest',
        targetId: reqDoc.id,
        requestId: req.requestId,
        reason: parsed.note,
      });

      res.json({ success: true, message: `Request updated to ${parsed.status}`, data: reqDoc });
    } catch (err) {
      next(err);
    }
  }
);

// --- Request-to-Vacancy Conversion & Assignment ---
recruitmentRouter.post(
  '/requests/:requestId/convert',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const schema = z.object({
        clientId: z.string().min(1),
        assignedRecruiterId: z.string().optional(),
        assignedTeam: z.string().optional(),
      });
      const parsed = schema.parse(req.body);
      const reqDoc = await RecruitmentRequestModel.findById(req.params.requestId);
      if (!reqDoc) {
        res.status(404).json({ success: false, message: 'Recruitment request not found' });
        return;
      }

      const client = await ManagedClient.findById(parsed.clientId);
      if (!client) {
        res.status(404).json({ success: false, message: 'Managed client not found' });
        return;
      }
      if (!client.companyId) {
        client.companyId = reqDoc.companyId;
        await client.save();
      }

      const vacancy = await ManagedRequirement.create({
        clientId: client._id,
        recruitmentRequestId: reqDoc._id,
        title: reqDoc.jobTitle,
        location: reqDoc.location,
        openings: reqDoc.headcount,
        skills: reqDoc.skills,
        salaryMinINR: reqDoc.salaryMinINR,
        salaryMaxINR: reqDoc.salaryMaxINR,
        assignedRecruiterId: parsed.assignedRecruiterId ?? req.user!.id,
        assignedTeam: parsed.assignedTeam,
        targetDate: reqDoc.targetDate,
        assignmentHistory: [
          {
            assignedTo: (parsed.assignedRecruiterId ?? req.user!.id) as unknown as typeof reqDoc.requestedBy,
            assignedBy: req.user!.id as unknown as typeof reqDoc.requestedBy,
            assignedAt: new Date(),
            reason: 'Converted from employer RecruitmentRequest',
          },
        ],
        createdBy: req.user!.id,
      });

      reqDoc.status = 'active';
      reqDoc.statusHistory.push({
        status: 'active',
        changedBy: req.user!.id as unknown as typeof reqDoc.requestedBy,
        changedAt: new Date(),
        note: `Converted to Vacancy ${vacancy.id}`,
      });
      await reqDoc.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'REQUEST_CONVERTED_TO_VACANCY',
        targetType: 'ManagedRequirement',
        targetId: vacancy.id,
        requestId: req.requestId,
      });

      res.status(201).json({ success: true, message: 'Vacancy created from request', data: vacancy });
    } catch (err) {
      next(err);
    }
  }
);

recruitmentRouter.get('/requirements', async (req: AuthenticatedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    // Recruiters see their assigned vacancies; team leaders see their team's vacancies
    if (req.user!.role === 'recruiter') {
      filter.assignedRecruiterId = req.user!.id;
    } else if (req.user!.role === 'team_leader') {
      const scopedIds = await getScopedInternalUserIds(req.user!);
      const orClauses: Record<string, unknown>[] = [];
      if (scopedIds) orClauses.push({ assignedRecruiterId: { $in: scopedIds } });
      if (req.user!.employeeScope?.team) orClauses.push({ assignedTeam: req.user!.employeeScope.team });
      if (orClauses.length > 0) filter.$or = orClauses;
    } else if (
      req.user!.role === 'recruitment_manager' &&
      (req.user!.employeeScope?.branchId || req.user!.employeeScope?.departmentId)
    ) {
      const scopedIds = await getScopedInternalUserIds(req.user!);
      if (scopedIds) filter.assignedRecruiterId = { $in: scopedIds };
    }
    const reqs = await ManagedRequirement.find(filter)
      .populate('clientId', 'companyName companyId location')
      .populate('assignedRecruiterId', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Managed requirements fetched', data: reqs });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/requirements', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = managedRequirementSchema.parse(req.body);
    const requirement = await ManagedRequirement.create({
      ...parsed,
      createdBy: req.user!.id,
    });
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'MANAGED_REQUIREMENT_CREATED',
      targetType: 'ManagedRequirement',
      targetId: requirement.id,
    });
    res.status(201).json({ success: true, message: 'Managed requirement created', data: requirement });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.patch('/requirements/:id/assign', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const schema = z.object({
      assignedRecruiterId: z.string().min(1),
      assignedTeam: z.string().optional(),
      reason: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const reqDoc = await ManagedRequirement.findById(req.params.id);
    if (!reqDoc) {
      res.status(404).json({ success: false, message: 'Vacancy not found' });
      return;
    }
    reqDoc.assignedRecruiterId = parsed.assignedRecruiterId as unknown as typeof reqDoc.assignedRecruiterId;
    if (parsed.assignedTeam) reqDoc.assignedTeam = parsed.assignedTeam;
    reqDoc.assignmentHistory.push({
      assignedTo: parsed.assignedRecruiterId as unknown as typeof reqDoc.createdBy,
      assignedBy: req.user!.id as unknown as typeof reqDoc.createdBy,
      assignedAt: new Date(),
      reason: parsed.reason,
    });
    await reqDoc.save();
    await recordAuditLog({
      actorId: req.user!.id,
      action: 'VACANCY_REASSIGNED',
      targetType: 'ManagedRequirement',
      targetId: reqDoc.id,
      requestId: req.requestId,
      reason: parsed.reason,
    });
    res.json({ success: true, message: 'Vacancy assigned', data: reqDoc });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.patch(
  '/requirements/:id/status',
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      if (!['super_admin', 'admin', 'hr_head', 'recruitment_manager'].includes(req.user!.role)) {
        res.status(403).json({ success: false, message: 'Only HR Managers can update vacancy status' });
        return;
      }
      const parsed = z.object({ status: z.enum(['open', 'on_hold', 'filled', 'cancelled']) }).parse(req.body);
      const reqDoc = await ManagedRequirement.findByIdAndUpdate(
        req.params.id,
        { status: parsed.status },
        { new: true }
      );
      if (!reqDoc) {
        res.status(404).json({ success: false, message: 'Vacancy not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: `VACANCY_STATUS_${parsed.status.toUpperCase()}`,
        targetType: 'ManagedRequirement',
        targetId: reqDoc.id,
        requestId: req.requestId,
      });
      res.json({ success: true, message: 'Vacancy status updated', data: reqDoc });
    } catch (err) {
      next(err);
    }
  }
);

// --- Sourcing & Duplicate Check ---
recruitmentRouter.get('/candidates', async (req, res, next) => {
  try {
    const q = req.query.q ? String(req.query.q) : '';
    const filter: Record<string, unknown> = { role: 'candidate', isDeleted: false };
    if (q) {
      const rx = { $regex: q, $options: 'i' };
      filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }];
    }
    const candidates = await UserModel.find(filter)
      .select('fullName email phone isVerified createdAt')
      .limit(50)
      .lean();
    res.json({ success: true, message: 'Candidates fetched', data: candidates });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/candidates', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2),
      email: z.string().email(),
      phone: z.string().min(10),
    });
    const parsed = schema.parse(req.body);
    const normalizedPhone = normalizeIndianPhone(parsed.phone);

    const existing = await UserModel.findOne({
      $or: [{ email: parsed.email.toLowerCase() }, { phone: normalizedPhone }],
      isDeleted: false,
    }).lean();

    if (existing) {
      // Never auto-merge; return 409 with duplicate warning
      res.status(409).json({
        success: false,
        message: 'Potential duplicate candidate found (existing email or phone)',
        data: { existingCandidateId: existing._id, fullName: existing.fullName },
      });
      return;
    }

    const tempHash = await bcrypt.hash('TempPass123!', 10);
    const candidate = await UserModel.create({
      fullName: parsed.fullName,
      email: parsed.email.toLowerCase(),
      phone: normalizedPhone,
      passwordHash: tempHash,
      role: 'candidate',
      isVerified: false,
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'CANDIDATE_SOURCED',
      targetType: 'User',
      targetId: candidate.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, message: 'Candidate sourced', data: candidate });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.get('/submissions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.stage) filter.stage = String(req.query.stage);
    if (req.query.requirementId) filter.requirementId = String(req.query.requirementId);

    if (req.user!.role === 'recruiter') {
      filter.recruiterId = req.user!.id;
    } else if (req.user!.role === 'team_leader') {
      const scopedIds = await getScopedInternalUserIds(req.user!);
      if (scopedIds) filter.recruiterId = { $in: scopedIds };
    }

    const submissions = await CandidateSubmission.find(filter)
      .populate('requirementId', 'title location')
      .populate('clientId', 'companyName')
      .populate('candidateId', 'fullName email phone')
      .populate('recruiterId', 'fullName')
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ success: true, message: 'Submissions fetched', data: submissions });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/submissions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = candidateSubmissionSchema.parse(req.body);
    const requirement = await ManagedRequirement.findById(parsed.requirementId);
    if (!requirement) {
      res.status(404).json({ success: false, message: 'Managed requirement not found' });
      return;
    }
    if (
      req.user!.role === 'recruiter' &&
      requirement.assignedRecruiterId?.toString() !== req.user!.id
    ) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: cannot link candidate to an unassigned vacancy',
      });
      return;
    }
    const client = await ManagedClient.findById(requirement.clientId).lean();

    const submission = await CandidateSubmission.create({
      requirementId: requirement._id,
      clientId: requirement.clientId,
      companyId: client?.companyId,
      candidateId: parsed.candidateId,
      recruiterId: req.user!.id,
      hiringChannel: 'managed',
      stage: 'new_candidate',
      notes: parsed.notes,
      stageHistory: [
        {
          stage: 'new_candidate',
          changedBy: req.user!.id,
          changedAt: new Date(),
          reason: 'Candidate added to managed recruitment pipeline',
        },
      ],
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'SUBMISSION_CREATED',
      targetType: 'CandidateSubmission',
      targetId: submission.id,
    });

    res.status(201).json({ success: true, message: 'Candidate submission created', data: submission });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/submissions/:id/activities', async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({
      type: z.enum(['call', 'email', 'whatsapp', 'note']).default('call'),
      outcome: z.string().min(2),
      notes: z.string().optional(),
      nextFollowUpAt: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const submission = await CandidateSubmission.findById(req.params.id);
    if (!submission) {
      res.status(404).json({ success: false, message: 'Submission not found' });
      return;
    }
    if (req.user!.role === 'recruiter' && submission.recruiterId.toString() !== req.user!.id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: cannot update unassigned candidate submission',
      });
      return;
    }
    if (req.user!.role === 'recruiter' && submission.recruiterId.toString() !== req.user!.id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: cannot log activity on unassigned candidate submission',
      });
      return;
    }

    submission.contactAttempts += 1;
    submission.lastOutcome = parsed.outcome;
    if (parsed.nextFollowUpAt) submission.nextFollowUpAt = new Date(parsed.nextFollowUpAt);
    submission.activities.push({
      actorId: req.user!.id as unknown as typeof submission.candidateId,
      type: parsed.type,
      outcome: parsed.outcome,
      notes: parsed.notes,
      nextFollowUpAt: parsed.nextFollowUpAt ? new Date(parsed.nextFollowUpAt) : undefined,
      createdAt: new Date(),
    });
    await submission.save();

    res.status(201).json({ success: true, message: 'Activity logged', data: submission });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.patch('/submissions/:id/stage', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = submissionStageUpdateSchema.parse(req.body);
    const submission = await CandidateSubmission.findById(req.params.id);
    if (!submission) {
      res.status(404).json({ success: false, message: 'Submission not found' });
      return;
    }
    if (req.user!.role === 'recruiter' && submission.recruiterId.toString() !== req.user!.id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: cannot update unassigned candidate submission',
      });
      return;
    }
    if (req.user!.role === 'recruiter' && submission.recruiterId.toString() !== req.user!.id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: cannot log activity on unassigned candidate submission',
      });
      return;
    }

    assertValidTransition(
      RECRUITMENT_STAGE_TRANSITIONS,
      submission.stage,
      parsed.stage,
      'recruitment pipeline'
    );

    // Mandatory Gate before Employer Submission: Counselling + Explicit Consent + Screening Pass
    if (parsed.stage === 'submitted') {
      const [validCounselling, validScreening] = await Promise.all([
        CounsellingSession.findOne({
          candidateId: submission.candidateId,
          candidateConsentCaptured: true,
          outcome: { $in: ['Interested', 'ready'] },
        }).lean(),
        ScreeningReview.findOne({
          candidateId: submission.candidateId,
          $or: [{ passed: true }, { outcome: 'Pass' }],
        }).lean(),
      ]);

      if (!validCounselling) {
        res.status(400).json({
          success: false,
          message:
            'Submission blocked: completed counselling session with Interested outcome and explicit candidate consent is required',
        });
        return;
      }
      if (!validScreening) {
        res.status(400).json({
          success: false,
          message: 'Submission blocked: passed screening verification is required',
        });
        return;
      }

      submission.submittedAt = new Date();
      submission.submittedBy = req.user!.id as unknown as typeof submission.candidateId;
    }

    submission.stage = parsed.stage;
    submission.stageHistory.push({
      stage: parsed.stage,
      changedBy: req.user!.id as unknown as typeof submission.candidateId,
      changedAt: new Date(),
      reason: parsed.reason,
    });
    await submission.save();

    await recordAuditLog({
      actorId: req.user!.id,
      action: `SUBMISSION_STAGE_${parsed.stage.toUpperCase()}`,
      targetType: 'CandidateSubmission',
      targetId: submission.id,
      requestId: req.requestId,
      reason: parsed.reason,
    });

    res.json({ success: true, message: 'Submission stage updated', data: submission });
  } catch (err) {
    next(err);
  }
});

// --- Counselling & Screening ---
recruitmentRouter.get('/counselling', async (_req, res, next) => {
  try {
    const sessions = await CounsellingSession.find()
      .populate('candidateId', 'fullName')
      .populate('counsellorId', 'fullName')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Counselling sessions fetched', data: sessions });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/counselling', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = counsellingSessionSchema.parse(req.body);
    const session = await CounsellingSession.create({
      ...parsed,
      counsellorId: req.user!.id,
      nextFollowUpAt: parsed.nextFollowUpAt ? new Date(parsed.nextFollowUpAt) : undefined,
    });
    res.status(201).json({ success: true, message: 'Counselling session logged', data: session });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.get('/screening', async (_req, res, next) => {
  try {
    const reviews = await ScreeningReview.find()
      .populate('candidateId', 'fullName')
      .populate('reviewerId', 'fullName')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Screening reviews fetched', data: reviews });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/screening', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = screeningReviewSchema.parse(req.body);
    const passed = parsed.passed ?? parsed.outcome === 'Pass';
    const review = await ScreeningReview.create({
      ...parsed,
      passed,
      reviewerId: req.user!.id,
    });
    res.status(201).json({ success: true, message: 'Screening review saved', data: review });
  } catch (err) {
    next(err);
  }
});

// --- Personal HR Employee Dashboard ---
recruitmentRouter.get('/my-dashboard', async (req: AuthenticatedRequest, res, next) => {
  try {
    const now = new Date();
    const uid = req.user!.id;
    const [
      employee,
      assignedVacancies,
      assignedSubmissions,
      overdueFollowUps,
      counsellingCount,
      screeningCount,
      upcomingInterviews,
      pendingTasks,
      targets,
    ] = await Promise.all([
      Employee.findOne({ userId: uid }).lean(),
      ManagedRequirement.countDocuments({ assignedRecruiterId: uid, status: 'open' }),
      CandidateSubmission.countDocuments({ recruiterId: uid }),
      CandidateSubmission.countDocuments({
        recruiterId: uid,
        nextFollowUpAt: { $lt: now },
        stage: { $nin: ['joined', 'offer', 'selected'] },
      }),
      CounsellingSession.countDocuments({ counsellorId: uid }),
      ScreeningReview.countDocuments({ reviewerId: uid }),
      Interview.countDocuments({ hiringChannel: 'managed', status: { $in: ['scheduled', 'rescheduled'] } }),
      HrmsTask.countDocuments({ assignedTo: uid, status: { $ne: 'completed' } }),
      TargetModel.find({
        $or: [{ employeeUserId: uid }, { roleCode: req.user!.role }],
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.json({
      success: true,
      message: 'HR dashboard fetched',
      data: {
        role: req.user!.role,
        assignedVacancies,
        assignedSubmissions,
        overdueFollowUps,
        counsellingCount,
        screeningCount,
        upcomingInterviews,
        pendingTasks,
        monthlyTargetPlacements: employee?.monthlyTargetPlacements ?? 2,
        achievedPlacements: employee?.achievedPlacements ?? 0,
        targets,
      },
    });
  } catch (err) {
    next(err);
  }
});

// --- Management Views & Alerts ---
recruitmentRouter.get('/management/overview', async (req: AuthenticatedRequest, res, next) => {
  try {
    const now = new Date();
    const employee = await Employee.findOne({ userId: req.user!.id }).lean();
    const scopedIds =
      req.user!.role === 'hr_head' || req.user!.role === 'super_admin' || req.user!.role === 'admin'
        ? null
        : await getScopedInternalUserIds(req.user!);

    const vacancyFilter: Record<string, unknown> = { status: 'open' };
    const clientFilter: Record<string, unknown> = {};
    const taskFilter: Record<string, unknown> = {};
    if (scopedIds) {
      vacancyFilter.assignedRecruiterId = { $in: scopedIds };
      clientFilter.accountOwnerId = { $in: scopedIds };
      taskFilter.assignedTo = { $in: scopedIds };
    }

    const [
      assignedClientsCount,
      managedRequestsCount,
      openVacancies,
      teamMembersCount,
      overdueFollowUps,
      overdueTasksCount,
      completedTasksCount,
      pendingDuplicates,
      totalSubmissions,
      sourcingCount,
      counsellingCount,
      screeningCount,
      submittedCount,
      interviewCount,
      placementsCount,
    ] = await Promise.all([
      ManagedClient.countDocuments(clientFilter),
      RecruitmentRequestModel.countDocuments({ status: { $in: ['submitted', 'review', 'active'] } }),
      ManagedRequirement.countDocuments(vacancyFilter),
      scopedIds ? Promise.resolve(scopedIds.length) : Employee.countDocuments({ status: 'active' }),
      CandidateSubmission.countDocuments({
        nextFollowUpAt: { $lt: now },
        stage: { $nin: ['joined', 'offer', 'selected'] },
      }),
      HrmsTask.countDocuments({ ...taskFilter, status: { $ne: 'completed' }, dueDate: { $lt: now } }),
      HrmsTask.countDocuments({ ...taskFilter, status: 'completed' }),
      DuplicateFlagModel.countDocuments({ status: 'pending_review' }),
      CandidateSubmission.countDocuments(),
      CandidateSubmission.countDocuments({ stage: { $in: ['new_candidate', 'contacted'] } }),
      CandidateSubmission.countDocuments({ stage: 'counselling' }),
      CandidateSubmission.countDocuments({ stage: 'screening' }),
      CandidateSubmission.countDocuments({ stage: 'submitted' }),
      CandidateSubmission.countDocuments({ stage: 'interview' }),
      PlacementModel.countDocuments({ hiringChannel: 'managed' }),
    ]);

    res.json({
      success: true,
      message: 'Management overview fetched',
      data: {
        role: req.user!.role,
        department: employee?.department ?? 'Recruitment',
        team: employee?.team ?? 'All Teams',
        assignedClientsCount,
        managedRequestsCount,
        openVacancies,
        teamMembersCount,
        overdueFollowUps,
        overdueTasksCount,
        completedTasksCount,
        pendingDuplicates,
        totalSubmissions,
        sourcingCount,
        counsellingCount,
        screeningCount,
        submittedCount,
        pendingEmployerFeedback: submittedCount,
        interviewPipelineCount: interviewCount,
        placementsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.get('/management/team-report', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopedIds =
      req.user!.role === 'hr_head' || req.user!.role === 'super_admin' || req.user!.role === 'admin'
        ? null
        : await getScopedInternalUserIds(req.user!);

    const vacancyFilter: Record<string, unknown> = {};
    const taskFilter: Record<string, unknown> = {};
    if (scopedIds) {
      vacancyFilter.assignedRecruiterId = { $in: scopedIds };
      taskFilter.assignedTo = { $in: scopedIds };
    }

    const [
      openVacancies,
      filledVacancies,
      totalTasks,
      completedTasks,
      totalSubmissions,
      submittedToEmployer,
      interviewsScheduled,
      placementsClosed,
    ] = await Promise.all([
      ManagedRequirement.countDocuments({ ...vacancyFilter, status: 'open' }),
      ManagedRequirement.countDocuments({ ...vacancyFilter, status: 'filled' }),
      HrmsTask.countDocuments(taskFilter),
      HrmsTask.countDocuments({ ...taskFilter, status: 'completed' }),
      CandidateSubmission.countDocuments(),
      CandidateSubmission.countDocuments({ stage: { $in: ['submitted', 'interview', 'selected', 'offer', 'joined'] } }),
      CandidateSubmission.countDocuments({ stage: { $in: ['interview', 'selected', 'offer', 'joined'] } }),
      PlacementModel.countDocuments({ hiringChannel: 'managed', status: 'closed' }),
    ]);

    res.json({
      success: true,
      message: 'Team report fetched',
      data: {
        vacancyProgress: { openVacancies, filledVacancies },
        followUpCompletion: { totalTasks, completedTasks },
        sourcingAndConversion: {
          totalSubmissions,
          submittedToEmployer,
          submissionRatePercent: totalSubmissions ? Math.round((submittedToEmployer / totalSubmissions) * 100) : 0,
          interviewsScheduled,
          interviewConversionPercent: submittedToEmployer ? Math.round((interviewsScheduled / submittedToEmployer) * 100) : 0,
          placementsClosed,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.get('/offers', async (_req, res, next) => {
  try {
    const offers = await PlacementOffer.find()
      .populate('candidateId', 'fullName email')
      .populate('clientId', 'companyName')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Placement offers fetched', data: offers });
  } catch (err) {
    next(err);
  }
});

recruitmentRouter.post('/offers', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = placementOfferSchema.parse(req.body);
    const submission = await CandidateSubmission.findById(parsed.submissionId);
    if (!submission) {
      res.status(404).json({ success: false, message: 'Submission not found' });
      return;
    }

    const offer = await PlacementOffer.create({
      submissionId: submission._id,
      candidateId: submission.candidateId,
      clientId: submission.clientId,
      offeredCTCINR: parsed.offeredCTCINR,
      joiningDate: new Date(parsed.joiningDate),
      offerLetterS3Key: parsed.offerLetterS3Key,
      createdBy: req.user!.id,
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'PLACEMENT_OFFER_ISSUED',
      targetType: 'PlacementOffer',
      targetId: offer.id,
    });

    res.status(201).json({ success: true, message: 'Placement offer issued', data: offer });
  } catch (err) {
    next(err);
  }
});
