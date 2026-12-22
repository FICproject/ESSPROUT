import { Router } from 'express';
import { SiteContentModel } from '../../database/models/SiteContent.js';
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware.js';

export const siteContentRouter = Router();

// Public endpoint used by the Candidate landing page & About/Premium pages
siteContentRouter.get('/', async (_req, res, next) => {
  try {
    const doc = await SiteContentModel.findOne({ key: 'landing' }).lean();
    res.json({ success: true, message: 'Site content fetched', data: doc || {} });
  } catch (err) {
    next(err);
  }
});

// Admin endpoint to update landing page & portal content
siteContentRouter.put(
  '/',
  authenticate,
  authorizeRoles('super_admin', 'admin'),
  async (req, res, next) => {
    try {
      const payload = { ...req.body, key: 'landing' };
      const doc = await SiteContentModel.findOneAndUpdate(
        { key: 'landing' },
        { $set: payload },
        { new: true, upsert: true }
      ).lean();
      res.json({ success: true, message: 'Landing page content updated successfully.', data: doc });
    } catch (err) {
      next(err);
    }
  }
);
