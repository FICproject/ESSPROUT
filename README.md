# ESSPROUT Platform (`essprout-platform`)

India-first Job Portal, Recruitment Management, Career Services & HRMS Monorepo.

## Architecture

- **Backend API**: `backend/` (`@essprout/api`) — Node.js, Express.js, TypeScript, Mongoose, Zod
- **Web Applications**:
  - `web-candidate/` — Public Landing Page & Candidate Portal
  - `web-employer/` — Company Owner & Employer HR Portal
  - `web-internal/` — Unified Internal HR, Managed Recruitment & HRMS Portal
  - `web-super-admin/` — Platform Super Admin Portal
- **Mobile Applications**:
  - `mobile-candidate/` — Candidate React Native App
  - `mobile-recruiter/` — Recruiter React Native App
- **Shared Packages**: `packages/` (`ui`, `types`, `schemas`, `api-client`, `permissions`, `constants`, `utils`, `design-tokens`, `config-typescript`)

## Getting Started

1. Copy `.env.example` to `.env` and fill in MongoDB Atlas, JWT, AWS S3, and Razorpay credentials.
2. Install dependencies: `pnpm install`
3. Run development servers: `pnpm dev`
4. Run typecheck & tests: `pnpm typecheck && pnpm test`
