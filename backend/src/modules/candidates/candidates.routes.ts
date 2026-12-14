import { Router } from 'express';
import { CandidateProfile } from '../../database/models/CandidateProfile.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';

export const candidatesRouter = Router();

candidatesRouter.get('/me', authenticate, authorize('candidate'), async (req, res, next) => {
  try {
    let profile = await CandidateProfile.findOne({ userId: req.user!.userId });
    if (!profile) {
      profile = await CandidateProfile.create({ userId: req.user!.userId, skills: [], preferredLocations: [] });
    }
    res.json({ success: true, message: 'Candidate profile fetched', data: profile });
  } catch (err) {
    next(err);
  }
});

candidatesRouter.put('/me', authenticate, authorize('candidate'), async (req, res, next) => {
  try {
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.user!.userId },
      req.body,
      { new: true, upsert: true }
    );
    res.json({ success: true, message: 'Candidate profile updated', data: profile });
  } catch (err) {
    next(err);
  }
});
