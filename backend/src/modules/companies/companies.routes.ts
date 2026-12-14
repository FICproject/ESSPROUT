import { Router } from 'express';
import { Company } from '../../database/models/Company.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';

export const companiesRouter = Router();

companiesRouter.get('/', async (_req, res, next) => {
  try {
    const companies = await Company.find({ verificationStatus: 'approved' }).limit(20).sort({ createdAt: -1 });
    res.json({ success: true, message: 'Companies fetched', data: companies });
  } catch (err) {
    next(err);
  }
});

companiesRouter.post('/', authenticate, authorize('company_owner'), async (req, res, next) => {
  try {
    const company = await Company.create({ ...req.body, ownerId: req.user!.userId });
    res.status(201).json({ success: true, message: 'Company registered', data: company });
  } catch (err) {
    next(err);
  }
});
