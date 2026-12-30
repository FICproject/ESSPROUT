import type mongoose from 'mongoose';
import {
  CandidateLeadModel,
  LeadMatchingConfigModel,
  type ILeadExtractionRequirements,
  type ILeadMatchingConfig,
  type ILeadMatchEntry,
} from '../database/models/CandidateLead.js';

export const DEFAULT_MATCHING_CONFIG = {
  key: 'default',
  matchedThreshold: 85,
  almostMatchedThreshold: 60,
  weights: {
    skills: 30,
    experience: 20,
    designation: 20,
    industry: 10,
    location: 10,
    education: 10,
  },
  enabledCriteria: {
    skills: true,
    experience: true,
    designation: true,
    industry: true,
    location: true,
    education: true,
  },
  maxResultsPerRequest: 50,
  requireAdminReview: false,
};

export async function getOrCreateMatchingConfig(): Promise<ILeadMatchingConfig> {
  let config = await LeadMatchingConfigModel.findOne({ key: 'default' });
  if (!config) {
    config = await LeadMatchingConfigModel.create(DEFAULT_MATCHING_CONFIG);
  }
  return config;
}

function normalize(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

function tokenOverlapScore(required: string, candidateText: string): number {
  const reqNorm = normalize(required);
  const candNorm = normalize(candidateText);
  if (!reqNorm || !candNorm) return 0;
  if (candNorm.includes(reqNorm) || reqNorm.includes(candNorm)) return 1;

  const reqTokens = reqNorm.split(/[\s,;/|-]+/).filter((t) => t.length > 1);
  if (reqTokens.length === 0) return 0;
  const matched = reqTokens.filter((t) => candNorm.includes(t));
  return matched.length / reqTokens.length;
}

export interface LeadMatchRunResult {
  matchedLeads: ILeadMatchEntry[];
  almostMatchedLeads: ILeadMatchEntry[];
  totalMatched: number;
  totalAlmostMatched: number;
  configUsed: {
    matchedThreshold: number;
    almostMatchedThreshold: number;
    maxResultsPerRequest: number;
    requireAdminReview: boolean;
  };
}

export async function runLeadMatchingEngine(
  requirements: ILeadExtractionRequirements
): Promise<LeadMatchRunResult> {
  const config = await getOrCreateMatchingConfig();
  const { weights, enabledCriteria, matchedThreshold, almostMatchedThreshold, maxResultsPerRequest } = config;

  // Query all active, approved leads from the existing Admin-uploaded lead database
  // (manual, excel, pdf, ocr, word, csv, image, resume).
  const allLeads = await CandidateLeadModel.find({
    isActive: true,
    approvalStatus: 'approved',
  })
    .select(
      'fullName qualification specialization skills experienceYears designation preferredRole preferredIndustry employmentType category location preferredLocation extractedText'
    )
    .lean();

  const seenLeadIds = new Set<string>();
  const matchedLeads: ILeadMatchEntry[] = [];
  const almostMatchedLeads: ILeadMatchEntry[] = [];

  const reqSkills = (requirements.skills || []).map((s) => s.trim()).filter(Boolean);
  const reqRole = normalize(requirements.jobRole);
  const reqIndustry = normalize(requirements.industry);
  const reqLocation = normalize(requirements.location);
  const reqEducation = normalize(requirements.education);
  const hasMinExp = requirements.minExperience !== undefined && requirements.minExperience !== null;
  const hasMaxExp = requirements.maxExperience !== undefined && requirements.maxExperience !== null;
  const hasExpFilter = hasMinExp || hasMaxExp;

  for (const lead of allLeads) {
    const leadIdStr = String(lead._id);
    if (seenLeadIds.has(leadIdStr)) continue;
    seenLeadIds.add(leadIdStr);

    let totalWeight = 0;
    let earnedWeight = 0;
    const matchedCriteria: string[] = [];
    const missingCriteria: string[] = [];

    // 1. Skills
    if (enabledCriteria.skills && reqSkills.length > 0 && weights.skills > 0) {
      totalWeight += weights.skills;
      const candSkillsText = [
        ...(lead.skills || []),
        lead.designation || '',
        lead.preferredRole || '',
        lead.extractedText || '',
      ]
        .join(' ')
        .toLowerCase();
      const matchedSkillNames = reqSkills.filter((s) => candSkillsText.includes(normalize(s)));
      const ratio = matchedSkillNames.length / reqSkills.length;
      earnedWeight += weights.skills * ratio;
      if (ratio === 1) {
        matchedCriteria.push(`All required skills match (${matchedSkillNames.join(', ')})`);
      } else if (ratio > 0) {
        const missing = reqSkills.filter((s) => !candSkillsText.includes(normalize(s)));
        matchedCriteria.push(`Partial skills match (${matchedSkillNames.join(', ')})`);
        missingCriteria.push(`Missing skills: ${missing.join(', ')}`);
      } else {
        missingCriteria.push(`Required skills not found: ${reqSkills.join(', ')}`);
      }
    }

    // 2. Experience
    if (enabledCriteria.experience && hasExpFilter && weights.experience > 0) {
      totalWeight += weights.experience;
      const exp = Number(lead.experienceYears ?? 0);
      const minE = hasMinExp ? Number(requirements.minExperience) : 0;
      const maxE = hasMaxExp ? Number(requirements.maxExperience) : Infinity;

      if (exp >= minE && exp <= maxE) {
        earnedWeight += weights.experience;
        matchedCriteria.push(`Experience ${exp} yrs fits requested range`);
      } else if (exp < minE && minE - exp <= 1.5) {
        earnedWeight += weights.experience * 0.6;
        missingCriteria.push(`Slightly less experience (${exp} yrs vs ${minE}+ yrs)`);
      } else if (maxE !== Infinity && exp > maxE && exp - maxE <= 2) {
        earnedWeight += weights.experience * 0.6;
        missingCriteria.push(`Slightly more experience (${exp} yrs vs max ${maxE} yrs)`);
      } else {
        missingCriteria.push(
          `Experience mismatch (${exp} yrs vs requested ${minE}${maxE !== Infinity ? `-${maxE}` : '+'} yrs)`
        );
      }
    }

    // 3. Designation / Job Role
    if (enabledCriteria.designation && reqRole && weights.designation > 0) {
      totalWeight += weights.designation;
      const roleScore = Math.max(
        tokenOverlapScore(reqRole, lead.designation || ''),
        tokenOverlapScore(reqRole, lead.preferredRole || ''),
        tokenOverlapScore(reqRole, lead.category || '')
      );
      earnedWeight += weights.designation * roleScore;
      if (roleScore >= 0.8) {
        matchedCriteria.push(`Role matches (${lead.designation || lead.preferredRole})`);
      } else if (roleScore > 0) {
        matchedCriteria.push(`Similar role (${lead.designation || lead.preferredRole})`);
        missingCriteria.push(`Exact designation differs from "${requirements.jobRole}"`);
      } else {
        missingCriteria.push(`Role differs (${lead.designation || 'Not specified'} vs "${requirements.jobRole}")`);
      }
    }

    // 4. Industry
    if (enabledCriteria.industry && reqIndustry && weights.industry > 0) {
      totalWeight += weights.industry;
      const indScore = Math.max(
        tokenOverlapScore(reqIndustry, lead.preferredIndustry || ''),
        tokenOverlapScore(reqIndustry, lead.category || '')
      );
      earnedWeight += weights.industry * indScore;
      if (indScore >= 0.8) {
        matchedCriteria.push(`Industry matches (${lead.preferredIndustry || lead.category})`);
      } else if (indScore > 0) {
        matchedCriteria.push(`Related industry (${lead.preferredIndustry || lead.category})`);
      } else {
        missingCriteria.push(`Industry differs from "${requirements.industry}"`);
      }
    }

    // 5. Location
    if (enabledCriteria.location && reqLocation && weights.location > 0) {
      totalWeight += weights.location;
      const locScore = Math.max(
        tokenOverlapScore(reqLocation, lead.location || ''),
        tokenOverlapScore(reqLocation, lead.preferredLocation || '')
      );
      earnedWeight += weights.location * locScore;
      if (locScore >= 0.8) {
        matchedCriteria.push(`Location matches (${lead.location || lead.preferredLocation})`);
      } else if (locScore > 0) {
        matchedCriteria.push(`Nearby/partial location match (${lead.location})`);
      } else {
        missingCriteria.push(`Location differs (${lead.location || 'Not specified'} vs "${requirements.location}")`);
      }
    }

    // 6. Education
    if (enabledCriteria.education && reqEducation && weights.education > 0) {
      totalWeight += weights.education;
      const eduScore = Math.max(
        tokenOverlapScore(reqEducation, lead.qualification || ''),
        tokenOverlapScore(reqEducation, `${lead.qualification || ''} ${lead.specialization || ''}`)
      );
      earnedWeight += weights.education * eduScore;
      if (eduScore >= 0.8) {
        matchedCriteria.push(`Education matches (${lead.qualification})`);
      } else if (eduScore > 0) {
        matchedCriteria.push(`Related education (${lead.qualification})`);
      } else {
        missingCriteria.push(`Education differs (${lead.qualification || 'Not specified'} vs "${requirements.education}")`);
      }
    }

    if (totalWeight === 0) continue;
    const score = Math.round((earnedWeight / totalWeight) * 100);

    if (score < almostMatchedThreshold) continue;

    const explanation =
      score >= matchedThreshold
        ? matchedCriteria.slice(0, 3).join('; ') || 'Strong overall match across requested criteria.'
        : missingCriteria.slice(0, 2).join('; ') ||
          matchedCriteria.slice(0, 2).join('; ') ||
          'Matches most requirements with minor differences.';

    const entry: ILeadMatchEntry = {
      leadId: lead._id as mongoose.Types.ObjectId,
      score,
      matchedCriteria,
      missingCriteria,
      explanation,
    };

    if (score >= matchedThreshold) {
      matchedLeads.push(entry);
    } else {
      almostMatchedLeads.push(entry);
    }
  }

  matchedLeads.sort((a, b) => b.score - a.score);
  almostMatchedLeads.sort((a, b) => b.score - a.score);

  const requestedCap = Math.min(
    requirements.leadsRequired && requirements.leadsRequired > 0
      ? requirements.leadsRequired
      : maxResultsPerRequest,
    maxResultsPerRequest
  );

  const cappedMatched = matchedLeads.slice(0, requestedCap);
  const remainingCap = Math.max(0, requestedCap - cappedMatched.length);
  const cappedAlmost =
    remainingCap > 0
      ? almostMatchedLeads.slice(0, remainingCap)
      : almostMatchedLeads.slice(0, Math.min(10, maxResultsPerRequest));

  return {
    matchedLeads: cappedMatched,
    almostMatchedLeads: cappedAlmost,
    totalMatched: matchedLeads.length,
    totalAlmostMatched: almostMatchedLeads.length,
    configUsed: {
      matchedThreshold,
      almostMatchedThreshold,
      maxResultsPerRequest,
      requireAdminReview: config.requireAdminReview,
    },
  };
}
