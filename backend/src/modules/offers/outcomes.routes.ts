import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { INTERNAL_ROLES } from '@essprout/permissions';
import { ApplicationModel } from '../../database/models/Application.js';
import { CandidateSubmission, ManagedClient } from '../../database/models/ManagedRecruitment.js';
import { OfferModel, PlacementModel } from '../../database/models/OfferPlacement.js';
import { EmployerInvoiceModel } from '../../database/models/Finance.js';
import {
  authenticate,
  authorizeRoles,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { dispatchNotification } from '../../services/notification.service.js';
import { getAuthorizedCompanyBranchIds } from '../../services/rbac.service.js';

export const offersRouter = Router();
export const placementsRouter = Router();

const createOfferSchema = z
  .object({
    applicationId: z.string().optional(),
    submissionId: z.string().optional(),
    offeredCTCINR: z.number().positive(),
    joiningDate: z.string().min(1),
    offerLetterS3Key: z.string().optional(),
    preJoiningMilestones: z.array(z.string()).default(['Document Verification', 'Joining Confirmation']),
  })
  .refine((v) => Boolean(v.applicationId || v.submissionId), {
    message: 'Either applicationId or submissionId is required',
  });

offersRouter.post(
  '/',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = createOfferSchema.parse(req.body);

      if (parsed.applicationId) {
        const existingOffer = await OfferModel.findOne({
          applicationId: parsed.applicationId,
          status: { $in: ['released', 'accepted'] },
        }).lean();
        if (existingOffer) {
          res.status(409).json({ success: false, message: 'An active offer already exists for this application' });
          return;
        }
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
              message: 'Forbidden: cannot release offer outside your assigned branch',
            });
            return;
          }
        }

        const offer = await OfferModel.create({
          hiringChannel: 'direct',
          applicationId: app._id,
          candidateId: app.candidateId,
          companyId: app.companyId,
          offeredCTCINR: parsed.offeredCTCINR,
          joiningDate: new Date(parsed.joiningDate),
          offerLetterS3Key: parsed.offerLetterS3Key,
          preJoiningMilestones: parsed.preJoiningMilestones,
          createdBy: req.user!.id,
        });

        const placement = await PlacementModel.create({
          offerId: offer._id,
          hiringChannel: 'direct',
          applicationId: app._id,
          candidateId: app.candidateId,
          companyId: app.companyId,
          status: 'pending_joining',
        });

        app.status = 'offer_released';
        app.history.push({
          status: 'offer_released',
          changedBy: req.user!.id as unknown as typeof app.candidateId,
          changedAt: new Date(),
          reason: 'Offer released',
        });
        await app.save();

        await recordAuditLog({
          actorId: req.user!.id,
          action: 'OFFER_RELEASED_DIRECT',
          targetType: 'Offer',
          targetId: offer.id,
          requestId: req.requestId,
        });

        await dispatchNotification({
          userId: app.candidateId.toString(),
          eventKey: 'OFFER_RELEASED',
          title: 'Offer Released',
          message: 'Congratulations! An offer has been released for your application.',
          type: 'offer',
        });

        res.status(201).json({ success: true, message: 'Direct offer released', data: { offer, placement } });
        return;
      }

      // Managed recruitment offer
      const existingManagedOffer = await OfferModel.findOne({
        submissionId: parsed.submissionId,
        status: { $in: ['released', 'accepted'] },
      }).lean();
      if (existingManagedOffer) {
        res.status(409).json({ success: false, message: 'An active offer already exists for this submission' });
        return;
      }
      const sub = await CandidateSubmission.findById(parsed.submissionId);
      if (!sub) {
        res.status(404).json({ success: false, message: 'Managed submission not found' });
        return;
      }

      const offer = await OfferModel.create({
        hiringChannel: 'managed',
        submissionId: sub._id,
        candidateId: sub.candidateId,
        clientId: sub.clientId,
        companyId: sub.companyId,
        offeredCTCINR: parsed.offeredCTCINR,
        joiningDate: new Date(parsed.joiningDate),
        offerLetterS3Key: parsed.offerLetterS3Key,
        preJoiningMilestones: parsed.preJoiningMilestones,
        createdBy: req.user!.id,
      });

      const placement = await PlacementModel.create({
        offerId: offer._id,
        hiringChannel: 'managed',
        submissionId: sub._id,
        candidateId: sub.candidateId,
        clientId: sub.clientId,
        companyId: sub.companyId,
        status: 'pending_joining',
      });

      sub.stage = 'offer';
      sub.stageHistory.push({
        stage: 'offer',
        changedBy: req.user!.id as unknown as typeof sub.candidateId,
        changedAt: new Date(),
        reason: 'Managed offer released',
      });
      await sub.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'OFFER_RELEASED_MANAGED',
        targetType: 'Offer',
        targetId: offer.id,
        requestId: req.requestId,
      });

      res.status(201).json({ success: true, message: 'Managed offer released', data: { offer, placement } });
    } catch (err) {
      next(err);
    }
  }
);

