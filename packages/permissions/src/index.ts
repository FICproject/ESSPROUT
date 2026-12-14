import type { UserRole } from '@essprout/types';

export const INTERNAL_ROLES: UserRole[] = [
  'admin',
  'hr_head',
  'recruitment_manager',
  'hr_operations_manager',
  'team_leader',
  'hr_coordinator',
  'recruiter',
  'counsellor',
  'screening_executive',
  'interview_coordinator',
  'placement_executive',
  'finance_user',
  'support_user',
];

export const PERMISSIONS = {
  MANAGE_PLATFORM: 'manage:platform',
  APPROVE_COMPANIES: 'approve:companies',
  APPROVE_JOBS: 'approve:jobs',
  CREATE_JOBS: 'create:jobs',
  MANAGE_HR_ACCOUNTS: 'manage:hr_accounts',
  APPLY_JOBS: 'apply:jobs',
  MANAGE_RECRUITMENT_PIPELINE: 'manage:recruitment_pipeline',
  MANAGE_HRMS: 'manage:hrms',
  MANAGE_PAYMENTS: 'manage:payments',
  VIEW_AUDIT_LOGS: 'view:audit_logs',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ROLE_PERMISSION_MAP: Record<UserRole, Permission[]> = {
  super_admin: Object.values(PERMISSIONS),
  admin: [
    PERMISSIONS.APPROVE_COMPANIES,
    PERMISSIONS.APPROVE_JOBS,
    PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE,
    PERMISSIONS.MANAGE_HRMS,
    PERMISSIONS.MANAGE_PAYMENTS,
    PERMISSIONS.VIEW_AUDIT_LOGS,
  ],
  company_owner: [
    PERMISSIONS.APPROVE_JOBS,
    PERMISSIONS.CREATE_JOBS,
    PERMISSIONS.MANAGE_HR_ACCOUNTS,
  ],
  employer_hr: [PERMISSIONS.CREATE_JOBS],
  candidate: [PERMISSIONS.APPLY_JOBS],
  hr_head: [
    PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE,
    PERMISSIONS.MANAGE_HRMS,
    PERMISSIONS.APPROVE_JOBS,
    PERMISSIONS.VIEW_AUDIT_LOGS,
  ],
  recruitment_manager: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  hr_operations_manager: [PERMISSIONS.MANAGE_HRMS],
  team_leader: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  hr_coordinator: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE, PERMISSIONS.MANAGE_HRMS],
  recruiter: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  counsellor: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  screening_executive: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  interview_coordinator: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  placement_executive: [PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE],
  finance_user: [PERMISSIONS.MANAGE_PAYMENTS],
  support_user: [],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSION_MAP[role]?.includes(permission) ?? false;
}

export function getRolePermissions(role: UserRole): Permission[] {
  return ROLE_PERMISSION_MAP[role] ?? [];
}
