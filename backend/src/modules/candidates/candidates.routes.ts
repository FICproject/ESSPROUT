import { Router } from 'express';
import { z } from 'zod';
import {
  candidateProfileUpdateSchema,
  privacyRequestSchema,
  privacySettingsSchema,
  supportTicketSchema,
} from '@essprout/schemas';
import { CandidateProfile, type ICandidateProfile } from '../../database/models/CandidateProfile.js';
import {
  NotificationModel,
  PrivacyRequestModel,
  SupportTicketModel,
} from '../../database/models/CandidateExtras.js';
import { DuplicateFlagModel } from '../../database/models/DuplicateFlag.js';
import { PlacementOffer } from '../../database/models/ManagedRecruitment.js';
import { UserModel } from '../../database/models/User.js';
import { JobModel } from '../../database/models/Job.js';
import {
  authenticate,
  authorizeRoles,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { createSignedObjectUrl } from '../../services/storage.service.js';

export const candidatesRouter = Router();

export function calculateProfileCompleteness(profile: Partial<ICandidateProfile>): {
  percentage: number;
  missingFields: string[];
} {
  const checks: Array<{ label: string; present: boolean }> = [
    { label: 'Headline', present: Boolean(profile.headline?.trim()) },
    { label: 'Skills', present: (profile.skills?.length ?? 0) > 0 },
    { label: 'Qualification', present: Boolean(profile.qualification?.trim()) },
    { label: 'Preferred Locations', present: (profile.preferredLocations?.length ?? 0) > 0 },
    { label: 'Current City', present: Boolean(profile.currentCity?.trim()) },
    { label: 'Education History', present: (profile.education?.length ?? 0) > 0 },
    { label: 'Work Experience', present: (profile.experience?.length ?? 0) > 0 },
    {
      label: 'Primary Resume',
      present: Boolean(profile.resumeS3Key || (profile.resumes?.length ?? 0) > 0),
    },
  ];
  const completed = checks.filter((c) => c.present).length;
  const missingFields = checks.filter((c) => !c.present).map((c) => c.label);
  return {
    percentage: Math.round((completed / checks.length) * 100),
    missingFields,
  };
}

async function flagPotentialDuplicates(userId: string): Promise<void> {
  const user = await UserModel.findById(userId).lean();
  if (!user || !user.phone) return;
  const matches = await UserModel.find({
    _id: { $ne: user._id },
    role: 'candidate',
    phone: user.phone,
    isDeleted: false,
  })
    .select('_id')
    .lean();

  for (const m of matches) {
    await DuplicateFlagModel.updateOne(
      { primaryCandidateId: m._id, matchedCandidateId: user._id },
      {
        $setOnInsert: {
          primaryCandidateId: m._id,
          matchedCandidateId: user._id,
          matchReason: `Shared Indian mobile ${user.phone}`,
          confidence: 'high',
          status: 'pending_review',
        },
      },
      { upsert: true }
    );
  }
}

candidatesRouter.get(
  '/me',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      let profile = await CandidateProfile.findOne({ userId: req.user!.id });
      if (!profile) {
        profile = await CandidateProfile.create({
          userId: req.user!.id,
          skills: [],
          preferredLocations: [],
        });
      }
      const completeness = calculateProfileCompleteness(profile);
      res.json({
        success: true,
        message: 'Candidate profile fetched',
        data: { ...profile.toObject(), completeness },
      });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/resumes/:version/download',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const profile = await CandidateProfile.findOne({ userId: req.user!.id }).lean();
      const versionNum = Number(req.params.version);
      const resume = profile?.resumes?.find((r) => r.version === versionNum);
      if (!resume) {
        res.status(404).json({ success: false, message: 'Resume version not found' });
        return;
      }
      const signed = createSignedObjectUrl(resume.s3Key, 'GET', 300);
      res.json({ success: true, message: 'Signed resume URL generated', data: signed });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/recommended-jobs',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const profile = await CandidateProfile.findOne({ userId: req.user!.id }).lean();
      const orClauses: Record<string, unknown>[] = [];
      if (profile?.skills?.length) {
        orClauses.push({ skills: { $in: profile.skills } });
      }
      if (profile?.preferredLocations?.length) {
        orClauses.push({ location: { $in: profile.preferredLocations } });
      }
      const filter: Record<string, unknown> = { status: 'published', isDeleted: false };
      if (orClauses.length > 0) filter.$or = orClauses;

      let jobs = await JobModel.find(filter)
        .populate('companyId', 'name logoUrl location')
        .sort({ isFeatured: -1, createdAt: -1 })
        .limit(10)
        .lean();

      if (jobs.length === 0) {
        jobs = await JobModel.find({ status: 'published', isDeleted: false })
          .populate('companyId', 'name logoUrl location')
          .sort({ createdAt: -1 })
          .limit(10)
          .lean();
      }
      res.json({ success: true, message: 'Recommended jobs fetched', data: jobs });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.put(
  '/me',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = candidateProfileUpdateSchema.parse(req.body);
      const before = await CandidateProfile.findOne({ userId: req.user!.id }).lean();

      const updatePayload: Record<string, unknown> = { ...parsed };
      if (parsed.experience) {
        updatePayload.experience = parsed.experience.map((exp) => ({
          ...exp,
          startDate: new Date(exp.startDate),
          endDate: exp.endDate ? new Date(exp.endDate) : undefined,
        }));
      }

      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.user!.id },
        updatePayload,
        { new: true, upsert: true }
      );

      await flagPotentialDuplicates(req.user!.id);

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CANDIDATE_PROFILE_UPDATED',
        targetType: 'CandidateProfile',
        targetId: profile.id,
        requestId: req.requestId,
        beforeSummary: before ? { skillsCount: before.skills.length, currentCity: before.currentCity } : undefined,
        afterSummary: { skillsCount: profile.skills.length, currentCity: profile.currentCity },
      });

      const completeness = calculateProfileCompleteness(profile);
      res.json({
        success: true,
        message: 'Candidate profile updated',
        data: { ...profile.toObject(), completeness },
      });
    } catch (err) {
      next(err);
    }
  }
);

