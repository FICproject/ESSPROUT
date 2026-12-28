import type {
  ApplicationStatus,
  CompanyVerificationStatus,
  InterviewStatus,
  JobStatus,
  LeaveStatus,
  RecruitmentPipelineStage,
  RecruitmentRequestStatus,
} from '@essprout/types';

export const API_PREFIX = '/api/v1';

export const JOB_CATEGORIES = [
  'IT & Software',
  'Banking',
  'Healthcare',
  'Education',
  'Manufacturing',
  'Finance',
  'Marketing',
  'Human Resources',
  'Engineering',
  'Other',
] as const;

export const JOB_TYPES = [
  'Full-Time',
  'Part-Time',
  'Internship',
  'Remote',
  'Hybrid',
  'Contract',
] as const;

export const WORK_MODES = ['On-site', 'Remote', 'Hybrid'] as const;

export const CANDIDATE_FREE_TRIAL_MONTHS = 3;

export const INDIAN_PHONE_REGEX = /^(\+91|91|0)?[6-9]\d{9}$/;
export const MOBILE_10_REGEX = /^[6-9]\d{9}$/;
export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const FULL_NAME_REGEX = /^[A-Za-z][A-Za-z\s.'-]{1,79}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,64}$/;
export const AADHAAR_REGEX = /^\d{12}$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const CIN_REGEX = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
export const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export const VALIDATION_MESSAGES = {
  fullName: 'Full name must contain only alphabets and permitted spaces (2–80 characters).',
  mobile: 'Mobile number must contain exactly 10 digits starting with 6, 7, 8, or 9.',
  email: 'Please enter a valid email address.',
  password:
    'Password must be 8–64 characters and include uppercase, lowercase, a number, and a special character.',
  aadhaar: 'Aadhaar number must contain exactly 12 numeric digits.',
  pan: 'PAN number format is invalid (e.g. ABCDE1234F).',
  gstin: 'GST number must follow the standard 15-character format.',
  cin: 'CIN must contain exactly 21 characters in the standard format.',
  pincode: 'Please enter a valid 6-digit PIN code.',
  website: 'Please enter a valid URL starting with http:// or https://.',
} as const;

export const JOB_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  draft: ['pending_approval', 'approved', 'published', 'closed'],
  pending_approval: ['approved', 'published', 'rejected', 'closed'],
  approved: ['published', 'paused', 'closed'],
  published: ['paused', 'expired', 'closed'],
  paused: ['published', 'expired', 'closed'],
  expired: ['published', 'closed'],
  rejected: ['pending_approval', 'closed'],
  closed: [],
};

export const APPLICATION_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  applied: ['under_review', 'screening', 'shortlisted', 'on_hold', 'rejected', 'withdrawn'],
  under_review: ['screening', 'shortlisted', 'interview_scheduled', 'on_hold', 'rejected', 'withdrawn'],
  screening: ['shortlisted', 'interview_scheduled', 'on_hold', 'rejected', 'withdrawn'],
  shortlisted: ['interview_scheduled', 'selected', 'on_hold', 'rejected', 'withdrawn'],
  interview_scheduled: ['interview_completed', 'not_attended', 'selected', 'on_hold', 'rejected', 'withdrawn'],
  interview_completed: ['interview_scheduled', 'selected', 'on_hold', 'rejected', 'withdrawn'],
  not_attended: ['interview_scheduled', 'rejected', 'withdrawn'],
  on_hold: ['under_review', 'shortlisted', 'interview_scheduled', 'selected', 'rejected', 'withdrawn'],
  selected: ['offer_released', 'on_hold', 'rejected', 'withdrawn'],
  offer_released: ['offer_accepted', 'rejected', 'withdrawn'],
  offer_accepted: ['joined', 'withdrawn'],
  joined: [],
  rejected: [],
  withdrawn: [],
};

export const INTERVIEW_TRANSITIONS: Record<InterviewStatus, InterviewStatus[]> = {
  scheduled: ['completed', 'rescheduled', 'cancelled', 'not_attended'],
  rescheduled: ['completed', 'rescheduled', 'cancelled', 'not_attended'],
  not_attended: ['rescheduled', 'cancelled'],
  completed: [],
  cancelled: [],
};

export const COMPANY_VERIFICATION_TRANSITIONS: Record<
  CompanyVerificationStatus,
  CompanyVerificationStatus[]
> = {
  pending: ['approved', 'rejected', 'docs_requested'],
  docs_requested: ['approved', 'rejected', 'pending'],
  approved: ['suspended'],
  rejected: ['pending'],
  suspended: ['approved'],
};

export const RECRUITMENT_STAGE_TRANSITIONS: Record<
  RecruitmentPipelineStage,
  RecruitmentPipelineStage[]
> = {
  new_candidate: ['contacted', 'counselling', 'screening'],
  contacted: ['counselling', 'screening', 'shortlisted'],
  counselling: ['screening', 'shortlisted'],
  screening: ['shortlisted', 'submitted'],
  shortlisted: ['submitted', 'interview'],
  submitted: ['interview', 'selected'],
  interview: ['selected', 'offer'],
  selected: ['offer', 'joined'],
  offer: ['joined'],
  joined: [],
};

export const RECRUITMENT_REQUEST_TRANSITIONS: Record<
  RecruitmentRequestStatus,
  RecruitmentRequestStatus[]
> = {
  submitted: ['review', 'cancelled'],
  review: ['commercial_confirmation', 'on_hold', 'cancelled'],
  commercial_confirmation: ['active', 'on_hold', 'cancelled'],
  active: ['on_hold', 'fulfilled', 'cancelled'],
  on_hold: ['active', 'cancelled'],
  fulfilled: [],
  cancelled: [],
};

export const LEAVE_TRANSITIONS: Record<LeaveStatus, LeaveStatus[]> = {
  pending: ['approved', 'rejected', 'cancelled'],
  approved: ['cancelled'],
  rejected: [],
  cancelled: [],
};

export const CAREER_SERVICE_CATALOG = [
  {
    type: 'resume_writing',
    title: 'ATS Resume Writing',
    priceINR: 999,
    description: 'Expert-crafted, ATS-optimized resume tailored for Indian recruiters.',
  },
  {
    type: 'mock_interview',
    title: '1:1 Mock Interview',
    priceINR: 1499,
    description: '45-minute technical & HR mock interview with detailed feedback.',
  },
  {
    type: 'career_counselling',
    title: 'Career Counselling Session',
    priceINR: 799,
    description: 'Personalized career roadmap and salary benchmarking with an advisor.',
  },
  {
    type: 'linkedin_optimization',
    title: 'LinkedIn Profile Optimization',
    priceINR: 699,
    description: 'Headline, summary, and keyword revamp for higher recruiter visibility.',
  },
] as const;
