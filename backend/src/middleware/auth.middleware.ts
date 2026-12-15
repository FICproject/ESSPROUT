import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UserRole } from '@essprout/types';
import { type Permission } from '@essprout/permissions';
import { UserModel } from '../database/models/User.js';
import { resolveUserSecurityContext, type RequestUserContext } from '../services/rbac.service.js';

export interface AuthenticatedRequest extends Request {
  user?: RequestUserContext;
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub: string;
      role: UserRole;
      companyId?: string;
    };

    const user = await UserModel.findOne({ _id: payload.sub, isDeleted: false })
      .select('role companyId branchId assignedBranchIds isActive isVerified')
      .lean();

    if (!user) {
      res.status(401).json({ success: false, message: 'User account no longer exists' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ success: false, message: 'Account is suspended or inactive' });
      return;
    }
    if (!user.isVerified) {
      res.status(403).json({ success: false, message: 'Account is not verified' });
      return;
    }

    const context = await resolveUserSecurityContext({
      id: user._id.toString(),
      role: user.role,
      companyId: user.companyId,
    });

    req.user = {
      id: user._id.toString(),
      role: user.role,
      roles: context.roles,
      permissions: context.permissions,
      companyId: user.companyId?.toString(),
      branchId: user.branchId?.toString(),
      assignedBranchIds: (user.assignedBranchIds ?? []).map((b) => b.toString()),
      employeeScope: context.employeeScope,
    };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !req.user.permissions.includes(permission)) {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

export function authorizeRoles(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !req.user.roles.some((r) => roles.includes(r))) {
      res.status(403).json({ success: false, message: 'Forbidden for your role' });
      return;
    }
    next();
  };
}
