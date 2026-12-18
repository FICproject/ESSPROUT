import { z } from 'zod';

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .refine((v) => /^(\+91|91|0)?[6-9]\d{9}$/.test(v), 'Valid Indian mobile number is required');

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Valid 6-digit Indian pincode is required');

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: indianPhoneSchema,
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['candidate', 'company_owner']).default('candidate'),
  designation: z.enum(['Owner', 'Director', 'Founder', 'Managing Director', 'Authorised Representative', 'Other']).optional(),
  companyName: z.string().min(2).optional(),
  termsAccepted: z.boolean().default(true),
  privacyAccepted: z.boolean().default(true),
  communicationConsent: z.boolean().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
  otp: z.string().regex(/^\d{6}$/, '6-digit OTP is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export const otpRequestSchema = z.object({
  email: z.string().email('Valid email is required'),
});

export const otpVerifySchema = z.object({
  email: z.string().email('Valid email is required'),
  otp: z.string().regex(/^\d{6}$/, '6-digit OTP is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required'),
});

export const locationCreateSchema = z.object({
  country: z.string().min(2).default('India'),
  state: z.string().min(2, 'State is required'),
  district: z.string().min(2, 'District is required'),
  cityTown: z.string().min(2, 'City/Town is required'),
  pincode: pincodeSchema,
});

export const companyCreateSchema = z.object({
  name: z.string().min(2, 'Company name is required'),
  email: z.string().email('Valid company email is required'),
  phone: indianPhoneSchema,
  website: z.string().url('Valid URL is required').optional().or(z.literal('')),
  industry: z.string().min(2, 'Industry is required'),
  size: z.string().optional(),
  location: z.string().min(2, 'Location is required'),
  locationId: z.string().optional(),
  address: z.string().optional(),
});

export const companyVerificationSchema = z.object({
  status: z.enum(['approved', 'rejected', 'suspended', 'docs_requested', 'pending']),
  reason: z.string().min(3, 'Reviewer notes are required'),
});

export const companyBranchCreateSchema = z.object({
  name: z.string().min(2, 'Branch name is required'),
  code: z.string().min(2, 'Branch code is required'),
  contactNumber: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  location: z.string().min(2, 'Branch location is required'),
  address: z.string().optional(),
  country: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  pinCode: z.string().optional(),
  hrManagerId: z.string().optional(),
});

export const createHrAccountSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: indianPhoneSchema,
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['employer_hr', 'recruitment_manager']).default('employer_hr'),
  branchId: z.string().optional(),
  assignedBranchIds: z.array(z.string()).optional(),
});

export const jobCreateSchema = z.object({
  title: z.string().min(3, 'Job title is required'),
  category: z.string().min(2, 'Category is required'),
  department: z.string().optional(),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  skills: z.array(z.string().min(1)).min(1, 'At least one skill is required'),
  preferredSkills: z.array(z.string()).optional(),
  experienceMin: z.number().min(0),
  experienceMax: z.number().min(0),
  qualification: z.string().min(1, 'Qualification is required'),
  preferredQualification: z.string().optional(),
  salaryMin: z.number().min(0).optional(),
  salaryMax: z.number().min(0).optional(),
  salaryPeriod: z.string().optional(),
  salaryType: z.string().optional(),
  incentives: z.string().optional(),
  benefits: z.array(z.string()).optional(),
  showSalaryToCandidates: z.boolean().optional(),
  ageCriteria: z.string().optional(),
  languages: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
  responsibilities: z.array(z.string()).optional(),
  dailyActivities: z.string().optional(),
  softSkills: z.array(z.string()).optional(),
  toolsAndTech: z.array(z.string()).optional(),
  additionalRequirements: z.string().optional(),
  expectedJoiningDate: z.string().optional(),
  resumeRequired: z.boolean().optional(),
  additionalDocuments: z.string().optional(),
  applicationInstructions: z.string().optional(),
  interviewMode: z.string().optional(),
  interviewRoundsCount: z.number().int().min(1).optional(),
  interviewLocation: z.string().optional(),
  interviewInstructions: z.string().optional(),
  preferredInterviewProcess: z.string().optional(),
  locationDetails: z
    .object({
      state: z.string().optional(),
      district: z.string().optional(),
      city: z.string().optional(),
      area: z.string().optional(),
      workAddress: z.string().optional(),
      pincode: z.string().optional(),
    })
    .optional(),
  vacancies: z.number().int().min(1).default(1),
  location: z.string().min(2, 'Location is required'),
  locationId: z.string().optional(),
  branchId: z.string().optional(),
  jobType: z.enum(['Full-Time', 'Part-Time', 'Internship', 'Remote', 'Hybrid', 'Contract']),
  workMode: z.enum(['On-site', 'Remote', 'Hybrid']).default('On-site'),
  classification: z.enum(['normal', 'hot']).default('normal'),
  hotJobPackageId: z.string().optional(),
  immediateJoining: z.boolean().default(false),
  applicationDeadline: z.string().optional(),
  status: z.enum(['draft', 'pending_approval', 'approved', 'published']).default('pending_approval'),
});

