import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '@essprout/permissions';
import { ConfigMasterModel, WorkflowDefinitionModel } from '../../database/models/MasterData.js';
import { PermissionModel, RoleModel } from '../../database/models/Identity.js';
import {
  authenticate,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import type { RequestWithId } from '../../middleware/requestId.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';

export const masterDataRouter = Router();

masterDataRouter.get('/configs', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.category) filter.category = String(req.query.category);
    const items = await ConfigMasterModel.find(filter)
      .sort({ category: 1, sortOrder: 1, label: 1 })
      .lean();
    res.json({ success: true, message: 'Master configs fetched', data: items });
  } catch (err) {
    next(err);
  }
});

const configCreateSchema = z.object({
  category: z.enum([
    'industry',
    'skill',
    'job_category',
    'status',
    'leave_type',
    'fee',
    'kpi_target',
    'platform_setting',
  ]),
  key: z.string().min(1),
  label: z.string().min(1),
  value: z.string().optional(),
  sortOrder: z.number().int().default(0),
});

masterDataRouter.post(
  '/configs',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = configCreateSchema.parse(req.body);
      const item = await ConfigMasterModel.create(parsed);
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'MASTER_CONFIG_CREATED',
        targetType: 'ConfigMaster',
        targetId: item.id,
        requestId: req.requestId,
        afterSummary: { category: item.category, key: item.key, label: item.label },
      });
      res.status(201).json({ success: true, message: 'Master config created', data: item });
    } catch (err) {
      next(err);
    }
  }
);

masterDataRouter.patch(
  '/configs/:id',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const parsed = configCreateSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body);
      const item = await ConfigMasterModel.findByIdAndUpdate(req.params.id, parsed, { new: true });
      if (!item) {
        res.status(404).json({ success: false, message: 'Master config not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'MASTER_CONFIG_UPDATED',
        targetType: 'ConfigMaster',
        targetId: item.id,
        requestId: req.requestId,
        afterSummary: parsed as Record<string, unknown>,
      });
      res.json({ success: true, message: 'Master config updated', data: item });
    } catch (err) {
      next(err);
    }
  }
);

masterDataRouter.delete(
  '/configs/:id',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest & RequestWithId, res, next) => {
    try {
      const item = await ConfigMasterModel.findByIdAndUpdate(
        req.params.id,
        { isActive: false },
        { new: true }
      );
      if (!item) {
        res.status(404).json({ success: false, message: 'Master config not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'MASTER_CONFIG_DEACTIVATED',
        targetType: 'ConfigMaster',
        targetId: item.id,
        requestId: req.requestId,
      });
      res.json({ success: true, message: 'Master config deactivated', data: item });
    } catch (err) {
      next(err);
    }
  }
);

masterDataRouter.get('/workflows', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.entity) filter.entity = String(req.query.entity);
    const workflows = await WorkflowDefinitionModel.find(filter).lean();
    res.json({ success: true, message: 'Workflow definitions fetched', data: workflows });
  } catch (err) {
    next(err);
  }
});

masterDataRouter.get(
  '/roles',
  authenticate,
  requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS),
  async (_req, res, next) => {
    try {
      const [roles, permissions] = await Promise.all([
        RoleModel.find().sort({ code: 1 }).lean(),
        PermissionModel.find().sort({ module: 1, code: 1 }).lean(),
      ]);
      res.json({ success: true, message: 'RBAC matrix fetched', data: { roles, permissions } });
    } catch (err) {
      next(err);
    }
  }
);
