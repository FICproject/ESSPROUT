# ESSPROUT — Detailed Website & Platform Workflow

This document describes the complete **website-only** architecture, routes, backend modules, authentication/RBAC rules, and end-to-end role-based workflows for the **ESSPROUT** platform.

---

## 1. Monorepo Structure (Website Scope)

```text
ESSPROUT/
├── backend/                     # Centralized Express + TypeScript REST API (/api/v1, port 5000)
│   └── src/
│       ├── config/              # Environment & app configuration
│       ├── database/            # MongoDB Atlas connection & Mongoose setup
│       ├── middleware/          # Auth, RBAC, validation, error handling
│       ├── services/            # Shared business services (e.g., rbac.service.ts)
│       └── modules/             # Domain modules (18 feature modules)
│           ├── admin/           # Admin governance, leads extraction, pricing
│           ├── applications/    # Candidate job applications
│           ├── auth/            # Registration, OTP, login, refresh, logout, password reset
│           ├── candidates/      # Candidate profiles
│           ├── companies/       # Company onboarding & management
│           ├── docs/            # OpenAPI documentation (/api/v1/docs)
│           ├── hrms/            # Internal HRMS workflows
│           ├── interviews/      # Interview scheduling & coordination
│           ├── jobs/            # Job postings & mandatory approval workflow
│           ├── locations/       # Location master data
│           ├── master-data/     # Platform master data
│           ├── notifications/   # Notification delivery
│           ├── offers/          # Offers & hiring outcomes
│           ├── payments/        # Billing, subscriptions & Razorpay payments
│           ├── recruitment/     # Internal recruitment pipeline
│           ├── reports/         # Analytics & reporting
│           ├── site-content/    # CMS / public site content
│           └── storage/         # File uploads / AWS S3 storage
├── candidate/                   # Candidate & Public Website (port 3000)
│   └── src/pages/               # Landing, Jobs, Hot Jobs, Companies, Subscriptions, Auth, Dashboard
├── employer/                    # Employer & Internal HR Website (port 3001)
│   └── src/                     # Company Owner, Employer HR, HR Manager & HR Staff portals
├── super-admin/                 # Super Admin Website (port 3003)
│   └── src/                     # Platform governance, user/role management, approvals & reports
├── packages/                    # Shared monorepo packages
│   ├── api-client/              # Shared HTTP client for /api/v1
│   ├── config-typescript/       # Shared TS configs
│   ├── constants/               # Shared constants
│   ├── design-tokens/           # Shared UI design tokens
│   ├── permissions/             # @essprout/permissions (RBAC roles & permissions)
│   ├── schemas/                 # Shared Zod validation schemas
│   ├── types/                   # Shared TypeScript types
│   ├── ui/                      # Shared UI components
│   └── utils/                   # Shared utility functions
└── infrastructure/              # deployment/, nginx/
```

---

## 2. Website Applications Overview

| Website | Package | Directory | Port | Local URL | Allowed Roles | Default Dashboard Route |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Candidate Portal** | `@essprout/web-candidate` | `candidate/` | `3000` | http://localhost:3000 | `candidate` (plus public visitors) | `/dashboard` |
| **Employer & Internal HR Portal** | `@essprout/web-employer` | `employer/` | `3001` | http://localhost:3001 | **External:** `company_owner`, `employer_hr`<br>**HR Manager:** `hr_head`, `recruitment_manager`, `hr_operations_manager`<br>**HR Staff:** `team_leader`, `hr_coordinator`, `recruiter`, `counsellor`, `screening_executive`, `interview_coordinator`, `placement_executive` | `/employer/dashboard`<br>`/hr-manager/dashboard`<br>`/hr/dashboard` |
| **Super Admin Portal** | `@essprout/web-super-admin` | `super-admin/` | `3003` | http://localhost:3003 | `super_admin`, `admin` | `/` |
| **Backend API** | `@essprout/api` | `backend/` | `5000` | http://localhost:5000 | — | `/health`, `/api/v1/docs` |

---