export const jobDecisionSchema = z.object({
  action: z.enum(['submit', 'approve', 'publish', 'reject', 'pause', 'expire', 'close']),
  approveOnly: z.boolean().optional(),
  reason: z.string().optional(),
});

export const recruitmentRequestSchema = z.object({
  jobTitle: z.string().min(3),
  headcount: z.number().int().min(1).default(1),
  description: z.string().min(10),
  skills: z.array(z.string().min(1)).default([]),
  qualifications: z.string().min(1),
  experienceMin: z.number().min(0).default(0),
  experienceMax: z.number().min(0).default(5),
  salaryMinINR: z.number().min(0).optional(),
  salaryMaxINR: z.number().min(0).optional(),
  location: z.string().min(2),
  workMode: z.enum(['On-site', 'Remote', 'Hybrid']).default('On-site'),
  targetDate: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
});

export const candidateProfileUpdateSchema = z.object({
  headline: z.string().max(160).optional(),
  skills: z.array(z.string().min(1)).optional(),
  experienceYears: z.number().min(0).max(60).optional(),
  qualification: z.string().optional(),
  preferredLocations: z.array(z.string().min(1)).optional(),
  currentCity: z.string().optional(),
  expectedSalaryINR: z.number().min(0).optional(),
  noticePeriodDays: z.number().int().min(0).max(180).optional(),
  resumeS3Key: z.string().optional(),
  education: z
    .array(
      z.object({
        degree: z.string().min(1),
        institution: z.string().min(1),
        fieldOfStudy: z.string().optional(),
        startYear: z.number().int().optional(),
        endYear: z.number().int().optional(),
        grade: z.string().optional(),
      })
    )
    .optional(),
  experience: z
    .array(
      z.object({
        title: z.string().min(1),
        company: z.string().min(1),
        location: z.string().optional(),
        startDate: z.string().min(1),
        endDate: z.string().optional(),
        isCurrent: z.boolean().default(false),
        description: z.string().optional(),
      })
    )
    .optional(),
  certifications: z
    .array(
      z.object({
        name: z.string().min(1),
        issuer: z.string().optional(),
        year: z.number().int().optional(),
      })
    )
    .optional(),
  languages: z.array(z.string().min(1)).optional(),
});

export const applicationCreateSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  coverNote: z.string().max(2000).optional(),
  resumeKey: z.string().optional(),
  questionAnswers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        prompt: z.string().min(1),
        answer: z.string().min(1),
      })
    )
    .optional(),
  applicationConsent: z.boolean().default(true),
});

export const privacySettingsSchema = z.object({
  profileVisibility: z.enum(['public', 'employers_only', 'private']),
  managedRecruitmentConsent: z.boolean(),
  communicationConsent: z.boolean(),
});

export const privacyRequestSchema = z.object({
  requestType: z.enum(['data_access', 'correction', 'deletion']),
  details: z.string().min(5),
});

export const supportTicketSchema = z.object({
  subject: z.string().min(3),
  category: z.enum(['profile', 'application', 'technical', 'billing', 'other']).default('other'),
  message: z.string().min(5),
});

export const applicationStatusUpdateSchema = z.object({
  status: z.enum([
    'applied',
    'under_review',
    'shortlisted',
    'interview_scheduled',
    'selected',
    'rejected',
  ]),
  reason: z.string().optional(),
});

export const interviewCreateSchema = z.object({
  applicationId: z.string().min(1),
  scheduledAt: z.string().min(1),
  mode: z.enum(['online', 'in_person', 'phone']).default('online'),
  meetingLink: z.string().optional(),
  interviewerName: z.string().optional(),
});

