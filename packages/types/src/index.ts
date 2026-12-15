export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'company_owner'
  | 'employer_hr'
  | 'candidate'
  | 'hr_head'
  | 'recruitment_manager'
  | 'hr_operations_manager'
  | 'team_leader'
  | 'hr_coordinator'
  | 'recruiter'
  | 'counsellor'
  | 'screening_executive'
  | 'interview_coordinator'
  | 'placement_executive'
  | 'finance_user'
  | 'support_user';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  errors?: Array<{ field?: string; message: string }> | Record<string, string[] | undefined>;
}

export type UserCategory = 'admin' | 'candidate' | 'employer' | 'internal_hr';
export type PortalTarget = 'admin' | 'candidate' | 'company';

export interface EmployeeScope {
  employeeId?: string;
  employeeCode?: string;
  branchId?: string;
  branchName?: string;
  departmentId?: string;
  department?: string;
  teamId?: string;
  team?: string;
  reportingManagerId?: string;
  designation?: string;
  status?: 'active' | 'on_leave' | 'exited' | 'inactive';
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  companyId?: string;
  branchId?: string;
  assignedBranchIds?: string[];
  userType?: UserCategory;
  portal?: PortalTarget;
  dashboardRoute?: string;
  employeeScope?: EmployeeScope | null;
  isVerified: boolean;
  isActive: boolean;
}

export interface LocationNode {
  _id: string;
  country: string;
  state: string;
  district: string;
  cityTown: string;
  pincode: string;
  displayLabel: string;
  isActive: boolean;
}

export type HiringChannel = 'direct' | 'managed';
export type JobClassification = 'normal' | 'hot';
export type JobStatus =
  | 'pending_approval'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'paused'
  | 'expired'
  | 'closed'
  | 'draft';
export type JobType = 'Full-Time' | 'Part-Time' | 'Internship' | 'Remote' | 'Hybrid' | 'Contract';
export type WorkMode = 'On-site' | 'Remote' | 'Hybrid';

export interface JobSummary {
  _id: string;
  title: string;
  companyId: string | { _id: string; name: string; logoUrl?: string; location?: string };
  companyName?: string;
  category: string;
  description?: string;
  skills?: string[];
  qualification?: string;
  location: string;
  locationId?: string;
  branchId?: string;
  branchName?: string;
  jobType: JobType;
  workMode: WorkMode | string;
  classification: JobClassification;
  hiringChannel?: HiringChannel;
  isFeatured?: boolean;
  immediateJoining?: boolean;
  vacancies?: number;
  salaryMin?: number;
  salaryMax?: number;
  experienceMin?: number;
  experienceMax?: number;
  status: JobStatus;
  rejectionReason?: string;
  createdAt: string;
}

export type CompanyVerificationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'docs_requested';

export interface CompanySummary {
  _id: string;
  name: string;
  logoUrl?: string;
  email: string;
  phone: string;
  website?: string;
  industry: string;
  size?: string;
  location: string;
  locationId?: string;
  branchId?: string;
  branchName?: string;
  address?: string;
  ownerId: string;
  verificationStatus: CompanyVerificationStatus;
  verificationReason?: string;
  createdAt: string;
}

export type ApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'screening'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'selected'
  | 'offer_released'
  | 'offer_accepted'
  | 'joined'
  | 'rejected'
  | 'withdrawn'
  | 'on_hold'
  | 'not_attended';

export type InterviewMode = 'online' | 'in_person' | 'phone';
export type InterviewStatus = 'scheduled' | 'completed' | 'rescheduled' | 'cancelled' | 'not_attended';

export type RecruitmentPipelineStage =
  | 'new_candidate'
  | 'contacted'
  | 'counselling'
  | 'screening'
  | 'shortlisted'
  | 'submitted'
  | 'interview'
  | 'selected'
  | 'offer'
  | 'joined';

export type RecruitmentRequestStatus =
  | 'submitted'
  | 'review'
  | 'commercial_confirmation'
  | 'active'
  | 'on_hold'
  | 'fulfilled'
  | 'cancelled';

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type CareerServiceType =
  | 'resume_writing'
  | 'mock_interview'
  | 'career_counselling'
  | 'linkedin_optimization';

export type PaymentPurpose =
  | 'candidate_premium'
  | 'company_subscription'
  | 'hot_job'
  | 'featured_job'
  | 'career_service';

export type PaymentStatus = 'created' | 'paid' | 'failed' | 'refunded';