## 3. End-to-End System & Request Flow

```mermaid
flowchart LR
    W1[candidate/ :3000] -->|@essprout/api-client| N[Nginx / API Gateway]
    W2[employer/ :3001] -->|@essprout/api-client| N
    W3[super-admin/ :3003] -->|@essprout/api-client| N
    N -->|/api/v1| M[Backend Middleware]
    M -->|authenticate + @essprout/permissions| R{RBAC & Scope Check}
    R -->|Denied| D[403 Forbidden]
    R -->|Allowed| MOD[Backend Modules]
    MOD --> DB[(MongoDB Atlas + Audit Logs)]
```

1. **Client Layer**: All three web apps (`candidate/`, `employer/`, `super-admin/`) communicate with `/api/v1` via `@essprout/api-client` using shared `@essprout/types` and `@essprout/schemas`.
2. **Gateway / Proxy**: Requests route through `infrastructure/nginx/essprout.conf` to `backend/` (port `5000`).
3. **Authentication & RBAC Middleware**: `backend/src/middleware/` verifies the JWT session and checks role permissions via `@essprout/permissions` and data scope via `backend/src/services/rbac.service.ts`.
4. **Domain Modules**: Business logic runs inside the corresponding module under `backend/src/modules/*`.
5. **Persistence & Auditing**: Mongoose persists documents in MongoDB Atlas with `ObjectId` references, indexes, and audit log entries.

---

## 4. Authentication, Session & Data Isolation Workflow

### 4.1 Authentication Endpoints (`/api/v1/auth`)
1. `POST /auth/register` — Registers `candidate` or `company_owner` (optional `companyName` creates a pending `Company`), hashes password with `bcryptjs` (cost 12), generates a 6-digit OTP, and records `OtpLogModel` + `AuditLog`.
2. `POST /auth/register/candidate` — Candidate-only registration alias.
3. `POST /auth/otp/request` — Issues a fresh 6-digit verification OTP.
4. `POST /auth/otp/verify` — Verifies OTP (max 5 attempts, 10-minute expiry) and sets `isVerified = true`.
5. `POST /auth/login` — Validates email/password, checks `isActive === true` (`403 ACCOUNT_SUSPENDED`) and `isVerified === true` (`403 ACCOUNT_UNVERIFIED`), issues JWT access + refresh tokens, creates `SessionModel`, and returns user info with `roles`, `permissions`, `userType`, `portal`, `dashboardRoute`, and `employeeScope`.
6. `POST /auth/refresh` — Rotates refresh token and revokes the previous session.
7. `POST /auth/logout` — Revokes all active `SessionModel` records for the user and writes `USER_LOGGED_OUT` audit log.
8. `POST /auth/forgot-password` / `POST /auth/reset-password` — Sends recovery OTP, updates password hash, and revokes all active sessions.
9. `GET /auth/me` — Returns current authenticated profile, effective permissions, portal metadata, and `employeeScope`.

### 4.2 Data Isolation Rules
- **External Company Isolation**: `company_owner` and `employer_hr` are strictly scoped to `req.user.companyId`. They cannot access `/hrms/*`, `/recruitment/*`, `/admin/*`, or other companies' jobs and applications.
- **Internal Employee Isolation**: Internal ESSPROUT employees cannot have a `companyId` and cannot access external `/companies/me` or `/jobs/company`.
- **Internal Org Scope (`rbac.service.ts`)**:
  - `super_admin`, `admin`, `hr_head`, `hr_operations_manager` → Full internal organisation scope.
  - `recruitment_manager` → Scoped by `branchId`, `departmentId`/`department`, and `reportingManagerId`.
  - `team_leader` → Scoped by `teamId`/`team` and `reportingManagerId`.
  - `recruiter` & other HR staff → Scoped to self (`userId`), direct reports (`reportingManagerId`), and assigned work (`assignedTo`, `assignedRecruiterId`).

---

## 5. Complete Role-Based Website Workflows

### 5.1 Candidate Website (`candidate/` — port `3000`)

