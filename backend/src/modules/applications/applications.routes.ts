import { Router } from 'express';
import { Application } from '../../database/models/Application.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';

export const applicationsRouter = Router();

applicationsRouter.post('/', authenticate, authorize('candidate'), async (req, res, next) => {
  try {
    const { jobId, coverNote } = req.body;
    const application = await Application.create({
      jobId,
      candidateId: req.user!.userId,
      coverNote,
      status: 'applied',
    });
    res.status(201).json({ success: true, message: 'Application submitted', data: application });
  } catch (err) {
    next(err);
  }
});

applicationsRouter.get('/me', authenticate, authorize('candidate'), async (req, res, next) => {
  try {
    const apps = await Application.find({ candidateId: req.user!.userId })
      .populate('jobId', 'title location jobType classification')
      .sort({ createdAt: -1 });
    res.json({ success: true, message: 'Applications fetched', data: apps });
  } catch (err) {
    next(err);
  }
});

applicationsRouter.patch('/:id/status', authenticate, authorize('company_owner', 'employer_hr'), async (req, res, next) => {
  try {
    const { status, rejectionReason } = req.body;
    const app = await Application.findByIdAndUpdate(
      req.params.id,
      { status, rejectionReason },
      { new: true }
    );
    res.json({ success: true, message: 'Application status updated', data: app });
  } catch (err) {
    next(err);
  }
});
