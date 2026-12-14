import { Router } from 'express';

export const openApiRouter = Router();

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ESSPROUT Platform API',
    version: '1.0.0',
    description:
      'India-first Job Portal, Managed Recruitment Consultancy, Optional Career Services, and Internal HRMS API.',
  },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/auth/register': { post: { summary: 'Register candidate or company owner with consents' } },
    '/auth/otp/request': { post: { summary: 'Request 6-digit OTP' } },
    '/auth/otp/verify': { post: { summary: 'Verify OTP' } },
    '/auth/login': { post: { summary: 'Login and issue JWT access + refresh tokens' } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token' } },
    '/auth/logout': { post: { summary: 'Revoke active session' } },
    '/auth/forgot-password': { post: { summary: 'Request password recovery OTP' } },
    '/auth/reset-password': { post: { summary: 'Reset password with OTP' } },
    '/auth/me': { get: { summary: 'Get authenticated user profile & permissions' } },
    '/locations': { get: { summary: 'Search India Location Master' }, post: { summary: 'Add location (Admin)' } },
    '/locations/hierarchy': { get: { summary: 'Get Country → State → District → City hierarchy' } },
    '/master-data/configs': { get: { summary: 'List configurable master data' }, post: { summary: 'Create master config' } },
    '/master-data/roles': { get: { summary: 'List 15 baseline roles and permission matrix' } },
    '/storage/signed-upload': { post: { summary: 'Generate expiring S3 upload URL & FileMetadata' } },
    '/storage/signed-download': { post: { summary: 'Generate expiring S3 download URL' } },
    '/jobs': { get: { summary: 'List published jobs' }, post: { summary: 'Create job (pending_approval)' } },
    '/jobs/{id}/decision': { patch: { summary: 'Approve, reject, or close job' } },
    '/applications': { post: { summary: 'Submit free candidate job application' } },
    '/recruitment/submissions': { get: { summary: 'List managed recruitment submissions' }, post: { summary: 'Create submission' } },
    '/offers': { post: { summary: 'Release direct or managed offer' } },
    '/placements/{id}/close': { patch: { summary: 'Close verified placement' } },
    '/hrms/attendance/check-in': { post: { summary: 'Record IST attendance check-in' } },
    '/notifications/push-token': { post: { summary: 'Register mobile push token (FCM)' } },
    '/reports/{module}': { get: { summary: 'Generate aggregated analytics report' } },
    '/admin/overview': { get: { summary: 'Super Admin platform metrics' } },
    '/admin/audit-logs': { get: { summary: 'Query immutable AuditLog records' } },
  },
};

openApiRouter.get('/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});

openApiRouter.get('/docs', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html>
<head><title>ESSPROUT API Docs</title></head>
<body style="font-family:system-ui;max-width:860px;margin:2rem auto;padding:0 1rem">
  <h1>ESSPROUT API v1 (OpenAPI 3.0.3)</h1>
  <p>JSON spec available at <a href="/api/v1/openapi.json">/api/v1/openapi.json</a></p>
  <pre style="background:#f7f8f6;padding:1rem;border-radius:8px;overflow:auto">${JSON.stringify(openApiSpec, null, 2)}</pre>
</body>
</html>`);
});
