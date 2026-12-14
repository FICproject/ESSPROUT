import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { API_PREFIX } from '@essprout/constants';
import { authRouter } from './modules/auth/auth.routes.js';
import { jobsRouter } from './modules/jobs/jobs.routes.js';
import { applicationsRouter } from './modules/applications/applications.routes.js';
import { candidatesRouter } from './modules/candidates/candidates.routes.js';
import { companiesRouter } from './modules/companies/companies.routes.js';
import { paymentsRouter } from './modules/payments/payments.routes.js';
import { errorHandler } from './middleware/error.middleware.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'essprout-api' });
  });

  app.use(`${API_PREFIX}/auth`, authRouter);
  app.use(`${API_PREFIX}/jobs`, jobsRouter);
  app.use(`${API_PREFIX}/applications`, applicationsRouter);
  app.use(`${API_PREFIX}/candidates`, candidatesRouter);
  app.use(`${API_PREFIX}/companies`, companiesRouter);
  app.use(`${API_PREFIX}/payments`, paymentsRouter);

  app.use(errorHandler);
  return app;
}