**Available Pages (`candidate/src/pages/`):**
- Public: `LandingPage`, `AboutPage`, `JobsPage`, `HotJobsPage`, `CompaniesPage`, `CompanyProfilePage`, `SubscriptionsPage`, `PlanSelectionPage`
- Auth: `LoginPage`, `RegisterPage`, `EmployerRegisterPage`
- Authenticated: `DashboardPage`

**Step-by-Step Workflow:**
1. **Discover**: Browse public landing page, companies (`CompaniesPage` / `CompanyProfilePage`), jobs (`JobsPage`), and hot jobs (`HotJobsPage`).
2. **Register & Verify**: Sign up via `RegisterPage` → verify email with 6-digit OTP → log in via `LoginPage`.
3. **Profile Setup**: Complete candidate profile (`candidates` module) and upload documents via `storage` module.
4. **Browse & Apply**: View only `published` jobs (`jobs` module) and submit applications (`applications` module).
5. **Subscriptions / Plans**: View and select candidate plans via `SubscriptionsPage` and `PlanSelectionPage` (`payments` module).
6. **Track Progress**: Monitor application statuses, interviews, and offers from `DashboardPage` (`notifications`, `interviews`, `offers`).

### 5.2 Employer HR & Company Owner (`employer/` — port `3001`, `/employer/dashboard`)
1. **Register / Login**: Company owner registers via `EmployerRegisterPage` (or `employer/` login) and verifies OTP.
2. **Company Setup**: Create and manage company profile (`companies` module) and HR accounts (`manage:hr_accounts`).
3. **Mandatory Job Approval Workflow (`jobs` module)**:
   - `employer_hr` creates a job posting → saved as `pending_approval`.
   - `company_owner` reviews the job:
     - **Approve** → status becomes `published` (immediately visible on `candidate/`).
     - **Reject** → status becomes `rejected`.
4. **Review Applications**: View and manage candidate applications (`applications` module) strictly within their `companyId`.
5. **Payments & Billing**: Manage employer plans, invoices, and payments (`payments` module).

```mermaid
flowchart LR
    HR[Employer HR creates job] --> P[pending_approval]
    P --> CO{Company Owner}
    CO -->|Approve| PUB[published]
    CO -->|Reject| REJ[rejected]
    PUB --> CAND[Visible on candidate/ :3000]
```

### 5.3 Internal HR Managers & Staff (`employer/` — port `3001`)
- **HR Manager Portal (`/hr-manager/dashboard`)**: `hr_head`, `recruitment_manager`, `hr_operations_manager`
  - Oversee end-to-end recruitment pipeline (`recruitment` module), HRMS operations (`hrms` module), reporting (`reports` module), and job approvals (`hr_head`).
- **HR Staff Portal (`/hr/dashboard`)**: `team_leader`, `hr_coordinator`, `recruiter`, `counsellor`, `screening_executive`, `interview_coordinator`, `placement_executive`
  - Source and screen candidates (`candidates`, `applications`).
  - Schedule and coordinate interviews (`interviews`).
  - Manage offers and final placement outcomes (`offers`).
  - Communicate updates via notifications (`notifications`).

### 5.4 Super Admin Website (`super-admin/` — port `3003`)
1. **Login**: Authenticate with `super_admin` or `admin` role.
2. **Centralised User & Role Management (`/api/v1/admin/users`)**:
   - `GET /admin/users` — List/search users and `assignedRoles`.
   - `POST /admin/users` — Create internal, external, or admin users with optional org profile (`branchId`, `department`, `team`, `reportingManagerId`).
   - `PATCH /admin/users/:id/status` — Activate or suspend (`isActive`); suspension immediately revokes active sessions.
   - `PATCH /admin/users/:id/verify` — Toggle verification status (`isVerified`).
   - `PATCH /admin/users/:id/role` — Update primary role while enforcing external vs internal separation.
   - `POST /admin/users/:id/roles` & `DELETE /admin/users/:id/roles/:roleCode` — Multi-role assignment for internal employees.
