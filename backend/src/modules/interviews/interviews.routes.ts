import { Router } from 'express';
import { z } from 'zod';
import { INTERVIEW_TRANSITIONS } from '@essprout/constants';
import { INTERNAL_ROLES } from '@essprout/permissions';
import { ApplicationModel } from '../../database/models/Application.js';
import { JobModel } from '../../database/models/Job.js';
import { CandidateSubmission } from '../../database/models/ManagedRecruitment.js';
import { Interview } from '../../database/models/Interview.js';
import { getAuthorizedCompanyBranchIds } from '../../services/rbac.service.js';
import {
  authenticate,
  authorizeRoles,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { assertValidTransition } from '../../services/transition.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { dispatchNotification } from '../../services/notification.service.js';

export const interviewsRouter = Router();

const createUnifiedInterviewSchema = z
  .object({
    applicationId: z.string().optional(),
    submissionId: z.string().optional(),
    roundName: z.string().default('Round 1'),
    scheduledAt: z.string().min(1),
    mode: z.enum(['online', 'in_person', 'phone']).default('online'),
    venue: z.string().optional(),
    meetingLink: z.string().optional(),
    interviewerName: z.string().optional(),
  })
  .refine((v) => Boolean(v.applicationId || v.submissionId), {
    message: 'Either applicationId or submissionId is required',
  });

interviewsRouter.post(
  '/',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = createUnifiedInterviewSchema.parse(req.body);

      if (parsed.applicationId) {
        const app = await ApplicationModel.findById(parsed.applicationId);
        if (!app) {
          res.status(404).json({ success: false, message: 'Application not found' });
          return;
        }
        if (req.user!.companyId) {
          if (app.companyId.toString() !== req.user!.companyId) {
            res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
            return;
          }
          const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
          if (
            authorizedBranches !== null &&
            (!app.branchId || !authorizedBranches.includes(app.branchId.toString()))
          ) {
            res.status(403).json({
              success: false,
              message: 'Forbidden: cannot schedule interview outside your assigned branch',
            });
            return;
          }
        }

        const existingInterview = await Interview.findOne({
          $or: [
            { applicationId: app._id },
            { candidateId: app.candidateId, jobId: app.jobId },
          ],
          status: { $in: ['scheduled', 'rescheduled'] },
        }).lean();
        if (existingInterview) {
          res.status(409).json({
            success: false,
            message:
              'An active interview is already scheduled for this candidate. Please reschedule or cancel the existing interview instead.',
          });
          return;
        }

        const interview = await Interview.create({
          hiringChannel: 'direct',
          applicationId: app._id,
          candidateId: app.candidateId,
          jobId: app.jobId,
          companyId: app.companyId,
          scheduledAt: new Date(parsed.scheduledAt),
          mode: parsed.mode,
          venue: parsed.venue,
          meetingLink: parsed.meetingLink,
          interviewerName: parsed.interviewerName,
          status: 'scheduled',
          rounds: [
            {
              roundNumber: 1,
              roundName: parsed.roundName,
              scheduledAt: new Date(parsed.scheduledAt),
              mode: parsed.mode,
              venue: parsed.venue,
              meetingLink: parsed.meetingLink,
              interviewerName: parsed.interviewerName,
              status: 'scheduled',
              attendanceStatus: 'pending',
            },
          ],
        });

        if (
          !['interview_scheduled', 'selected', 'offer_released', 'offer_accepted', 'joined', 'rejected'].includes(
            app.status
          )
        ) {
          app.status = 'interview_scheduled';
          app.history.push({
            status: 'interview_scheduled',
            changedBy: req.user!.id as unknown as typeof app.candidateId,
            changedAt: new Date(),
            reason: `Interview scheduled (${parsed.roundName})`,
          });
          await app.save();
        }

        await recordAuditLog({
          actorId: req.user!.id,
          action: 'INTERVIEW_SCHEDULED_DIRECT',
          targetType: 'Interview',
          targetId: interview.id,
          requestId: req.requestId,
        });

        await dispatchNotification({
          userId: app.candidateId.toString(),
          eventKey: 'INTERVIEW_SCHEDULED',
          title: 'Interview Scheduled',
          message: `Your ${parsed.roundName} (${parsed.mode}) interview has been scheduled.`,
          type: 'interview',
          link: '/dashboard',
        });

        res.status(201).json({ success: true, message: 'Direct interview scheduled', data: interview });
        return;
      }

      // Managed recruitment interview
      const sub = await CandidateSubmission.findById(parsed.submissionId);
      if (!sub) {
        res.status(404).json({ success: false, message: 'Managed submission not found' });
        return;
      }

      const existingManagedInterview = await Interview.findOne({
        $or: [
          { submissionId: sub._id },
          { candidateId: sub.candidateId, requirementId: sub.requirementId },
        ],
        status: { $in: ['scheduled', 'rescheduled'] },
      }).lean();
      if (existingManagedInterview) {
        res.status(409).json({
          success: false,
          message:
            'An active interview is already scheduled for this candidate. Please reschedule or cancel the existing interview instead.',
        });
        return;
      }
      const interview = await Interview.create({
        hiringChannel: 'managed',
        submissionId: sub._id,
        candidateId: sub.candidateId,
        requirementId: sub.requirementId,
        clientId: sub.clientId,
        companyId: sub.companyId,
        scheduledAt: new Date(parsed.scheduledAt),
        mode: parsed.mode,
        venue: parsed.venue,
        meetingLink: parsed.meetingLink,
        interviewerName: parsed.interviewerName,
        status: 'scheduled',
        rounds: [
          {
            roundNumber: 1,
            roundName: parsed.roundName,
            scheduledAt: new Date(parsed.scheduledAt),
            mode: parsed.mode,
            venue: parsed.venue,
            meetingLink: parsed.meetingLink,
            interviewerName: parsed.interviewerName,
            status: 'scheduled',
            attendanceStatus: 'pending',
          },
        ],
      });

      if (sub.stage === 'submitted') {
        sub.stage = 'interview';
        sub.stageHistory.push({
          stage: 'interview',
          changedBy: req.user!.id as unknown as typeof sub.candidateId,
          changedAt: new Date(),
          reason: `Managed interview scheduled (${parsed.roundName})`,
        });
        await sub.save();
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'INTERVIEW_SCHEDULED_MANAGED',
        targetType: 'Interview',
        targetId: interview.id,
        requestId: req.requestId,
      });

      res.status(201).json({ success: true, message: 'Managed interview scheduled', data: interview });
    } catch (err) {
      next(err);
    }
  }
);