export const interviewUpdateSchema = z.object({
  status: z.enum(['scheduled', 'completed', 'rescheduled', 'cancelled']),
  scheduledAt: z.string().optional(),
  feedback: z.string().optional(),
  reason: z.string().optional(),
});

export const managedClientSchema = z.object({
  companyName: z.string().min(2),
  contactName: z.string().min(2),
  contactEmail: z.string().email(),
  contactPhone: indianPhoneSchema,
  location: z.string().min(2),
  agreementStatus: z.enum(['active', 'paused', 'closed']).default('active'),
  feePercentage: z.number().min(0).max(50).default(8.33),
});

export const managedRequirementSchema = z.object({
  clientId: z.string().min(1),
  title: z.string().min(3),
  location: z.string().min(2),
  openings: z.number().int().min(1).default(1),
  skills: z.array(z.string()).default([]),
  salaryMinINR: z.number().min(0).optional(),
  salaryMaxINR: z.number().min(0).optional(),
  assignedRecruiterId: z.string().optional(),
});

export const candidateSubmissionSchema = z.object({
  requirementId: z.string().min(1),
  candidateId: z.string().min(1),
  notes: z.string().optional(),
});

export const submissionStageUpdateSchema = z.object({
  stage: z.enum([
    'new_candidate',
    'contacted',
    'counselling',
    'screening',
    'shortlisted',
    'submitted',
    'interview',
    'selected',
    'offer',
    'joined',
  ]),
  reason: z.string().optional(),
});

export const counsellingSessionSchema = z.object({
  candidateId: z.string().min(1),
  submissionId: z.string().optional(),
  channel: z.enum(['phone', 'video', 'in_person']).default('phone'),
  jobTermsDisclosed: z.boolean().default(true),
  candidateQuestions: z.string().optional(),
  notes: z.string().min(5),
  nextFollowUpAt: z.string().optional(),
  outcome: z
    .enum([
      'Interested',
      'Not Interested',
      'Unreachable',
      'Follow-up',
      'ready',
      'needs_upskilling',
      'follow_up',
    ])
    .default('Interested'),
  candidateConsentCaptured: z.boolean().default(false),
});

export const screeningReviewSchema = z.object({
  candidateId: z.string().min(1),
  submissionId: z.string().optional(),
  educationVerified: z.boolean().default(false),
  qualificationVerified: z.boolean().default(false),
  experienceVerified: z.boolean().default(false),
  skillsVerified: z.boolean().default(false),
  locationVerified: z.boolean().default(false),
  jobCriteriaVerified: z.boolean().default(false),
  skillsScore: z.number().min(0).max(10).default(7),
  outcome: z.enum(['Pass', 'Fail', 'Pending', 'Clarification Needed']).default('Pass'),
  remarks: z.string().min(3),
  passed: z.boolean().optional(),
});

export const placementOfferSchema = z.object({
  submissionId: z.string().min(1),
  offeredCTCINR: z.number().min(0),
  joiningDate: z.string().min(1),
  offerLetterS3Key: z.string().optional(),
});

export const branchSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2),
  location: z.string().min(2),
});

export const employeeSchema = z.object({
  userId: z.string().min(1),
  employeeCode: z.string().min(2).optional(),
  department: z.string().min(2),
  designation: z.string().min(2),
  team: z.string().optional(),
  branchId: z.string().optional(),
  reportingManagerId: z.string().optional(),
  monthlyTargetPlacements: z.number().int().min(0).default(2),
});

export const leaveRequestSchema = z.object({
  leaveType: z.enum(['casual', 'sick', 'earned', 'emergency']),
  isEmergency: z.boolean().default(false),
  permissionHours: z.number().min(0).max(8).optional(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  reason: z.string().min(5),
});

export const leaveDecisionSchema = z.object({
  status: z.enum(['approved', 'rejected', 'cancelled']),
  reason: z.string().optional(),
});

export const hrmsTaskSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional(),
  assignedTo: z.string().min(1),
  dueDate: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
});

export const paymentOrderSchema = z.object({
  purpose: z.enum([
    'candidate_premium',
    'company_subscription',
    'hot_job',
    'featured_job',
    'career_service',
  ]),
  amountINR: z.number().positive(),
  companyId: z.string().optional(),
  serviceType: z
    .enum(['resume_writing', 'mock_interview', 'career_counselling', 'linkedin_optimization'])
    .optional(),
});

export const paymentVerifySchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type JobCreateInput = z.infer<typeof jobCreateSchema>;
