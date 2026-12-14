import { Router } from 'express';
import { createJobSchema } from '@essprout/schemas';
import { JobModel } from '../../database/models/Job.js';
import { authenticate, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.middleware.js';

export const jobsRouter = Router();

jobsRouter.get('/', async (req, res, next) => {
  try {
    const { q, location, category, classification, page = '1', limit = '20' } = req.query;
    const filter: Record<string, unknown> = { status: 'Published', isDeleted: false };
    if (q) filter.title = { $regex: String(q), $options: 'i' };
    if (location) filter.location = String(location);
    if (category) filter.category = String(category);
    if (classification) filter.classification = String(classification);

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));

    const [items, total] = await Promise.all([
      JobModel.find(filter)
        .populate('companyId', 'name logoUrl')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      JobModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      message: 'Jobs fetched',
      data: items,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get('/locations', async (_req, res, next) => {
  try {
    const locations = await JobModel.distinct('location', { status: 'Published', isDeleted: false });
    res.json({ success: true, message: 'Locations fetched', data: locations });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post('/', authenticate, requirePermission('job:create'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createJobSchema.parse(req.body);
    if (!req.user?.companyId) {
      res.status(400).json({ success: false, message: 'Company context required' });
      return;
    }
    const job = await JobModel.create({
      ...parsed,
      companyId: req.user.companyId,
      createdBy: req.user.id,
      status: 'Pending Approval',
    });
    res.status(201).json({ success: true, message: 'Job submitted for Company Owner approval', data: job });
  } catch (err) {
    next(err);
  }
});