interviewsRouter.get(
  '/me',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const interviews = await Interview.find({ candidateId: req.user!.id })
        .populate('jobId', 'title location')
        .populate('companyId', 'name')
        .populate('clientId', 'companyName')
        .sort({ scheduledAt: 1 })
        .lean();
      res.json({ success: true, message: 'Interviews fetched', data: interviews });
    } catch (err) {
      next(err);
    }
  }
);

interviewsRouter.get(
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
        res.json({ success: true, message: 'Company interviews fetched', data: [] });
        return;
      }
      const filter: Record<string, unknown> = { companyId: req.user.companyId };
      if (authorizedBranches !== null) {
        const jobIds = await JobModel.find({
          companyId: req.user.companyId,
          branchId: { $in: authorizedBranches },
        }).distinct('_id');
        filter.jobId = { $in: jobIds };
      }
      const interviews = await Interview.find(filter)
        .populate('candidateId', 'fullName email phone')
        .populate('jobId', 'title branchId')
        .populate('requirementId', 'title')
        .sort({ scheduledAt: 1 })
        .lean();
      res.json({ success: true, message: 'Company interviews fetched', data: interviews });
    } catch (err) {
      next(err);
    }
  }
);

interviewsRouter.get(
  '/internal',
  authenticate,
  authorizeRoles(...INTERNAL_ROLES, 'super_admin'),
  async (_req, res, next) => {
    try {
      const interviews = await Interview.find()
        .populate('candidateId', 'fullName email')
        .populate('clientId', 'companyName')
        .populate('requirementId', 'title')
        .sort({ scheduledAt: 1 })
        .lean();
      res.json({ success: true, message: 'Internal interviews fetched', data: interviews });
    } catch (err) {
      next(err);
    }
  }
);

const updateUnifiedInterviewSchema = z.object({
  status: z.enum(['scheduled', 'completed', 'rescheduled', 'cancelled', 'not_attended']),
  scheduledAt: z.string().optional(),
  feedback: z.string().optional(),
  reason: z.string().optional(),
});

interviewsRouter.patch(
  '/:id',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = updateUnifiedInterviewSchema.parse(req.body);
      const interview = await Interview.findById(req.params.id);
      if (!interview) {
        res.status(404).json({ success: false, message: 'Interview not found' });
        return;
      }
      if (req.user!.companyId) {
        if (interview.companyId?.toString() !== req.user!.companyId) {
          res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
          return;
        }
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        if (authorizedBranches !== null && interview.applicationId) {
          const app = await ApplicationModel.findById(interview.applicationId).select('branchId').lean();
          if (!app?.branchId || !authorizedBranches.includes(app.branchId.toString())) {
            res.status(403).json({
              success: false,
              message: 'Forbidden: interview belongs to an unassigned branch',
            });
            return;
          }
        }
      }

      assertValidTransition(INTERVIEW_TRANSITIONS, interview.status, parsed.status, 'interview');

      interview.status = parsed.status;
      if (parsed.scheduledAt) interview.scheduledAt = new Date(parsed.scheduledAt);
      if (parsed.feedback) interview.feedback = parsed.feedback;
      if (interview.rounds.length > 0) {
        const lastRound = interview.rounds[interview.rounds.length - 1];
        lastRound.status = parsed.status;
        if (parsed.status === 'completed') lastRound.attendanceStatus = 'attended';
        if (parsed.status === 'not_attended') lastRound.attendanceStatus = 'not_attended';
      }
      await interview.save();

      if (interview.applicationId && (parsed.status === 'completed' || parsed.status === 'not_attended')) {
        const targetAppStatus = parsed.status === 'completed' ? 'interview_completed' : 'not_attended';
        await ApplicationModel.findByIdAndUpdate(interview.applicationId, {
          status: targetAppStatus,
          $push: {
            history: {
              status: targetAppStatus,
              changedBy: req.user!.id,
              changedAt: new Date(),
              reason: parsed.reason ?? `Interview marked ${parsed.status}`,
            },
          },
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: `INTERVIEW_${parsed.status.toUpperCase()}`,
        targetType: 'Interview',
        targetId: interview.id,
        requestId: req.requestId,
        reason: parsed.reason,
      });

      if (['rescheduled', 'cancelled'].includes(parsed.status)) {
        await dispatchNotification({
          userId: interview.candidateId.toString(),
          eventKey: `INTERVIEW_${parsed.status.toUpperCase()}`,
          title: `Interview ${parsed.status}`,
          message: `Your interview status is now ${parsed.status}.`,
          type: 'interview',
          link: '/dashboard',
        });
      }

      res.json({ success: true, message: 'Interview updated', data: interview });
    } catch (err) {
      next(err);
    }
  }
);

