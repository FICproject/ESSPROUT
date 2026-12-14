export type UserRole =
  | 'super_admin'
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
  errors?: Array<{ field?: string; message: string }>;
}

export type JobClassification = 'normal' | 'hot';
export type JobStatus = 'pending_approval' | 'published' | 'rejected' | 'closed' | 'draft';
export type JobType = 'Full-Time' | 'Part-Time' | 'Internship' | 'Remote' | 'Hybrid' | 'Contract';

export interface JobSummary {
  _id: string;
  title: string;
  companyId: string;
  companyName?: string;
  category: string;
  location: string;
  jobType: JobType;
  workMode: string;
  classification: JobClassification;
  salaryMin?: number;
  salaryMax?: number;
  experienceMin?: number;
  experienceMax?: number;
  status: JobStatus;
  createdAt: string;
}

export type ApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'selected'
  | 'rejected';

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
