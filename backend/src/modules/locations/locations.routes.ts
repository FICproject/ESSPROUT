import { Router } from 'express';
import { locationCreateSchema } from '@essprout/schemas';
import { PERMISSIONS } from '@essprout/permissions';
import { LocationModel } from '../../database/models/Location.js';
import {
  authenticate,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.middleware.js';
import { recordAuditLog } from '../../services/audit.service.js';

export const locationsRouter = Router();

locationsRouter.get('/', async (req, res, next) => {
  try {
    const { country, state, district, q } = req.query;
    const filter: Record<string, unknown> = { isActive: true };
    if (country) filter.country = String(country);
    if (state) filter.state = String(state);
    if (district) filter.district = String(district);
    if (q) {
      const rx = { $regex: String(q), $options: 'i' };
      filter.$or = [{ cityTown: rx }, { district: rx }, { state: rx }, { pincode: rx }];
    }

    const locations = await LocationModel.find(filter)
      .sort({ state: 1, district: 1, cityTown: 1 })
      .limit(100)
      .lean();

    res.json({ success: true, message: 'Locations fetched', data: locations });
  } catch (err) {
    next(err);
  }
});

locationsRouter.get('/hierarchy', async (req, res, next) => {
  try {
    const { country = 'India', state, district } = req.query;
    if (!state) {
      const states = await LocationModel.distinct('state', {
        country: String(country),
        isActive: true,
      });
      res.json({ success: true, message: 'States fetched', data: states.sort() });
      return;
    }
    if (!district) {
      const districts = await LocationModel.distinct('district', {
        country: String(country),
        state: String(state),
        isActive: true,
      });
      res.json({ success: true, message: 'Districts fetched', data: districts.sort() });
      return;
    }
    const cities = await LocationModel.find({
      country: String(country),
      state: String(state),
      district: String(district),
      isActive: true,
    })
      .select('cityTown pincode displayLabel')
      .sort({ cityTown: 1 })
      .lean();
    res.json({ success: true, message: 'Cities fetched', data: cities });
  } catch (err) {
    next(err);
  }
});

locationsRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = locationCreateSchema.parse(req.body);
      const displayLabel = `${parsed.cityTown}, ${parsed.district}, ${parsed.state} - ${parsed.pincode}`;
      const location = await LocationModel.create({
        ...parsed,
        displayLabel,
        isActive: true,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'LOCATION_CREATED',
        targetType: 'Location',
        targetId: location.id,
      });

      res.status(201).json({ success: true, message: 'Location added', data: location });
    } catch (err) {
      next(err);
    }
  }
);

locationsRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.MANAGE_PLATFORM),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = locationCreateSchema.partial().parse(req.body);
      const location = await LocationModel.findByIdAndUpdate(req.params.id, parsed, { new: true });
      if (!location) {
        res.status(404).json({ success: false, message: 'Location not found' });
        return;
      }
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'LOCATION_UPDATED',
        targetType: 'Location',
        targetId: location.id,
      });
      res.json({ success: true, message: 'Location updated', data: location });
    } catch (err) {
      next(err);
    }
  }
);
