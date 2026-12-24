import { Router } from 'express';
import { z } from 'zod';
import {
  CandidateLeadModel,
  HrLeadPermissionModel,
  LeadExtractionHistoryModel,
} from '../../database/models/CandidateLead.js';
import { Subscription } from '../../database/models/Subscription.js';
import { authenticate, type AuthenticatedRequest } from '../../middleware/auth.middleware.js';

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