offersRouter.get(
  '/me',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const offers = await OfferModel.find({ candidateId: req.user!.id })
        .populate('companyId', 'name')
        .populate('clientId', 'companyName')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Candidate offers fetched', data: offers });
    } catch (err) {
      next(err);
    }
  }
);

offersRouter.get(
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
      const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
      if (authorizedBranches !== null && authorizedBranches.length === 0) {
        res.json({ success: true, message: 'Company offers fetched', data: [] });
        return;
      }
      const filter: Record<string, unknown> = { companyId: req.user!.companyId };
      if (authorizedBranches !== null) {
        const appIds = await ApplicationModel.find({
          companyId: req.user!.companyId,
          branchId: { $in: authorizedBranches },
        }).distinct('_id');
        filter.applicationId = { $in: appIds };
      }
      const offers = await OfferModel.find(filter)
        .populate('candidateId', 'fullName email')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Company offers fetched', data: offers });
    } catch (err) {
      next(err);
    }
  }
);

offersRouter.get(
  '/internal',
  authenticate,
  authorizeRoles(...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const canViewCompensation = [
        'super_admin',
        'admin',
        'hr_head',
        'placement_executive',
        'finance_user',
      ].includes(req.user!.role);

      const offers = await OfferModel.find()
        .select(canViewCompensation ? '' : '-offeredCTCINR')
        .populate('candidateId', 'fullName email')
        .populate('companyId', 'name')
        .populate('clientId', 'companyName')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Internal offers fetched', data: offers });
    } catch (err) {
      next(err);
    }
  }
);

const respondOfferSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
  note: z.string().optional(),
});

offersRouter.patch(
  '/:id/respond',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = respondOfferSchema.parse(req.body);
      const offer = await OfferModel.findOne({ _id: req.params.id, candidateId: req.user!.id });
      if (!offer) {
        res.status(404).json({ success: false, message: 'Offer not found' });
        return;
      }
      if (offer.status !== 'released') {
        res.status(400).json({ success: false, message: `Offer already ${offer.status}` });
        return;
      }

      offer.status = parsed.decision;
      offer.candidateResponseNote = parsed.note;
      offer.candidateRespondedAt = new Date();
      await offer.save();

      if (offer.applicationId) {
        const nextStatus = parsed.decision === 'accepted' ? 'offer_accepted' : 'rejected';
        await ApplicationModel.findByIdAndUpdate(offer.applicationId, {
          status: nextStatus,
          $push: {
            history: {
              status: nextStatus,
              changedBy: req.user!.id,
              changedAt: new Date(),
              reason: parsed.note ?? `Candidate ${parsed.decision} offer`,
            },
          },
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: `OFFER_${parsed.decision.toUpperCase()}`,
        targetType: 'Offer',
        targetId: offer.id,
        requestId: req.requestId,
      });

      res.json({ success: true, message: `Offer ${parsed.decision}`, data: offer });
    } catch (err) {
      next(err);
    }
  }
);

// --- Placements & Closure Gate ---
placementsRouter.get(
  '/',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const isCompanyScoped = Boolean(req.user!.companyId) && req.user!.role !== 'super_admin';
      const filter: Record<string, unknown> = isCompanyScoped
        ? { companyId: req.user!.companyId }
        : {};
      if (isCompanyScoped) {
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        if (authorizedBranches !== null) {
          if (authorizedBranches.length === 0) {
            res.json({ success: true, message: 'Placements fetched', data: [] });
            return;
          }
          const appIds = await ApplicationModel.find({
            companyId: req.user!.companyId,
            branchId: { $in: authorizedBranches },
          }).distinct('_id');
          filter.applicationId = { $in: appIds };
        }
      }
      const placements = await PlacementModel.find(filter)
        .populate('candidateId', 'fullName email')
        .populate('companyId', 'name')
        .populate('clientId', 'companyName')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Placements fetched', data: placements });
    } catch (err) {
      next(err);
    }
  }
);

placementsRouter.patch(
  '/:id/confirm-joining',
  authenticate,
  authorizeRoles('candidate', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const placement = await PlacementModel.findById(req.params.id);
      if (!placement) {
        res.status(404).json({ success: false, message: 'Placement not found' });
        return;
      }
      if (req.user!.role === 'candidate' && placement.candidateId.toString() !== req.user!.id) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }

      placement.joiningConfirmedByCandidate = true;
      placement.joiningConfirmedAt = new Date();
      await placement.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'PLACEMENT_JOINING_CONFIRMED',
        targetType: 'Placement',
        targetId: placement.id,
        requestId: req.requestId,
      });

      res.json({ success: true, message: 'Joining confirmed', data: placement });
    } catch (err) {
      next(err);
    }
  }
);

const verifyJoiningSchema = z.object({
  evidence: z.string().min(3, 'Employer verification evidence is required'),
});

