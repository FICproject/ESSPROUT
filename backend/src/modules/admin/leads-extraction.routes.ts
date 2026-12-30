import { Router } from 'express';
import { z } from 'zod';
import {
  CandidateLeadModel,
  HrLeadPermissionModel,
  LeadExtractionHistoryModel,
  LeadExtractionRequestModel,
  LeadMatchingConfigModel,
} from '../../database/models/CandidateLead.js';
import { Subscription } from '../../database/models/Subscription.js';
import { UserModel } from '../../database/models/User.js';
import { authenticate, type AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import {
  getOrCreateMatchingConfig,
  runLeadMatchingEngine,
} from '../../services/lead-matching.service.js';
import { dispatchNotification } from '../../services/notification.service.js';

export const leadsExtractionRouter = Router();

leadsExtractionRouter.use(authenticate);

function getUserCompanyId(req: AuthenticatedRequest): string | undefined {
  return (req.user as { companyId?: string } | undefined)?.companyId;
}

async function getActiveLeadSubscription(companyId?: string, userId?: string) {
  const now = new Date();
  const query: Record<string, unknown> = {
    status: 'active',
    paymentStatus: 'paid',
    endsAt: { $gte: now },
  };
  if (companyId) {
    query.companyId = companyId;
  } else if (userId) {
    query.userId = userId;
  }
  const sub = await Subscription.findOne(query).sort({ endsAt: -1 });
  return sub;
}

leadsExtractionRouter.get('/usage', async (req: AuthenticatedRequest, res, next) => {
  try {
    const companyId = getUserCompanyId(req);
    const sub = await getActiveLeadSubscription(companyId, req.user?.id);
    if (!sub) {
      res.json({
        success: true,
        message: 'No active lead subscription',
        data: {
          hasActivePlan: false,
          planName: null,
          purchasedLeads: 0,
          usedLeads: 0,
          remainingLeads: 0,
          endsAt: null,
          canExtract: false,
        },
      });
      return;
    }

    const purchasedLeads = Number(sub.credits?.leadTotal ?? 0);
    const usedLeads = Number(sub.credits?.leadUsed ?? 0);
    const remainingLeads = Math.max(0, purchasedLeads - usedLeads);

    let canExtract = remainingLeads > 0;
    if (String(req.user?.role) === 'hr_employee' && companyId) {
      const perm = await HrLeadPermissionModel.findOne({ companyId }).lean();
      canExtract = Boolean(perm?.allowHrEmployeesToExtract) && remainingLeads > 0;
    }

    res.json({
      success: true,
      message: 'Lead usage fetched',
      data: {
        hasActivePlan: true,
        subscriptionId: sub._id,
        planName: sub.planSnapshot?.name || sub.planCode,
        purchasedLeads,
        usedLeads,
        remainingLeads,
        endsAt: sub.endsAt,
        canExtract,
      },
    });
  } catch (err) {
    next(err);
  }
});

const filterSchema = z.object({
  minAge: z.number().optional(),
  maxAge: z.number().optional(),
  gender: z.string().optional(),
  skills: z.array(z.string()).optional(),
  qualifications: z.array(z.string()).optional(),
  specialization: z.string().optional(),
  specializationMandatory: z.boolean().optional(),
  minExperience: z.number().optional(),
  maxExperience: z.number().optional(),
  currentJobRole: z.string().optional(),
  currentJobRoleMandatory: z.boolean().optional(),
  preferredRole: z.string().optional(),
  locations: z.array(z.string()).optional(),
  preferredIndustry: z.string().optional(),
  employmentType: z.string().optional(),
  languagesKnown: z.array(z.string()).optional(),
});

leadsExtractionRouter.post('/filter', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = filterSchema.parse(req.body);
    if (parsed.specializationMandatory && !parsed.specialization?.trim()) {
      res.status(400).json({ success: false, message: 'Specialization / Stream is mandatory.' });
      return;
    }
    if (parsed.currentJobRoleMandatory && !parsed.currentJobRole?.trim()) {
      res.status(400).json({ success: false, message: 'Current Job Role is mandatory.' });
      return;
    }

    const companyId = getUserCompanyId(req);
    const sub = await getActiveLeadSubscription(companyId, req.user?.id);
    if (!sub) {
      res.status(403).json({
        success: false,
        message: 'Active Lead Access plan required. Please visit the pricing page.',
      });
      return;
    }

    const remaining = Math.max(
      0,
      Number(sub.credits?.leadTotal ?? 0) - Number(sub.credits?.leadUsed ?? 0)
    );
    if (remaining === 0) {
      res.json({
        success: true,
        message: 'No remaining lead credits',
        data: { totalMatching: 0, remainingLeads: 0, leads: [] },
      });
      return;
    }

    const query: Record<string, unknown> = {
      isActive: true,
      approvalStatus: 'approved',
    };
    if (parsed.minAge !== undefined || parsed.maxAge !== undefined) {
      const ageFilter: Record<string, number> = {};
      if (parsed.minAge !== undefined) ageFilter.$gte = parsed.minAge;
      if (parsed.maxAge !== undefined) ageFilter.$lte = parsed.maxAge;
      query.age = ageFilter;
    }
    if (parsed.gender?.trim()) {
      query.gender = new RegExp(`^${parsed.gender.trim()}$`, 'i');
    }
    if (parsed.skills && parsed.skills.length > 0) {
      query.skills = { $in: parsed.skills.map((s) => new RegExp(s.trim(), 'i')) };
    }
    if (parsed.qualifications && parsed.qualifications.length > 0) {
      query.qualification = { $in: parsed.qualifications.map((q) => new RegExp(q.trim(), 'i')) };
    }
    if (parsed.specialization?.trim()) {
      query.specialization = new RegExp(parsed.specialization.trim(), 'i');
    }
    if (parsed.minExperience !== undefined || parsed.maxExperience !== undefined) {
      const expFilter: Record<string, number> = {};
      if (parsed.minExperience !== undefined) expFilter.$gte = parsed.minExperience;
      if (parsed.maxExperience !== undefined) expFilter.$lte = parsed.maxExperience;
      query.experienceYears = expFilter;
    }
    if (parsed.currentJobRole?.trim()) {
      query.designation = new RegExp(parsed.currentJobRole.trim(), 'i');
    }
    if (parsed.preferredRole?.trim()) {
      query.preferredRole = new RegExp(parsed.preferredRole.trim(), 'i');
    }
    if (parsed.locations && parsed.locations.length > 0) {
      query.location = { $in: parsed.locations.map((l) => new RegExp(l.trim(), 'i')) };
    }
    if (parsed.preferredIndustry?.trim()) {
      query.preferredIndustry = new RegExp(parsed.preferredIndustry.trim(), 'i');
    }
    if (parsed.employmentType?.trim()) {
      query.employmentType = new RegExp(parsed.employmentType.trim(), 'i');
    }
    if (parsed.languagesKnown && parsed.languagesKnown.length > 0) {
      query.languagesKnown = { $in: parsed.languagesKnown.map((l) => new RegExp(l.trim(), 'i')) };
    }
    if (companyId) {
      query['accessedByCompanies.companyId'] = { $ne: companyId };
    }

    const totalMatching = await CandidateLeadModel.countDocuments(query);
    // Enforce strict remaining-entitlement visibility cap at the backend
    const leads = await CandidateLeadModel.find(query)
      .select(
        'fullName age gender qualification specialization skills experienceYears designation preferredRole location preferredLocation category'
      )
      .limit(remaining)
      .lean();

    res.json({
      success: true,
      message: 'Matching leads fetched',
      data: { totalMatching, remainingLeads: remaining, leads },
    });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.post('/extract', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z.object({ leadIds: z.array(z.string().min(1)).min(1) }).parse(req.body);
    const companyId = getUserCompanyId(req);
    if (!companyId) {
      res.status(400).json({ success: false, message: 'Company context is required.' });
      return;
    }

    if (String(req.user?.role) === 'hr_employee') {
      const perm = await HrLeadPermissionModel.findOne({ companyId }).lean();
      if (!perm?.allowHrEmployeesToExtract) {
        res.status(403).json({
          success: false,
          message: 'Lead extraction is disabled for HR employees by your HR Manager.',
        });
        return;
      }
    }

    const sub = await getActiveLeadSubscription(companyId, req.user?.id);
    if (!sub) {
      res.status(403).json({ success: false, message: 'No active Lead Access subscription.' });
      return;
    }

    const remaining = Math.max(
      0,
      Number(sub.credits?.leadTotal ?? 0) - Number(sub.credits?.leadUsed ?? 0)
    );

    const uniqueIds = Array.from(new Set(parsed.leadIds));
    const leads = await CandidateLeadModel.find({
      _id: { $in: uniqueIds },
      isActive: true,
      approvalStatus: 'approved',
    });

    const newLeads = leads.filter(
      (lead) => !lead.accessedByCompanies.some((entry) => String(entry.companyId) === companyId)
    );

    if (newLeads.length > remaining) {
      res.status(400).json({
        success: false,
        message: `Insufficient lead credits. Requested ${newLeads.length} new lead(s), remaining balance is ${remaining}.`,
      });
      return;
    }

    if (newLeads.length > 0) {
      sub.credits.leadUsed = Number(sub.credits.leadUsed ?? 0) + newLeads.length;
      sub.markModified('credits');
      await sub.save();

      await CandidateLeadModel.updateMany(
        { _id: { $in: newLeads.map((l) => l._id) } },
        { $push: { accessedByCompanies: { companyId, accessedAt: new Date() } } }
      );
    }

    const remainingAfter = Math.max(
      0,
      Number(sub.credits?.leadTotal ?? 0) - Number(sub.credits?.leadUsed ?? 0)
    );

    const history = await LeadExtractionHistoryModel.create({
      employerId: sub.userId,
      companyId,
      subscriptionId: sub._id,
      extractedLeadIds: leads.map((l) => l._id),
      count: newLeads.length,
      remainingBalanceAfter: remainingAfter,
      status: 'completed',
      extractedByUserId: req.user!.id,
      extractedByRole: req.user!.role,
    });

    res.json({
      success: true,
      message: `Extracted ${leads.length} lead(s) (${newLeads.length} credit(s) used).`,
      data: {
        extractedLeads: leads,
        creditsUsed: newLeads.length,
        remainingLeads: remainingAfter,
        historyId: history._id,
      },
    });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.get('/history', async (req: AuthenticatedRequest, res, next) => {
  try {
    const companyId = getUserCompanyId(req);
    const isAdmin = req.user?.role === 'super_admin' || req.user?.role === 'admin';
    const filter = isAdmin ? {} : companyId ? { companyId } : { extractedByUserId: req.user?.id };
    const items = await LeadExtractionHistoryModel.find(filter)
      .populate('extractedByUserId', 'fullName email role')
      .populate('companyId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Lead extraction history fetched', data: items });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.get('/permissions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const companyId = getUserCompanyId(req);
    if (!companyId) {
      res.json({ success: true, data: { allowHrEmployeesToExtract: false } });
      return;
    }
    const perm = await HrLeadPermissionModel.findOne({ companyId }).lean();
    res.json({
      success: true,
      data: { allowHrEmployeesToExtract: Boolean(perm?.allowHrEmployeesToExtract) },
    });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.patch('/permissions', async (req: AuthenticatedRequest, res, next) => {
  try {
    const companyId = getUserCompanyId(req);
    if (!companyId) {
      res.status(400).json({ success: false, message: 'Company context is required.' });
      return;
    }
    const parsed = z.object({ allowHrEmployeesToExtract: z.boolean() }).parse(req.body);
    const perm = await HrLeadPermissionModel.findOneAndUpdate(
      { companyId },
      {
        allowHrEmployeesToExtract: parsed.allowHrEmployeesToExtract,
        updatedByManagerId: req.user!.id,
      },
      { upsert: true, new: true }
    );
    res.json({
      success: true,
      message: `HR employee lead extraction ${parsed.allowHrEmployeesToExtract ? 'enabled' : 'disabled'}.`,
      data: perm,
    });
  } catch (err) {
    next(err);
  }
});

function isAdminUser(req: AuthenticatedRequest): boolean {
  const role = String(req.user?.role ?? '');
  return role === 'super_admin' || role === 'admin';
}

function maskLeadPii(lead: Record<string, unknown>, canViewContacts: boolean) {
  if (canViewContacts) return lead;
  const { email, phone, alternativePhone, resumeKey, ...safe } = lead;
  return safe;
}

const configUpdateSchema = z.object({
  matchedThreshold: z.number().min(1).max(100).optional(),
  almostMatchedThreshold: z.number().min(0).max(99).optional(),
  weights: z
    .object({
      skills: z.number().min(0).max(100),
      experience: z.number().min(0).max(100),
      designation: z.number().min(0).max(100),
      industry: z.number().min(0).max(100),
      location: z.number().min(0).max(100),
      education: z.number().min(0).max(100),
    })
    .partial()
    .optional(),
  enabledCriteria: z
    .object({
      skills: z.boolean(),
      experience: z.boolean(),
      designation: z.boolean(),
      industry: z.boolean(),
      location: z.boolean(),
      education: z.boolean(),
    })
    .partial()
    .optional(),
  maxResultsPerRequest: z.number().min(1).max(500).optional(),
  requireAdminReview: z.boolean().optional(),
});

leadsExtractionRouter.get('/config', async (_req: AuthenticatedRequest, res, next) => {
  try {
    const config = await getOrCreateMatchingConfig();
    res.json({ success: true, message: 'Matching configuration fetched', data: config });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.patch('/config', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!isAdminUser(req)) {
      res.status(403).json({ success: false, message: 'Admin access required.' });
      return;
    }
    const parsed = configUpdateSchema.parse(req.body);
    const config = await getOrCreateMatchingConfig();

    const nextMatched = parsed.matchedThreshold ?? config.matchedThreshold;
    const nextAlmost = parsed.almostMatchedThreshold ?? config.almostMatchedThreshold;
    if (nextAlmost >= nextMatched) {
      res.status(400).json({
        success: false,
        message: 'Almost-matched threshold must be lower than matched threshold.',
      });
      return;
    }

    if (parsed.matchedThreshold !== undefined) config.matchedThreshold = parsed.matchedThreshold;
    if (parsed.almostMatchedThreshold !== undefined)
      config.almostMatchedThreshold = parsed.almostMatchedThreshold;
    if (parsed.weights) {
      config.weights = { ...config.weights, ...parsed.weights };
      config.markModified('weights');
    }
    if (parsed.enabledCriteria) {
      config.enabledCriteria = { ...config.enabledCriteria, ...parsed.enabledCriteria };
      config.markModified('enabledCriteria');
    }
    if (parsed.maxResultsPerRequest !== undefined)
      config.maxResultsPerRequest = parsed.maxResultsPerRequest;
    if (parsed.requireAdminReview !== undefined)
      config.requireAdminReview = parsed.requireAdminReview;
    config.updatedBy = req.user!.id as unknown as typeof config.updatedBy;

    await config.save();
    res.json({ success: true, message: 'Matching configuration updated', data: config });
  } catch (err) {
    next(err);
  }
});

const extractionRequestSchema = z.object({
  jobRole: z.string().trim().optional(),
  skills: z.array(z.string().trim()).default([]),
  industry: z.string().trim().optional(),
  minExperience: z.number().min(0).optional(),
  maxExperience: z.number().min(0).optional(),
  location: z.string().trim().optional(),
  education: z.string().trim().optional(),
  employmentType: z.string().trim().optional(),
  minSalary: z.number().min(0).optional(),
  maxSalary: z.number().min(0).optional(),
  leadsRequired: z.number().min(1).max(500).optional(),
  additionalRequirements: z.string().trim().optional(),
});

leadsExtractionRouter.post('/requests', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = extractionRequestSchema.parse(req.body);
    const hasCriterion = Boolean(
      parsed.jobRole ||
        parsed.skills.length > 0 ||
        parsed.industry ||
        parsed.location ||
        parsed.education ||
        parsed.minExperience !== undefined ||
        parsed.maxExperience !== undefined
    );
    if (!hasCriterion) {
      res.status(400).json({
        success: false,
        message: 'Please provide at least one requirement (e.g., job role, skills, location, or experience).',
      });
      return;
    }

    const companyId = getUserCompanyId(req);
    const sub = await getActiveLeadSubscription(companyId, req.user?.id);
    if (!sub) {
      res.status(403).json({
        success: false,
        message: 'An active eligible Lead Access / Candidate Access plan is required to submit lead extraction requests.',
      });
      return;
    }

    const config = await getOrCreateMatchingConfig();

    const doc = await LeadExtractionRequestModel.create({
      employerId: req.user!.id,
      companyId: companyId || undefined,
      subscriptionId: sub._id,
      requirements: parsed,
      status: 'processing',
      requiresAdminReview: config.requireAdminReview,
    });

    // Notify admins of new request
    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] } })
      .select('_id')
      .lean();
    for (const admin of admins) {
      dispatchNotification({
        userId: String(admin._id),
        eventKey: 'lead_extraction_submitted_admin',
        title: 'New Lead Extraction Request',
        message: `An employer submitted a lead extraction request for "${parsed.jobRole || parsed.skills.join(', ') || 'Candidates'}".`,
        type: 'system',
        link: '/lead-extraction',
      }).catch(() => undefined);
    }

    // Notify employer that request was submitted
    dispatchNotification({
      userId: String(req.user!.id),
      eventKey: 'lead_extraction_submitted',
      title: 'Lead Extraction Request Submitted',
      message: `Your lead request for "${parsed.jobRole || parsed.skills.join(', ') || 'Candidates'}" is being processed.`,
      type: 'system',
      link: '/lead-extraction',
    }).catch(() => undefined);

    try {
      const result = await runLeadMatchingEngine(parsed);
      doc.matchedLeads = result.matchedLeads;
      doc.almostMatchedLeads = result.almostMatchedLeads;
      doc.totalMatched = result.totalMatched;
      doc.totalAlmostMatched = result.totalAlmostMatched;

      if (result.configUsed.requireAdminReview) {
        doc.status = 'pending';
      } else if (result.totalMatched === 0 && result.totalAlmostMatched === 0) {
        doc.status = 'no_matches_found';
        doc.completedAt = new Date();
      } else {
        doc.status = 'completed';
        doc.completedAt = new Date();
      }
      await doc.save();

      if (!result.configUsed.requireAdminReview) {
        dispatchNotification({
          userId: String(req.user!.id),
          eventKey: doc.status === 'completed' ? 'lead_extraction_completed' : 'lead_extraction_no_matches',
          title: doc.status === 'completed' ? 'Lead Matching Completed' : 'No Suitable Leads Found',
          message:
            doc.status === 'completed'
              ? `Found ${result.totalMatched} matched and ${result.totalAlmostMatched} almost-matched leads for your request.`
              : 'No suitable leads matched your current requirements. You can try broadening your filters.',
          type: 'system',
          link: '/lead-extraction',
        }).catch(() => undefined);
      }

      res.status(201).json({
        success: true,
        message:
          doc.status === 'pending'
            ? 'Request submitted and queued for Admin review.'
            : doc.status === 'completed'
            ? `Matching completed: ${result.totalMatched} matched, ${result.totalAlmostMatched} almost matched.`
            : 'No suitable leads found for the given requirements.',
        data: doc,
      });
    } catch (matchErr) {
      doc.status = 'failed';
      await doc.save();
      throw matchErr;
    }
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.get('/requests', async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = isAdminUser(req);
    const filter: Record<string, unknown> = {};
    if (!admin) {
      const companyId = getUserCompanyId(req);
      filter.$or = companyId
        ? [{ employerId: req.user!.id }, { companyId }]
        : [{ employerId: req.user!.id }];
    }
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    if (statusFilter) {
      filter.status = statusFilter;
    }

    const items = await LeadExtractionRequestModel.find(filter)
      .populate('employerId', 'fullName email')
      .populate('companyId', 'name')
      .populate('subscriptionId', 'planCode planSnapshot status endsAt credits')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, message: 'Lead extraction requests fetched', data: items });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.get('/requests/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const admin = isAdminUser(req);
    const requestDoc = await LeadExtractionRequestModel.findById(req.params.id)
      .populate('employerId', 'fullName email')
      .populate('companyId', 'name')
      .populate('subscriptionId', 'planCode planSnapshot status endsAt credits')
      .lean();

    if (!requestDoc) {
      res.status(404).json({ success: false, message: 'Extraction request not found.' });
      return;
    }

    const companyId = getUserCompanyId(req);
    const isOwner =
      String((requestDoc.employerId as { _id?: unknown })?._id ?? requestDoc.employerId) ===
        String(req.user!.id) ||
      (companyId &&
        String((requestDoc.companyId as { _id?: unknown })?._id ?? requestDoc.companyId) ===
          companyId);

    if (!admin && !isOwner) {
      res.status(403).json({ success: false, message: 'Access denied to this extraction request.' });
      return;
    }

    const sub = admin ? null : await getActiveLeadSubscription(companyId, req.user?.id);
    const purchasedLeads = Number(sub?.credits?.leadTotal ?? 0);
    const usedLeads = Number(sub?.credits?.leadUsed ?? 0);
    const remainingLeads = Math.max(0, purchasedLeads - usedLeads);
    const quotaExhausted = !admin && purchasedLeads > 0 && remainingLeads === 0;

    // Hide results from employer if awaiting admin review
    const resultsHiddenForReview = !admin && requestDoc.requiresAdminReview && !requestDoc.adminReviewedAt;

    const allLeadIds = [
      ...(requestDoc.matchedLeads || []).map((m) => m.leadId),
      ...(requestDoc.almostMatchedLeads || []).map((m) => m.leadId),
    ];

    const leadDocs =
      resultsHiddenForReview || allLeadIds.length === 0
        ? []
        : await CandidateLeadModel.find({ _id: { $in: allLeadIds } })
            .select(
              'fullName email phone alternativePhone qualification specialization skills experienceYears designation preferredRole preferredIndustry employmentType location preferredLocation category source accessedByCompanies'
            )
            .lean();

    const leadMap = new Map<string, { lead: Record<string, unknown>; isViewed: boolean }>();
    for (const ld of leadDocs) {
      const alreadyViewed =
        admin ||
        (Boolean(companyId) &&
          Array.isArray(ld.accessedByCompanies) &&
          ld.accessedByCompanies.some((e) => String(e.companyId) === companyId));
      const { accessedByCompanies: _omit, ...leadWithoutAccessList } = ld as unknown as Record<string, unknown>;
      leadMap.set(String(ld._id), {
        lead: maskLeadPii(leadWithoutAccessList, alreadyViewed),
        isViewed: alreadyViewed,
      });
    }

    const enrichedMatched = resultsHiddenForReview
      ? []
      : (requestDoc.matchedLeads || [])
          .map((m) => {
            const entry = leadMap.get(String(m.leadId));
            return entry ? { ...m, lead: entry.lead, isViewed: entry.isViewed } : null;
          })
          .filter((m): m is NonNullable<typeof m> => m !== null);

    const enrichedAlmost = resultsHiddenForReview
      ? []
      : (requestDoc.almostMatchedLeads || [])
          .map((m) => {
            const entry = leadMap.get(String(m.leadId));
            return entry ? { ...m, lead: entry.lead, isViewed: entry.isViewed } : null;
          })
          .filter((m): m is NonNullable<typeof m> => m !== null);

    res.json({
      success: true,
      message: 'Lead extraction request details fetched',
      data: {
        ...requestDoc,
        resultsHiddenForReview,
        quota: admin
          ? null
          : {
              purchasedLeads,
              usedLeads,
              remainingLeads,
              quotaExhausted,
              message: quotaExhausted
                ? `You have used all ${purchasedLeads} leads included in your plan. Upgrade your plan or purchase additional lead access to view more leads.`
                : undefined,
            },
        matchedLeads: enrichedMatched,
        almostMatchedLeads: enrichedAlmost,
      },
    });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.post('/requests/:id/reveal', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z.object({ leadId: z.string().min(1) }).parse(req.body);
    const admin = isAdminUser(req);
    const companyId = getUserCompanyId(req);

    const requestDoc = await LeadExtractionRequestModel.findById(req.params.id).lean();
    if (!requestDoc) {
      res.status(404).json({ success: false, message: 'Extraction request not found.' });
      return;
    }

    const isOwner =
      String(requestDoc.employerId) === String(req.user!.id) ||
      (companyId && String(requestDoc.companyId) === companyId);
    if (!admin && !isOwner) {
      res.status(403).json({ success: false, message: 'Access denied to this extraction request.' });
      return;
    }

    const inRequest =
      (requestDoc.matchedLeads || []).some((m) => String(m.leadId) === parsed.leadId) ||
      (requestDoc.almostMatchedLeads || []).some((m) => String(m.leadId) === parsed.leadId);
    if (!inRequest) {
      res.status(404).json({ success: false, message: 'Lead is not part of this extraction request.' });
      return;
    }

    const lead = await CandidateLeadModel.findById(parsed.leadId);
    if (!lead || !lead.isActive) {
      res.status(404).json({ success: false, message: 'Lead not found.' });
      return;
    }

    if (admin) {
      res.json({
        success: true,
        message: 'Lead details fetched',
        data: { lead, isViewed: true, creditConsumed: false },
      });
      return;
    }

    if (!companyId) {
      res.status(400).json({ success: false, message: 'Company context is required.' });
      return;
    }

    const sub = await getActiveLeadSubscription(companyId, req.user?.id);
    if (!sub) {
      res.status(403).json({
        success: false,
        message: 'Active Lead Access plan required to reveal lead details.',
      });
      return;
    }

    const purchasedLeads = Number(sub.credits?.leadTotal ?? 0);
    const alreadyViewed = lead.accessedByCompanies.some((e) => String(e.companyId) === companyId);

    if (alreadyViewed) {
      const usedLeads = Number(sub.credits?.leadUsed ?? 0);
      const remainingLeads = Math.max(0, purchasedLeads - usedLeads);
      res.json({
        success: true,
        message: 'Lead already unlocked (no additional credit used).',
        data: {
          lead,
          isViewed: true,
          creditConsumed: false,
          quota: {
            purchasedLeads,
            usedLeads,
            remainingLeads,
            quotaExhausted: purchasedLeads > 0 && remainingLeads === 0,
          },
        },
      });
      return;
    }

    // Atomic conditional increment to prevent concurrent requests exceeding quota
    const updatedSub = await Subscription.findOneAndUpdate(
      {
        _id: sub._id,
        $expr: { $lt: ['$credits.leadUsed', '$credits.leadTotal'] },
      },
      { $inc: { 'credits.leadUsed': 1 } },
      { new: true }
    );

    if (!updatedSub) {
      res.status(403).json({
        success: false,
        message: `You have used all ${purchasedLeads} leads included in your plan. Upgrade your plan or purchase additional lead access to view more leads.`,
        data: {
          quota: {
            purchasedLeads,
            usedLeads: purchasedLeads,
            remainingLeads: 0,
            quotaExhausted: true,
          },
        },
      });
      return;
    }

    await CandidateLeadModel.updateOne(
      { _id: lead._id, 'accessedByCompanies.companyId': { $ne: companyId } },
      { $push: { accessedByCompanies: { companyId, accessedAt: new Date() } } }
    );

    const usedAfter = Number(updatedSub.credits?.leadUsed ?? 0);
    const remainingAfter = Math.max(0, purchasedLeads - usedAfter);

    await LeadExtractionHistoryModel.create({
      employerId: updatedSub.userId,
      companyId,
      subscriptionId: updatedSub._id,
      extractedLeadIds: [lead._id],
      count: 1,
      remainingBalanceAfter: remainingAfter,
      status: 'completed',
      extractedByUserId: req.user!.id,
      extractedByRole: req.user!.role,
    });

    res.json({
      success: true,
      message: 'Lead details unlocked (1 lead credit used).',
      data: {
        lead,
        isViewed: true,
        creditConsumed: true,
        quota: {
          purchasedLeads,
          usedLeads: usedAfter,
          remainingLeads: remainingAfter,
          quotaExhausted: remainingAfter === 0,
          message:
            remainingAfter === 0
              ? `You have used all ${purchasedLeads} leads included in your plan. Upgrade your plan or purchase additional lead access to view more leads.`
              : undefined,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.patch('/requests/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!isAdminUser(req)) {
      res.status(403).json({ success: false, message: 'Admin access required.' });
      return;
    }
    const parsed = z
      .object({
        status: z.enum(['pending', 'processing', 'completed', 'no_matches_found', 'failed']),
        adminNotes: z.string().trim().optional(),
        approveVisibility: z.boolean().optional(),
      })
      .parse(req.body);

    const doc = await LeadExtractionRequestModel.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ success: false, message: 'Extraction request not found.' });
      return;
    }

    doc.status = parsed.status;
    if (parsed.adminNotes !== undefined) doc.adminNotes = parsed.adminNotes;
    if (parsed.approveVisibility || parsed.status === 'completed') {
      doc.adminReviewedAt = new Date();
      doc.adminReviewedBy = req.user!.id as unknown as typeof doc.adminReviewedBy;
    }
    if (parsed.status === 'completed' || parsed.status === 'no_matches_found') {
      doc.completedAt = doc.completedAt ?? new Date();
    }
    await doc.save();

    dispatchNotification({
      userId: String(doc.employerId),
      eventKey: 'lead_extraction_status_updated',
      title: `Lead Extraction Status: ${parsed.status.replace(/_/g, ' ').toUpperCase()}`,
      message:
        parsed.status === 'completed'
          ? `Your lead extraction request is completed (${doc.totalMatched} matched, ${doc.totalAlmostMatched} almost matched).`
          : `Your lead extraction request status was updated to ${parsed.status.replace(/_/g, ' ')}.`,
      type: 'system',
      link: '/lead-extraction',
    }).catch(() => undefined);

    res.json({ success: true, message: 'Extraction request status updated', data: doc });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.post('/requests/:id/rerun', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!isAdminUser(req)) {
      res.status(403).json({ success: false, message: 'Admin access required.' });
      return;
    }
    const doc = await LeadExtractionRequestModel.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ success: false, message: 'Extraction request not found.' });
      return;
    }

    const result = await runLeadMatchingEngine(doc.requirements);
    doc.matchedLeads = result.matchedLeads;
    doc.almostMatchedLeads = result.almostMatchedLeads;
    doc.totalMatched = result.totalMatched;
    doc.totalAlmostMatched = result.totalAlmostMatched;
    doc.status =
      result.totalMatched === 0 && result.totalAlmostMatched === 0 ? 'no_matches_found' : 'completed';
    doc.completedAt = new Date();
    doc.adminReviewedAt = new Date();
    doc.adminReviewedBy = req.user!.id as unknown as typeof doc.adminReviewedBy;
    await doc.save();

    res.json({
      success: true,
      message: `Matching re-run complete: ${result.totalMatched} matched, ${result.totalAlmostMatched} almost matched.`,
      data: doc,
    });
  } catch (err) {
    next(err);
  }
});

leadsExtractionRouter.get('/admin/usage-monitoring', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!isAdminUser(req)) {
      res.status(403).json({ success: false, message: 'Admin access required.' });
      return;
    }

    const subs = await Subscription.find({
      $or: [
        { 'credits.leadTotal': { $gt: 0 } },
        { 'planSnapshot.category': 'candidate_access' },
      ],
    })
      .populate('userId', 'fullName email')
      .populate('companyId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const rows = subs.map((s) => {
      const purchasedLeads = Number(s.credits?.leadTotal ?? 0);
      const usedLeads = Number(s.credits?.leadUsed ?? 0);
      const remainingLeads = Math.max(0, purchasedLeads - usedLeads);
      return {
        subscriptionId: s._id,
        employer: s.userId,
        company: s.companyId,
        planCode: s.planCode,
        planName: s.planSnapshot?.name || s.planCode,
        purchasedLeads,
        usedLeads,
        remainingLeads,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        status: s.status,
        paymentStatus: s.paymentStatus,
      };
    });

    res.json({
      success: true,
      message: 'Employer lead usage monitoring fetched',
      data: rows,
    });
  } catch (err) {
    next(err);
  }
});
