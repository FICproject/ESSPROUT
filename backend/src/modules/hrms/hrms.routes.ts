import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import {
  branchSchema,
  employeeSchema,
  hrmsTaskSchema,
  leaveDecisionSchema,
  leaveRequestSchema,
} from '@essprout/schemas';
import { LEAVE_TRANSITIONS } from '@essprout/constants';
import { INTERNAL_ROLES, PERMISSIONS } from '@essprout/permissions';
import {
  Attendance,
  Branch,
  DepartmentModel,
  Employee,
  HrmsTask,
  LeaveRequest,
  PayrollPeriodModel,
  PerformanceReviewModel,
  SalaryStructureModel,
  TargetModel,
  TeamModel,
} from '../../database/models/Hrms.js';
import { UserModel } from '../../database/models/User.js';
import { SessionModel } from '../../database/models/Identity.js';
import {
  CandidateSubmission,
  CounsellingSession,
  ScreeningReview,
} from '../../database/models/ManagedRecruitment.js';
import { Interview } from '../../database/models/Interview.js';
import { OfferModel, PlacementModel } from '../../database/models/OfferPlacement.js';
import {
  authenticate,
  authorizeRoles,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { assertValidTransition } from '../../services/transition.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import { getEmployeeScopeFilter, getScopedInternalUserIds } from '../../services/rbac.service.js';
import { dispatchNotification } from '../../services/notification.service.js';

export const hrmsRouter = Router();

function getISTDateKey(date = new Date()): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

hrmsRouter.use(authenticate, authorizeRoles(...INTERNAL_ROLES, 'super_admin'));

// --- Organisation Structure ---
hrmsRouter.get('/branches', async (_req, res, next) => {
  try {
    const branches = await Branch.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json({ success: true, message: 'Branches fetched', data: branches });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/branches',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = branchSchema.parse(req.body);
      const branch = await Branch.create(parsed);
      res.status(201).json({ success: true, message: 'Branch created', data: branch });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.get('/departments', async (_req, res, next) => {
  try {
    const items = await DepartmentModel.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json({ success: true, message: 'Departments fetched', data: items });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/departments',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req, res, next) => {
    try {
      const parsed = z.object({ name: z.string().min(2), code: z.string().min(2), headUserId: z.string().optional() }).parse(req.body);
      const dept = await DepartmentModel.create(parsed);
      res.status(201).json({ success: true, message: 'Department created', data: dept });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.get('/teams', async (_req, res, next) => {
  try {
    const items = await TeamModel.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json({ success: true, message: 'Teams fetched', data: items });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/teams',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req, res, next) => {
    try {
      const parsed = z.object({ name: z.string().min(2), departmentId: z.string().optional(), branchId: z.string().optional(), leaderUserId: z.string().optional() }).parse(req.body);
      const team = await TeamModel.create(parsed);
      res.status(201).json({ success: true, message: 'Team created', data: team });
    } catch (err) {
      next(err);
    }
  }
);

// --- Employee Lifecycle ---
hrmsRouter.get('/employees', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopeFilter = getEmployeeScopeFilter(req.user!);
    const employees = await Employee.find(scopeFilter)
      .populate('userId', 'fullName email phone role isActive')
      .populate('branchId', 'name code location')
      .populate('reportingManagerId', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Employees fetched', data: employees });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/employees',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = employeeSchema.parse(req.body);
      const employeeCode =
        parsed.employeeCode ||
        `EMP-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
      const employee = await Employee.create({ ...parsed, employeeCode });
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'EMPLOYEE_ONBOARDED',
        targetType: 'Employee',
        targetId: employee.id,
        requestId: req.requestId,
      });
      res.status(201).json({ success: true, message: 'Employee onboarded', data: employee });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.patch(
  '/employees/:id/transfer',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          branchId: z.string().optional(),
          team: z.string().optional(),
          designation: z.string().optional(),
          reason: z.string().min(3),
        })
        .parse(req.body);

      const emp = await Employee.findById(req.params.id);
      if (!emp) {
        res.status(404).json({ success: false, message: 'Employee not found' });
        return;
      }

      emp.transferHistory.push({
        fromBranch: emp.branchId?.toString(),
        toBranch: parsed.branchId ?? emp.branchId?.toString(),
        fromTeam: emp.team,
        toTeam: parsed.team ?? emp.team,
        fromDesignation: emp.designation,
        toDesignation: parsed.designation ?? emp.designation,
        effectiveAt: new Date(),
        changedBy: req.user!.id as unknown as typeof emp.userId,
        reason: parsed.reason,
      });

      if (parsed.branchId) emp.branchId = parsed.branchId as unknown as typeof emp.branchId;
      if (parsed.team) emp.team = parsed.team;
      if (parsed.designation) emp.designation = parsed.designation;
      await emp.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'EMPLOYEE_TRANSFERRED',
        targetType: 'Employee',
        targetId: emp.id,
        requestId: req.requestId,
        reason: parsed.reason,
      });

      res.json({ success: true, message: 'Employee transferred', data: emp });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.post('/employees/me/resign', async (req: AuthenticatedRequest & RequestWithId, res, next) => {
  try {
    const parsed = z
      .object({
        lastWorkingDate: z.string().min(1),
        handoverNotes: z.string().min(5),
      })
      .parse(req.body);

    const emp = await Employee.findOneAndUpdate(
      { userId: req.user!.id },
      {
        resignation: {
          status: 'submitted',
          submittedAt: new Date(),
          lastWorkingDate: new Date(parsed.lastWorkingDate),
          handoverNotes: parsed.handoverNotes,
        },
      },
      { new: true }
    );
    if (!emp) {
      res.status(404).json({ success: false, message: 'Employee record not found' });
      return;
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: 'EMPLOYEE_RESIGNATION_SUBMITTED',
      targetType: 'Employee',
      targetId: emp.id,
      requestId: req.requestId,
    });

    res.json({ success: true, message: 'Resignation submitted', data: emp });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.patch(
  '/employees/:id/resignation-decision',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          status: z.enum(['approved', 'rejected', 'completed']),
          reason: z.string().optional(),
        })
        .parse(req.body);

      const emp = await Employee.findById(req.params.id);
      if (!emp) {
        res.status(404).json({ success: false, message: 'Employee not found' });
        return;
      }

      emp.resignation = {
        ...emp.resignation,
        status: parsed.status,
        approvedBy: req.user!.id as unknown as typeof emp.userId,
        approvedAt: new Date(),
      };

      // Automated access deactivation on exit completion while retaining employee records
      if (parsed.status === 'completed') {
        emp.status = 'exited';
        await UserModel.findByIdAndUpdate(emp.userId, {
          isActive: false,
          $unset: { refreshTokenHash: 1 },
        });
        await SessionModel.updateMany(
          { userId: emp.userId, isRevoked: false },
          { isRevoked: true, revokedAt: new Date() }
        );
      }
      await emp.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `EMPLOYEE_EXIT_${parsed.status.toUpperCase()}`,
        targetType: 'Employee',
        targetId: emp.id,
        requestId: req.requestId,
        reason: parsed.reason,
      });

      res.json({ success: true, message: `Resignation ${parsed.status}`, data: emp });
    } catch (err) {
      next(err);
    }
  }
);

// --- Attendance & Correction Workflow ---
hrmsRouter.get('/attendance/me', async (req: AuthenticatedRequest, res, next) => {
  try {
    const records = await Attendance.find({ userId: req.user!.id })
      .sort({ dateKey: -1 })
      .limit(31)
      .lean();
    res.json({ success: true, message: 'Attendance fetched', data: records });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post('/attendance/check-in', async (req: AuthenticatedRequest, res, next) => {
  try {
    const dateKey = getISTDateKey();
    const existing = await Attendance.findOne({ userId: req.user!.id, dateKey });
    if (existing) {
      res.status(409).json({ success: false, message: 'Already checked in today' });
      return;
    }
    const record = await Attendance.create({
      userId: req.user!.id,
      dateKey,
      checkInAt: new Date(),
      status: 'present',
    });
    res.status(201).json({ success: true, message: 'Checked in successfully', data: record });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post('/attendance/check-out', async (req: AuthenticatedRequest, res, next) => {
  try {
    const dateKey = getISTDateKey();
    const record = await Attendance.findOneAndUpdate(
      { userId: req.user!.id, dateKey },
      { checkOutAt: new Date() },
      { new: true }
    );
    if (!record) {
      res.status(404).json({ success: false, message: 'No check-in found for today' });
      return;
    }
    res.json({ success: true, message: 'Checked out successfully', data: record });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post('/attendance/:id/correction', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z
      .object({
        requestedCheckInAt: z.string().optional(),
        requestedCheckOutAt: z.string().optional(),
        reason: z.string().min(5),
      })
      .parse(req.body);

    const record = await Attendance.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      {
        correctionRequest: {
          requestedCheckInAt: parsed.requestedCheckInAt ? new Date(parsed.requestedCheckInAt) : undefined,
          requestedCheckOutAt: parsed.requestedCheckOutAt ? new Date(parsed.requestedCheckOutAt) : undefined,
          reason: parsed.reason,
          status: 'pending',
        },
      },
      { new: true }
    );
    if (!record) {
      res.status(404).json({ success: false, message: 'Attendance record not found' });
      return;
    }
    res.json({ success: true, message: 'Correction request submitted', data: record });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.patch(
  '/attendance/:id/correction-decision',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z.object({ status: z.enum(['approved', 'rejected']) }).parse(req.body);
      const record = await Attendance.findById(req.params.id);
      if (!record || !record.correctionRequest) {
        res.status(404).json({ success: false, message: 'Correction request not found' });
        return;
      }

      record.correctionRequest.status = parsed.status;
      record.correctionRequest.reviewedBy = req.user!.id as unknown as typeof record.userId;
      record.correctionRequest.reviewedAt = new Date();
      if (parsed.status === 'approved') {
        if (record.correctionRequest.requestedCheckInAt) {
          record.checkInAt = record.correctionRequest.requestedCheckInAt;
        }
        if (record.correctionRequest.requestedCheckOutAt) {
          record.checkOutAt = record.correctionRequest.requestedCheckOutAt;
        }
      }
      await record.save();

      await recordAuditLog({
        actorId: req.user!.id,
        action: `ATTENDANCE_CORRECTION_${parsed.status.toUpperCase()}`,
        targetType: 'Attendance',
        targetId: record.id,
        requestId: req.requestId,
      });

      res.json({ success: true, message: `Correction ${parsed.status}`, data: record });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.get('/attendance/report', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopedIds = await getScopedInternalUserIds(req.user!);
    const periodKey = req.query.periodKey
      ? String(req.query.periodKey)
      : new Date().toISOString().slice(0, 7);
    const filter: Record<string, unknown> = { dateKey: { $regex: `^${periodKey}` } };
    if (scopedIds !== null) filter.userId = { $in: scopedIds };
    const records = await Attendance.find(filter)
      .populate('userId', 'fullName email')
      .sort({ dateKey: -1 })
      .lean();
    res.json({ success: true, message: 'Attendance report fetched', data: records });
  } catch (err) {
    next(err);
  }
});

// --- Leaves & Balances ---
hrmsRouter.get('/leaves', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopedUserIds = await getScopedInternalUserIds(req.user!);
    const filter = scopedUserIds === null ? {} : { userId: { $in: scopedUserIds } };
    const leaves = await LeaveRequest.find(filter)
      .populate('userId', 'fullName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Leave requests fetched', data: leaves });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.get('/leaves/calendar', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopedUserIds = await getScopedInternalUserIds(req.user!);
    const filter: Record<string, unknown> = { status: { $in: ['pending', 'approved'] } };
    if (scopedUserIds !== null) filter.userId = { $in: scopedUserIds };
    const leaves = await LeaveRequest.find(filter)
      .populate('userId', 'fullName email')
      .sort({ startDate: 1 })
      .lean();
    res.json({ success: true, message: 'Team leave calendar fetched', data: leaves });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post('/leaves', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = leaveRequestSchema.parse(req.body);
    const start = new Date(parsed.startDate);
    const end = new Date(parsed.endDate);
    const daysCount = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1);

    const leave = await LeaveRequest.create({
      userId: req.user!.id,
      leaveType: parsed.leaveType,
      isEmergency: parsed.isEmergency,
      permissionHours: parsed.permissionHours,
      startDate: start,
      endDate: end,
      daysCount,
      reason: parsed.reason,
      status: 'pending',
    });
    res.status(201).json({ success: true, message: 'Leave request submitted', data: leave });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.patch(
  '/leaves/:id/decision',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = leaveDecisionSchema.parse(req.body);
      const leave = await LeaveRequest.findById(req.params.id);
      if (!leave) {
        res.status(404).json({ success: false, message: 'Leave request not found' });
        return;
      }

      assertValidTransition(LEAVE_TRANSITIONS, leave.status, parsed.status, 'leave request');

      const prevStatus = leave.status;
      leave.status = parsed.status;
      leave.reviewedBy = req.user!.id as unknown as typeof leave.userId;
      leave.decisionReason = parsed.reason;
      await leave.save();

      if (leave.leaveType !== 'emergency') {
        const balanceField = `leaveBalances.${leave.leaveType}`;
        if (parsed.status === 'approved' && prevStatus === 'pending') {
          await Employee.findOneAndUpdate(
            { userId: leave.userId },
            { $inc: { [balanceField]: -leave.daysCount } }
          );
        } else if (parsed.status === 'cancelled' && prevStatus === 'approved') {
          await Employee.findOneAndUpdate(
            { userId: leave.userId },
            { $inc: { [balanceField]: leave.daysCount } }
          );
        }
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: `LEAVE_${parsed.status.toUpperCase()}`,
        targetType: 'LeaveRequest',
        targetId: leave.id,
        requestId: req.requestId,
        reason: parsed.reason,
      });

      await dispatchNotification({
        userId: leave.userId.toString(),
        eventKey: `LEAVE_${parsed.status.toUpperCase()}`,
        title: `Leave Request ${parsed.status}`,
        message: `Your ${leave.leaveType} leave request has been ${parsed.status}.`,
        type: 'system',
      });

      res.json({ success: true, message: `Leave ${parsed.status}`, data: leave });
    } catch (err) {
      next(err);
    }
  }
);

// --- Tasks, Configurable Targets & Live Role-Specific KPIs ---
hrmsRouter.get('/tasks', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopedUserIds = await getScopedInternalUserIds(req.user!);
    const filter: Record<string, unknown> =
      scopedUserIds === null
        ? {}
        : { $or: [{ assignedTo: { $in: scopedUserIds } }, { assignedBy: req.user!.id }] };
    if (req.query.overdue === 'true') {
      filter.dueDate = { $lt: new Date() };
      filter.status = { $ne: 'completed' };
    }
    const tasks = await HrmsTask.find(filter)
      .populate('assignedTo', 'fullName email')
      .populate('comments.authorId', 'fullName')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Tasks fetched', data: tasks });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/tasks',
  authorizeRoles('super_admin', 'admin', 'hr_head', 'recruitment_manager', 'hr_operations_manager', 'team_leader'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = hrmsTaskSchema.parse(req.body);
      const scopedIds = await getScopedInternalUserIds(req.user!);
      if (scopedIds !== null && !scopedIds.includes(parsed.assignedTo)) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: cannot assign tasks outside your organisational scope',
        });
        return;
      }
      const task = await HrmsTask.create({
        ...parsed,
        dueDate: parsed.dueDate ? new Date(parsed.dueDate) : undefined,
        assignedBy: req.user!.id,
      });
      await dispatchNotification({
        userId: parsed.assignedTo,
        eventKey: 'HRMS_TASK_ASSIGNED',
        title: 'New Task Assigned',
        message: `Task assigned to you: ${task.title}`,
        type: 'system',
      });
      res.status(201).json({ success: true, message: 'Task assigned', data: task });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.patch(
  '/tasks/:id/assign',
  authorizeRoles('super_admin', 'admin', 'hr_head', 'recruitment_manager', 'hr_operations_manager', 'team_leader'),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z.object({ assignedTo: z.string().min(1), reason: z.string().optional() }).parse(req.body);
      const scopedIds = await getScopedInternalUserIds(req.user!);
      if (scopedIds !== null && !scopedIds.includes(parsed.assignedTo)) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: cannot reassign tasks outside your organisational scope',
        });
        return;
      }

      const task = await HrmsTask.findByIdAndUpdate(
        req.params.id,
        { assignedTo: parsed.assignedTo, assignedBy: req.user!.id },
        { new: true }
      );
      if (!task) {
        res.status(404).json({ success: false, message: 'Task not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'TASK_REASSIGNED',
        targetType: 'HrmsTask',
        targetId: task.id,
        requestId: req.requestId,
        reason: parsed.reason,
        afterSummary: { assignedTo: parsed.assignedTo },
      });

      res.json({ success: true, message: 'Task reassigned', data: task });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.patch('/tasks/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z.object({ status: z.enum(['todo', 'in_progress', 'completed']) }).parse(req.body);
    const task = await HrmsTask.findByIdAndUpdate(
      req.params.id,
      { status: parsed.status },
      { new: true }
    );
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }
    res.json({ success: true, message: 'Task status updated', data: task });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post('/tasks/:id/comments', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = z.object({ text: z.string().min(1) }).parse(req.body);
    const task = await HrmsTask.findByIdAndUpdate(
      req.params.id,
      { $push: { comments: { authorId: req.user!.id, text: parsed.text, createdAt: new Date() } } },
      { new: true }
    );
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }
    res.status(201).json({ success: true, message: 'Comment added', data: task });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.get('/targets', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.periodKey) filter.periodKey = String(req.query.periodKey);
    if (req.query.roleCode) filter.roleCode = String(req.query.roleCode);
    const targets = await TargetModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, message: 'Targets fetched', data: targets });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/targets',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          roleCode: z.string().optional(),
          team: z.string().optional(),
          employeeUserId: z.string().optional(),
          periodKey: z.string().min(4),
          metricKey: z.string().min(2),
          targetValue: z.number().min(0),
          unit: z.string().default('count'),
        })
        .parse(req.body);
      const target = await TargetModel.create({ ...parsed, createdBy: req.user!.id });
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'KPI_TARGET_CONFIGURED',
        targetType: 'Target',
        targetId: target.id,
        requestId: req.requestId,
      });
      res.status(201).json({ success: true, message: 'Target configured', data: target });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.get('/performance/live', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.query.userId ? String(req.query.userId) : req.user!.id;
    const scopedIds = await getScopedInternalUserIds(req.user!);
    if (scopedIds !== null && !scopedIds.includes(userId)) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: cannot view performance metrics outside your organisational scope',
      });
      return;
    }
    const periodKey = req.query.periodKey
      ? String(req.query.periodKey)
      : new Date().toISOString().slice(0, 7);

    const targetUser = await UserModel.findById(userId).select('role fullName').lean();
    if (!targetUser) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    // Compute real event metrics per role from database events
    const [
      submissionsCreated,
      submissionsProgressed,
      counsellingSessions,
      screeningReviews,
      interviewsTotal,
      offersReleased,
      placementsClosed,
      tasksCompleted,
      configuredTargets,
    ] = await Promise.all([
      CandidateSubmission.countDocuments({ recruiterId: userId }),
      CandidateSubmission.countDocuments({
        recruiterId: userId,
        stage: { $in: ['submitted', 'interview', 'selected', 'offer', 'joined'] },
      }),
      CounsellingSession.countDocuments({ counsellorId: userId }),
      ScreeningReview.countDocuments({ reviewerId: userId }),
      Interview.countDocuments({ status: { $in: ['scheduled', 'completed'] } }),
      OfferModel.countDocuments({ createdBy: userId }),
      PlacementModel.countDocuments({ closedBy: userId, status: 'closed' }),
      HrmsTask.countDocuments({ assignedTo: userId, status: 'completed' }),
      TargetModel.find({
        periodKey,
        $or: [{ employeeUserId: userId }, { roleCode: targetUser.role }],
      }).lean(),
    ]);

    const metrics = {
      submissionsCreated,
      submissionsProgressed,
      counsellingSessions,
      screeningReviews,
      interviewsTotal,
      offersReleased,
      placementsClosed,
      tasksCompleted,
    };

    res.json({
      success: true,
      message: 'Live performance metrics computed',
      data: {
        userId,
        fullName: targetUser.fullName,
        role: targetUser.role,
        periodKey,
        metrics,
        configuredTargets,
      },
    });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.get('/performance/reviews', async (req: AuthenticatedRequest, res, next) => {
  try {
    const scopedIds = await getScopedInternalUserIds(req.user!);
    const filter = scopedIds === null ? {} : { employeeUserId: { $in: scopedIds } };
    const reviews = await PerformanceReviewModel.find(filter)
      .populate('employeeUserId', 'fullName email')
      .populate('reviewerId', 'fullName')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, message: 'Performance reviews fetched', data: reviews });
  } catch (err) {
    next(err);
  }
});

hrmsRouter.post(
  '/performance/reviews',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          employeeUserId: z.string().min(1),
          periodKey: z.string().min(4),
          computedMetrics: z.record(z.number()).default({}),
          managerComments: z.string().min(3),
          rating: z.number().int().min(1).max(5),
        })
        .parse(req.body);
      const review = await PerformanceReviewModel.create({
        ...parsed,
        reviewerId: req.user!.id,
      });
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'PERFORMANCE_REVIEW_RECORDED',
        targetType: 'PerformanceReview',
        targetId: review.id,
        requestId: req.requestId,
      });
      res.status(201).json({ success: true, message: 'Performance review saved', data: review });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.get(
  '/exports/monthly',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req, res, next) => {
    try {
      const monthPrefix = req.query.periodKey
        ? String(req.query.periodKey)
        : new Date().toISOString().slice(0, 7);
      const [attendance, leaves, reviews] = await Promise.all([
        Attendance.find({ dateKey: { $regex: `^${monthPrefix}` } }).lean(),
        LeaveRequest.find().lean(),
        PerformanceReviewModel.find({ periodKey: monthPrefix }).lean(),
      ]);
      res.json({
        success: true,
        message: 'Monthly HRMS export generated',
        data: { periodKey: monthPrefix, attendance, leaves, reviews },
      });
    } catch (err) {
      next(err);
    }
  }
);

// --- Payroll Foundation (Policy-Configurable) ---
hrmsRouter.get(
  '/payroll/salary-structures',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (_req, res, next) => {
    try {
      const items = await SalaryStructureModel.find()
        .populate('employeeUserId', 'fullName email')
        .lean();
      res.json({ success: true, message: 'Salary structures fetched', data: items });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.post(
  '/payroll/salary-structures',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req, res, next) => {
    try {
      const parsed = z
        .object({
          employeeUserId: z.string().min(1),
          basicINR: z.number().min(0),
          hraINR: z.number().min(0).default(0),
          allowances: z.array(z.object({ name: z.string(), amountINR: z.number() })).default([]),
          deductions: z.array(z.object({ name: z.string(), amountINR: z.number() })).default([]),
          incentiveRuleNote: z.string().optional(),
        })
        .parse(req.body);
      const item = await SalaryStructureModel.create(parsed);
      res.status(201).json({ success: true, message: 'Salary structure saved', data: item });
    } catch (err) {
      next(err);
    }
  }
);

hrmsRouter.post(
  '/payroll/periods',
  requirePermission(PERMISSIONS.MANAGE_HRMS),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = z
        .object({
          periodKey: z.string().min(4),
          startDate: z.string().min(1),
          endDate: z.string().min(1),
        })
        .parse(req.body);

      const structures = await SalaryStructureModel.find().lean();
      const entries = await Promise.all(
        structures.map(async (s) => {
          const attendanceDays = await Attendance.countDocuments({
            userId: s.employeeUserId,
            dateKey: { $regex: `^${parsed.periodKey}` },
          });
          const allowanceTotal = s.allowances.reduce((acc, a) => acc + a.amountINR, 0);
          const deductionTotal = s.deductions.reduce((acc, d) => acc + d.amountINR, 0);
          const grossINR = s.basicINR + s.hraINR + allowanceTotal;
          return {
            employeeUserId: s.employeeUserId,
            attendanceDays,
            leaveDays: 0,
            grossINR,
            deductionsINR: deductionTotal,
            netINR: Math.max(0, grossINR - deductionTotal),
          };
        })
      );

      const period = await PayrollPeriodModel.create({
        periodKey: parsed.periodKey,
        startDate: new Date(parsed.startDate),
        endDate: new Date(parsed.endDate),
        entries,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'PAYROLL_PERIOD_GENERATED',
        targetType: 'PayrollPeriod',
        targetId: period.id,
        requestId: req.requestId,
      });

      res.status(201).json({ success: true, message: 'Payroll period generated', data: period });
    } catch (err) {
      next(err);
    }
  }
);
