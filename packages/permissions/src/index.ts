import type { PortalTarget, UserCategory, UserRole } from '@essprout/types';

export const ADMIN_ROLES: UserRole[] = ['super_admin', 'admin'];

export const EMPLOYER_ROLES: UserRole[] = ['company_owner', 'employer_hr'];

export const INTERNAL_HR_MANAGER_ROLES: UserRole[] = [
  'hr_head',
  'recruitment_manager',
  'hr_operations_manager',
];

export const INTERNAL_HR_STAFF_ROLES: UserRole[] = [
  'team_leader',
  'hr_coordinator',
  'recruiter',
  'counsellor',
  'screening_executive',
  'interview_coordinator',
  'placement_executive',
];

export const INTERNAL_HR_PORTAL_ROLES: UserRole[] = [
  ...INTERNAL_HR_MANAGER_ROLES,
  ...INTERNAL_HR_STAFF_ROLES,
];

export const SHARED_COMPANY_PORTAL_ROLES: UserRole[] = [
  ...EMPLOYER_ROLES,
  ...INTERNAL_HR_PORTAL_ROLES,
];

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
    PERMISSIONS.MANAGE_PLATFORM,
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
    PERMISSIONS.CREATE_JOBS,
    PERMISSIONS.VIEW_AUDIT_LOGS,
  ],
  recruitment_manager: [
    PERMISSIONS.MANAGE_RECRUITMENT_PIPELINE,
    PERMISSIONS.MANAGE_HR_ACCOUNTS,
    PERMISSIONS.APPROVE_JOBS,
    PERMISSIONS.CREATE_JOBS,
  ],
  hr_operations_manager: [
    PERMISSIONS.MANAGE_HRMS,
    PERMISSIONS.APPROVE_JOBS,
    PERMISSIONS.CREATE_JOBS,
  ],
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

export function getEffectivePermissions(roles: UserRole[]): Permission[] {
  const set = new Set<Permission>();
  for (const role of roles) {
    for (const perm of getRolePermissions(role)) {
      set.add(perm);
    }
  }
  return Array.from(set);
}

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function isEmployerRole(role: UserRole): boolean {
  return EMPLOYER_ROLES.includes(role);
}

export function isInternalHrRole(role: UserRole): boolean {
  return INTERNAL_HR_PORTAL_ROLES.includes(role);
}

export function isInternalHrManager(role: UserRole): boolean {
  return INTERNAL_HR_MANAGER_ROLES.includes(role);
}

export function isInternalRole(role: UserRole): boolean {
  return role === 'super_admin' || INTERNAL_ROLES.includes(role);
}

export function getUserCategory(role: UserRole): UserCategory {
  if (isAdminRole(role)) return 'admin';
  if (role === 'candidate') return 'candidate';
  if (isEmployerRole(role)) return 'employer';
  return 'internal_hr';
}

export function getPortalForRole(role: UserRole): PortalTarget {
  if (isAdminRole(role)) return 'admin';
  if (role === 'candidate') return 'candidate';
  return 'company';
}

export function getDashboardRouteForRole(role: UserRole): string {
  if (isAdminRole(role)) return '/';
  if (role === 'candidate') return '/dashboard';
  if (isEmployerRole(role)) return '/employer/dashboard';
  if (isInternalHrManager(role)) return '/hr-manager/dashboard';
  return '/hr/dashboard';
}
