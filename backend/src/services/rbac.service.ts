import type { EmployeeScope, UserRole } from '@essprout/types';
import {
  getDashboardRouteForRole,
  getEffectivePermissions,
  getPortalForRole,
  getUserCategory,
  isInternalRole,
} from '@essprout/permissions';
import { UserRoleModel } from '../database/models/Identity.js';
import { Employee } from '../database/models/Hrms.js';
import { CompanyBranchModel } from '../database/models/CompanyBranch.js';

export interface RequestUserContext {
  id: string;
  role: UserRole;
  roles: UserRole[];
  permissions: string[];
  companyId?: string;
  branchId?: string;
  assignedBranchIds?: string[];
  employeeScope?: EmployeeScope | null;
}

/**
 * Loads effective roles, permissions, and internal employee org scope for a user.
 * External employers (company_owner, employer_hr) never receive internal employeeScope.
 */
export async function resolveUserSecurityContext(user: {
  id?: string;
  _id?: { toString(): string };
  role: UserRole;
  companyId?: { toString(): string } | string;
}): Promise<{
  roles: UserRole[];
  permissions: string[];
  userType: ReturnType<typeof getUserCategory>;
  portal: ReturnType<typeof getPortalForRole>;
  dashboardRoute: string;
  employeeScope: EmployeeScope | null;
}> {
  const userId = user.id ?? user._id?.toString() ?? '';
  const roleSet = new Set<UserRole>([user.role]);

  if (isInternalRole(user.role)) {
    const extraRoles = await UserRoleModel.find({ userId, isActive: true }).lean();
    for (const r of extraRoles) {
      roleSet.add(r.roleCode);
    }
  }

  const roles = Array.from(roleSet);
  const permissions = getEffectivePermissions(roles);

  let employeeScope: EmployeeScope | null = null;
  if (isInternalRole(user.role)) {
    const emp = await Employee.findOne({ userId })
      .populate('branchId', 'name')
      .lean();
    if (emp) {
      const populatedBranch = emp.branchId as unknown as { _id?: { toString(): string }; name?: string } | undefined;
      employeeScope = {
        employeeId: emp._id.toString(),
        employeeCode: emp.employeeCode,
        branchId: populatedBranch?._id?.toString() ?? emp.branchId?.toString(),
        branchName: populatedBranch?.name,
        departmentId: emp.departmentId?.toString(),
        department: emp.department,
        teamId: emp.teamId?.toString(),
        team: emp.team,
        reportingManagerId: emp.reportingManagerId?.toString(),
        designation: emp.designation,
        status: emp.status,
      };
    }
  }

  return {
    roles,
    permissions,
    userType: getUserCategory(user.role),
    portal: getPortalForRole(user.role),
    dashboardRoute: getDashboardRouteForRole(user.role),
    employeeScope,
  };
}

/**
 * Computes MongoDB filter for Employee records based on role, branch, department, team, and manager relationship.
 */
export function getEmployeeScopeFilter(user: RequestUserContext): Record<string, unknown> {
  if (['super_admin', 'admin', 'hr_head', 'hr_operations_manager'].includes(user.role)) {
    return {};
  }

  const scope = user.employeeScope;

  if (user.role === 'recruitment_manager') {
    const orClauses: Record<string, unknown>[] = [
      { userId: user.id },
      { reportingManagerId: user.id },
    ];
    if (scope?.branchId) orClauses.push({ branchId: scope.branchId });
    if (scope?.departmentId) orClauses.push({ departmentId: scope.departmentId });
    else if (scope?.department) orClauses.push({ department: scope.department });
    return { $or: orClauses };
  }

  if (user.role === 'team_leader') {
    const orClauses: Record<string, unknown>[] = [
      { userId: user.id },
      { reportingManagerId: user.id },
    ];
    if (scope?.teamId) orClauses.push({ teamId: scope.teamId });
    else if (scope?.team) orClauses.push({ team: scope.team });
    return { $or: orClauses };
  }

  // Individual contributors and coordinators: self + any direct reports if assigned
  return {
    $or: [{ userId: user.id }, { reportingManagerId: user.id }],
  };
}

/**
 * Returns the list of internal user IDs visible to the current user, or null for org-wide access.
 */
export async function getScopedInternalUserIds(user: RequestUserContext): Promise<string[] | null> {
  if (['super_admin', 'admin', 'hr_head', 'hr_operations_manager'].includes(user.role)) {
    return null;
  }

  const filter = getEmployeeScopeFilter(user);
  const employees = await Employee.find(filter).select('userId').lean();
  const ids = new Set<string>([user.id]);
  for (const emp of employees) {
    ids.add(emp.userId.toString());
  }
  return Array.from(ids);
}

/**
 * Resolves the CompanyBranch IDs an actor is authorised to access.
 * Returns null if unrestricted across all company branches (company_owner, admin, super_admin, or legacy company with no branches).
 */
export async function getAuthorizedCompanyBranchIds(
  user: RequestUserContext
): Promise<string[] | null> {
  if (['super_admin', 'admin', 'company_owner'].includes(user.role)) {
    return null;
  }

  const isHrManager = ['hr_head', 'recruitment_manager', 'hr_operations_manager'].includes(user.role);
  if (isHrManager) {
    const set = new Set<string>(user.assignedBranchIds ?? []);
    const managedBranches = await CompanyBranchModel.find({
      hrManagerId: user.id,
      isActive: true,
    })
      .select('_id')
      .lean();
    for (const b of managedBranches) {
      set.add(b._id.toString());
    }
    if (set.size > 0) return Array.from(set);
    if (user.companyId) {
      const companyHasBranches = await CompanyBranchModel.exists({ companyId: user.companyId });
      return companyHasBranches ? [] : null;
    }
    return null;
  }

  if (user.branchId) {
    return [user.branchId];
  }
  if (user.companyId) {
    const companyHasBranches = await CompanyBranchModel.exists({ companyId: user.companyId });
    return companyHasBranches ? [] : null;
  }
  return null;
}