placementsRouter.patch(
  '/:id/verify-joining',
  authenticate,
  authorizeRoles(
    'company_owner',
    'employer_hr',
    'recruitment_manager',
    'super_admin',
    'hr_head',
    'hr_operations_manager',
    'placement_executive'
  ),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = verifyJoiningSchema.parse(req.body);
      const placement = await PlacementModel.findById(req.params.id);
      if (!placement) {
        res.status(404).json({ success: false, message: 'Placement not found' });
        return;
      }
      if (req.user!.companyId && req.user!.role !== 'super_admin') {
        if (placement.companyId?.toString() !== req.user!.companyId) {
          res.status(403).json({ success: false, message: 'Forbidden: company scope mismatch' });
          return;
        }
        const authorizedBranches = await getAuthorizedCompanyBranchIds(req.user!);
        if (authorizedBranches !== null && placement.applicationId) {
          const app = await ApplicationModel.findById(placement.applicationId).select('branchId').lean();
          if (!app?.branchId || !authorizedBranches.includes(app.branchId.toString())) {
            res.status(403).json({
              success: false,
              message: 'Forbidden: placement belongs to an unassigned branch',
            });
            return;
          }
        }
      }

      placement.employerVerificationEvidence = parsed.evidence;
      placement.employerVerifiedBy = req.user!.id as unknown as typeof placement.candidateId;
      placement.employerVerifiedAt = new Date();
      placement.status = 'joined_verified';

      if (placement.hiringChannel === 'managed') {
        placement.financeBillingTriggered = true;
        const existingInvoice = await EmployerInvoiceModel.findOne({
          placementId: placement._id,
        }).lean();

        if (!existingInvoice && placement.companyId) {
          const [offer, client] = await Promise.all([
            OfferModel.findById(placement.offerId).lean(),
            placement.clientId ? ManagedClient.findById(placement.clientId).lean() : Promise.resolve(null),
          ]);
          const feePct = client?.feePercentage ?? 8.33;
          const baseFeeINR = Math.round(((offer?.offeredCTCINR ?? 600000) * feePct) / 100);
          const gstINR = Math.round(baseFeeINR * 0.18);
          await EmployerInvoiceModel.create({
            invoiceNumber: `INV-${Date.now()}-${crypto.randomInt(100, 999)}`,
            companyId: placement.companyId,
            placementId: placement._id,
            billingType: 'placement_fee',
            subtotalINR: baseFeeINR,
            gstINR,
            totalINR: baseFeeINR + gstINR,
            dueDate: new Date(Date.now() + 30 * 86400000),
            status: 'Issued',
            lines: [
              {
                description: `Managed placement fee (${feePct}% of CTC)`,
                quantity: 1,
                unitPriceINR: baseFeeINR,
                amountINR: baseFeeINR,
              },
            ],
            approvedTriggerBy: req.user!.id,
          });
        }

        await recordAuditLog({
          actorId: req.user!.id,
          action: 'FINANCE_BILLING_TRIGGERED',
          targetType: 'Placement',
          targetId: placement.id,
          requestId: req.requestId,
          afterSummary: { hiringChannel: 'managed', evidence: parsed.evidence },
        });
      }

      await placement.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'PLACEMENT_JOINING_VERIFIED',
        targetType: 'Placement',
        targetId: placement.id,
        requestId: req.requestId,
      });

      res.json({ success: true, message: 'Employer joining verification recorded', data: placement });
    } catch (err) {
      next(err);
    }
  }
);

placementsRouter.patch(
  '/:id/close',
  authenticate,
  authorizeRoles('company_owner', 'employer_hr', ...INTERNAL_ROLES, 'super_admin'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const placement = await PlacementModel.findById(req.params.id);
      if (!placement) {
        res.status(404).json({ success: false, message: 'Placement not found' });
        return;
      }

      // Enforce Placement Closure Rule: requires both joining confirmation AND employer verification evidence
      if (
        !placement.joiningConfirmedByCandidate ||
        !placement.employerVerificationEvidence ||
        !placement.employerVerifiedAt
      ) {
        res.status(400).json({
          success: false,
          message:
            'Placement cannot be closed until candidate joining confirmation and authorized employer verification evidence are recorded',
        });
        return;
      }

      placement.status = 'closed';
      placement.closedAt = new Date();
      placement.closedBy = req.user!.id as unknown as typeof placement.candidateId;
      await placement.save();

      if (placement.applicationId) {
        await ApplicationModel.findByIdAndUpdate(placement.applicationId, {
          status: 'joined',
          $push: {
            history: {
              status: 'joined',
              changedBy: req.user!.id,
              changedAt: new Date(),
              reason: 'Placement closed after verified joining',
            },
          },
        });
      }
      if (placement.submissionId) {
        await CandidateSubmission.findByIdAndUpdate(placement.submissionId, {
          stage: 'joined',
          $push: {
            stageHistory: {
              stage: 'joined',
              changedBy: req.user!.id,
              changedAt: new Date(),
              reason: 'Managed placement closed after verified joining',
            },
          },
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'PLACEMENT_CLOSED',
        targetType: 'Placement',
        targetId: placement.id,
        requestId: req.requestId,
      });

      res.json({ success: true, message: 'Placement closed successfully', data: placement });
    } catch (err) {
      next(err);
    }
  }
);