interviewsRouter.post(
  '/:id/remind',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const interview = await Interview.findById(req.params.id);
      if (!interview) {
        res.status(404).json({ success: false, message: 'Interview not found' });
        return;
      }
      if (req.user!.companyId) {
        if (interview.companyId?.toString() !== req.user!.companyId) {
          res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
          return;
        }
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        if (authorizedBranches !== null && interview.applicationId) {
          const app = await ApplicationModel.findById(interview.applicationId).select('branchId').lean();
          if (!app?.branchId || !authorizedBranches.includes(app.branchId.toString())) {
            res.status(403).json({
              success: false,
              message: 'Forbidden: interview belongs to an unassigned branch',
            });
            return;
          }
        }
      }

      await dispatchNotification({
        userId: interview.candidateId.toString(),
        eventKey: 'INTERVIEW_REMINDER',
        title: 'Upcoming Interview Reminder',
        message: `Reminder: You have an interview scheduled for ${interview.scheduledAt.toISOString()}.`,
        type: 'interview',
        link: '/dashboard',
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'INTERVIEW_REMINDER_SENT',
        targetType: 'Interview',
        targetId: interview.id,
        requestId: req.requestId,
      });

      res.json({ success: true, message: 'Interview reminder sent' });
    } catch (err) {
      next(err);
    }
  }
);

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  strengths: z.string().optional(),
  concerns: z.string().optional(),
  recommendation: z.enum(['proceed', 'hold', 'reject']),
  notes: z.string().min(3),
  outcomeStatus: z.enum(['selected', 'rejected', 'on_hold', 'interview_completed']).optional(),
});

interviewsRouter.post(
  '/:id/feedback',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = feedbackSchema.parse(req.body);
      const interview = await Interview.findById(req.params.id);
      if (!interview) {
        res.status(404).json({ success: false, message: 'Interview not found' });
        return;
      }
      if (req.user!.companyId) {
        if (interview.companyId?.toString() !== req.user!.companyId) {
          res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
          return;
        }
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        if (authorizedBranches !== null && interview.applicationId) {
          const app = await ApplicationModel.findById(interview.applicationId).select('branchId').lean();
          if (!app?.branchId || !authorizedBranches.includes(app.branchId.toString())) {
            res.status(403).json({
              success: false,
              message: 'Forbidden: interview belongs to an unassigned branch',
            });
            return;
          }
        }
      }

      interview.feedbacks.push({
        reviewerId: req.user!.id as unknown as typeof interview.candidateId,
        rating: parsed.rating,
        strengths: parsed.strengths,
        concerns: parsed.concerns,
        recommendation: parsed.recommendation,
        notes: parsed.notes,
        submittedAt: new Date(),
      });
      interview.feedback = parsed.notes;
      if (interview.status === 'scheduled' || interview.status === 'rescheduled') {
        interview.status = 'completed';
      }
      await interview.save();

      if (parsed.outcomeStatus && interview.applicationId) {
        await ApplicationModel.findByIdAndUpdate(interview.applicationId, {
          status: parsed.outcomeStatus,
          $push: {
            history: {
              status: parsed.outcomeStatus,
              changedBy: req.user!.id,
              changedAt: new Date(),
              reason: parsed.notes,
            },
          },
        });
      }
      if (parsed.outcomeStatus === 'selected' && interview.submissionId) {
        await CandidateSubmission.findByIdAndUpdate(interview.submissionId, {
          stage: 'selected',
          $push: {
            stageHistory: {
              stage: 'selected',
              changedBy: req.user!.id,
              changedAt: new Date(),
              reason: parsed.notes,
            },
          },
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'INTERVIEW_FEEDBACK_RECORDED',
        targetType: 'Interview',
        targetId: interview.id,
        requestId: req.requestId,
        afterSummary: { recommendation: parsed.recommendation, outcomeStatus: parsed.outcomeStatus },
      });

      res.status(201).json({ success: true, message: 'Interview feedback recorded', data: interview });
    } catch (err) {
      next(err);
    }
  }
);