const addResumeSchema = z.object({
  s3Key: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string().default('application/pdf'),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024).default(1024),
});

candidatesRouter.post(
  '/me/resumes',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = addResumeSchema.parse(req.body);
      const profile =
        (await CandidateProfile.findOne({ userId: req.user!.id })) ??
        (await CandidateProfile.create({ userId: req.user!.id, skills: [], preferredLocations: [] }));

      const nextVersion = (profile.resumes?.length ?? 0) + 1;
      for (const r of profile.resumes) {
        r.isPrimary = false;
      }
      profile.resumes.push({
        version: nextVersion,
        s3Key: parsed.s3Key,
        fileName: parsed.fileName,
        mimeType: parsed.mimeType,
        sizeBytes: parsed.sizeBytes,
        isPrimary: true,
        uploadedAt: new Date(),
      });
      profile.resumeS3Key = parsed.s3Key;
      await profile.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CANDIDATE_RESUME_UPLOADED',
        targetType: 'CandidateProfile',
        targetId: profile.id,
        requestId: req.requestId,
        afterSummary: { version: nextVersion, fileName: parsed.fileName },
      });

      const completeness = calculateProfileCompleteness(profile);
      res.status(201).json({
        success: true,
        message: `Resume v${nextVersion} saved`,
        data: { ...profile.toObject(), completeness },
      });
    } catch (err) {
      next(err);
    }
  }
);

const addDocumentSchema = z.object({
  category: z.enum(['photo', 'certificate', 'id_proof', 'other']),
  title: z.string().min(1),
  s3Key: z.string().min(1),
});

candidatesRouter.post(
  '/me/documents',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = addDocumentSchema.parse(req.body);
      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.user!.id },
        { $push: { documents: { ...parsed, uploadedAt: new Date() } } },
        { new: true, upsert: true }
      );
      res.status(201).json({ success: true, message: 'Document added', data: profile.documents });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/saved-jobs',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const profile = await CandidateProfile.findOne({ userId: req.user!.id })
        .populate({
          path: 'savedJobs',
          match: { status: 'published', isDeleted: false },
          populate: { path: 'companyId', select: 'name logoUrl' },
        })
        .lean();
      res.json({
        success: true,
        message: 'Saved jobs fetched',
        data: profile?.savedJobs ?? [],
      });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.post(
  '/me/saved-jobs/:jobId',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const job = await JobModel.findOne({
        _id: req.params.jobId,
        status: 'published',
        isDeleted: false,
      });
      if (!job) {
        res.status(404).json({ success: false, message: 'Published job not found' });
        return;
      }
      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.user!.id },
        { $addToSet: { savedJobs: job._id } },
        { new: true, upsert: true }
      );
      res.json({ success: true, message: 'Job saved', data: profile.savedJobs });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.delete(
  '/me/saved-jobs/:jobId',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.user!.id },
        { $pull: { savedJobs: req.params.jobId } },
        { new: true }
      );
      res.json({ success: true, message: 'Job removed from saved list', data: profile?.savedJobs ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/offers',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const offers = await PlacementOffer.find({ candidateId: req.user!.id })
        .populate('clientId', 'companyName location')
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Offers fetched', data: offers });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/notifications',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const notifications = await NotificationModel.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      res.json({ success: true, message: 'Notifications fetched', data: notifications });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.patch(
  '/me/notifications/:id/read',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const item = await NotificationModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.user!.id },
        { isRead: true },
        { new: true }
      );
      res.json({ success: true, message: 'Notification marked read', data: item });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/support-tickets',
  authenticate,
  authorizeRoles('candidate'),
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

candidatesRouter.post(
  '/me/support-tickets',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = supportTicketSchema.parse(req.body);
      const ticketId = `SUP-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const ticket = await SupportTicketModel.create({
        ticketId,
        userId: req.user!.id,
        userRole: req.user!.role,
        ...parsed,
      });
      res.status(201).json({ success: true, message: 'Support ticket created', data: ticket });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.put(
  '/me/privacy',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = privacySettingsSchema.parse(req.body);
      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.user!.id },
        {
          privacySettings: {
            ...parsed,
            updatedAt: new Date(),
          },
        },
        { new: true, upsert: true }
      );

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CANDIDATE_PRIVACY_UPDATED',
        targetType: 'CandidateProfile',
        targetId: profile.id,
        requestId: req.requestId,
        afterSummary: parsed,
      });

      res.json({
        success: true,
        message: 'Privacy settings updated',
        data: profile.privacySettings,
      });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.get(
  '/me/privacy-requests',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const requests = await PrivacyRequestModel.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .lean();
      res.json({ success: true, message: 'Privacy requests fetched', data: requests });
    } catch (err) {
      next(err);
    }
  }
);

candidatesRouter.post(
  '/me/privacy-requests',
  authenticate,
  authorizeRoles('candidate'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = privacyRequestSchema.parse(req.body);
      const pr = await PrivacyRequestModel.create({
        userId: req.user!.id,
        ...parsed,
      });
      await recordAuditLog({
        actorId: req.user!.id,
        action: `PRIVACY_REQUEST_${parsed.requestType.toUpperCase()}`,
        targetType: 'PrivacyRequest',
        targetId: pr.id,
        requestId: req.requestId,
      });
      res.status(201).json({ success: true, message: 'Privacy request submitted', data: pr });
    } catch (err) {
      next(err);
    }
  }
);