3. **Platform Governance**:
   - Approve/manage companies (`companies`), oversee all jobs (`jobs`), pricing (`admin/pricing.routes.ts`), leads extraction (`admin/leads-extraction.routes.ts`).
   - Manage master data (`master-data`, `locations`), public CMS (`site-content`), payments (`payments`), reports (`reports`), and audit logs.

---

## 6. Role-by-Role Permissions Reference (`@essprout/permissions`)

### 6.1 External & Admin Roles

| Role | Website | Key Permissions | Responsibilities |
| :--- | :--- | :--- | :--- |
| `super_admin` | `super-admin/` | All (`manage:platform`, `approve:companies`, `approve:jobs`, `create:jobs`, `manage:hr_accounts`, `apply:jobs`, `manage:recruitment_pipeline`, `manage:hrms`, `manage:payments`) | Full platform governance, user/role management, approvals, pricing, CMS, payments, and audit logs. |
| `company_owner` | `employer/` | `approve:jobs`, `create:jobs`, `manage:hr_accounts` | Manage company profile & HR accounts, create jobs, approve/reject `employer_hr` jobs. |
| `employer_hr` | `employer/` | `create:jobs` | Create job postings (`pending_approval`) and manage company hiring workflow. |
| `candidate` | `candidate/` | `apply:jobs` | Complete profile, browse `published` jobs, apply, manage subscriptions, track status. |

### 6.2 Internal Operations Roles (`employer/`)

| Role | Portal Route | Permissions | Responsibilities |
| :--- | :--- | :--- | :--- |
| `hr_head` | `/hr-manager/dashboard` | `manage:recruitment_pipeline`, `manage:hrms`, `approve:jobs` | Oversee full recruitment pipeline, HRMS, and job approvals. |
| `recruitment_manager` | `/hr-manager/dashboard` | `manage:recruitment_pipeline` | Manage recruitment pipeline and teams within branch/department scope. |
| `hr_operations_manager` | `/hr-manager/dashboard` | `manage:hrms` | Manage internal HRMS operations and workflows. |
| `team_leader` | `/hr/dashboard` | `manage:recruitment_pipeline` | Lead assigned recruitment team and pipeline. |
| `hr_coordinator` | `/hr/dashboard` | `manage:recruitment_pipeline`, `manage:hrms` | Coordinate recruitment pipeline and HRMS activities. |
| `recruiter` | `/hr/dashboard` | `manage:recruitment_pipeline` | Source, screen, and progress candidates through the pipeline. |
| `counsellor` | `/hr/dashboard` | `manage:recruitment_pipeline` | Guide candidates through pipeline stages. |
| `screening_executive` | `/hr/dashboard` | `manage:recruitment_pipeline` | Screen candidate profiles and applications. |
| `interview_coordinator` | `/hr/dashboard` | `manage:recruitment_pipeline` | Schedule and coordinate interviews. |
| `placement_executive` | `/hr/dashboard` | `manage:recruitment_pipeline` | Handle offers, placements, and final hiring outcomes. |
| `finance_user` | — | `manage:payments` | Manage payments, billing, and financial transactions. |
| `support_user` | — | *(none)* | View-only / basic support access. |

---

## 7. Local Development & Deployment Workflow

### Local Startup (Windows)
Run from the repository root:
```bat
start.bat
```
This launches:
- Backend API: http://localhost:5000 (docs: http://localhost:5000/api/v1/docs)
- Candidate Website: http://localhost:3000
- Employer & Internal HR Website: http://localhost:3001
- Super Admin Website: http://localhost:3003

Or start individually:
```bash
npm run dev -w @essprout/api
npm run dev -w @essprout/web-candidate
npm run dev -w @essprout/web-employer
npm run dev -w @essprout/web-super-admin
```

### Infrastructure (`infrastructure/`)
- **`infrastructure/nginx/essprout.conf`**: Reverse proxy routing for `/api/v1` and the three frontend websites.
- **`infrastructure/deployment/ecosystem.config.cjs`**: PM2 process configuration for production deployment.
