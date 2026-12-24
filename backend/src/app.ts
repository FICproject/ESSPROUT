import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { API_PREFIX } from '@essprout/constants';
import { attachRequestId } from './middleware/requestId.middleware.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { locationsRouter } from './modules/locations/locations.routes.js';
import { masterDataRouter } from './modules/master-data/master-data.routes.js';
import { openApiRouter } from './modules/docs/openapi.routes.js';
import { storageRouter } from './modules/storage/storage.routes.js';
import { jobsRouter } from './modules/jobs/jobs.routes.js';
import { applicationsRouter } from './modules/applications/applications.routes.js';
import { interviewsRouter } from './modules/interviews/interviews.routes.js';
import { offersRouter, placementsRouter } from './modules/offers/outcomes.routes.js';
import { candidatesRouter } from './modules/candidates/candidates.routes.js';
import { companiesRouter } from './modules/companies/companies.routes.js';
import { recruitmentRouter } from './modules/recruitment/recruitment.routes.js';
import { hrmsRouter } from './modules/hrms/hrms.routes.js';
import { paymentsRouter } from './modules/payments/payments.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { siteContentRouter } from './modules/site-content/site-content.routes.js';
import { leadsExtractionRouter } from './modules/admin/leads-extraction.routes.js';
import { errorHandler } from './middleware/error.middleware.js';

export function createApp() {
  const app = express();

  app.use(attachRequestId);
  app.use(helmet());
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 500,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'essprout-api',
      dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  });

  app.use(`${API_PREFIX}/auth`, authRouter);
  app.use(`${API_PREFIX}/leads`, leadsExtractionRouter);
  app.use(`${API_PREFIX}/locations`, locationsRouter);
  app.use(`${API_PREFIX}/master-data`, masterDataRouter);
  app.use(`${API_PREFIX}`, openApiRouter);
  app.use(`${API_PREFIX}/storage`, storageRouter);
  app.use(`${API_PREFIX}/jobs`, jobsRouter);
  app.use(`${API_PREFIX}/applications`, applicationsRouter);
  app.use(`${API_PREFIX}/interviews`, interviewsRouter);
  app.use(`${API_PREFIX}/offers`, offersRouter);
  app.use(`${API_PREFIX}/placements`, placementsRouter);
  app.use(`${API_PREFIX}/candidates`, candidatesRouter);
  app.use(`${API_PREFIX}/companies`, companiesRouter);
  app.use(`${API_PREFIX}/recruitment`, recruitmentRouter);
  app.use(`${API_PREFIX}/hrms`, hrmsRouter);
  app.use(`${API_PREFIX}/payments`, paymentsRouter);
  app.use(`${API_PREFIX}/notifications`, notificationsRouter);
  app.use(`${API_PREFIX}/reports`, reportsRouter);
  app.use(`${API_PREFIX}/admin`, adminRouter);
  app.use(`${API_PREFIX}/site-content`, siteContentRouter);

  app.use(errorHandler);
  return app;
}
