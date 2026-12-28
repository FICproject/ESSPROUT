# ESSPROUT — Complete Website Workflow (A to Z)

This is the standalone, end-to-end (**A to Z**) functional and technical workflow for the **ESSPROUT web platform only**.

It covers all three websites and the centralized backend API:
1. **Candidate Website** (`candidate/`, port `3000`)
2. **Employer & Internal HR Website** (`employer/`, port `3001`)
3. **Super Admin Website** (`super-admin/`, port `3003`)
4. **Backend API** (`backend/`, port `5000`, base path `/api/v1`)

---

## 1. Platform Architecture & Request Flow

```mermaid
flowchart LR
    C[Candidate Website :3000] -->|@essprout/api-client| API[Backend API :5000 /api/v1]
    E[Employer & HR Website :3001] -->|@essprout/api-client| API
    A[Super Admin Website :3003] -->|@essprout/api-client| API
    API --> MW[JWT Auth + RBAC + Scope Middleware]
    MW --> MOD[Backend Domain Modules]
    MOD --> DB[(MongoDB Atlas + Audit Logs)]
```

### How Every Request Works
1. A user performs an action on one of the three websites (`candidate/`, `employer/`, or `super-admin/`).
2. The website calls `/api/v1/*` using `@essprout/api-client` with shared types (`@essprout/types`) and validation schemas (`@essprout/schemas`).
3. `backend/src/middleware/` verifies:
   - The user's JWT access token and active `SessionModel` record.
   - The user's role and permissions via `@essprout/permissions`.
   - Data isolation scope (company `companyId` for external users, or org/branch/team/assigned scope for internal users).
4. If denied, the backend returns `403 Forbidden`.
5. If allowed, the corresponding module in `backend/src/modules/` runs business logic, persists data in MongoDB Atlas, and writes audit log entries.

---

## 2. Website 1: Candidate Website (`candidate/` — Port `3000`)

**Who uses it:** Public visitors and `candidate` users.
**Local URL:** http://localhost:3000

### 2.1 Complete Route & Page Map

| Route | Component | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | `LandingPage` | Public | Home page, hero banners, featured sections |
| `/about` | `AboutPage` | Public | About ESSPROUT |
| `/jobs` | `JobsPage` | Public | Browse and filter all `published` jobs |
| `/hot-jobs` | `HotJobsPage` | Public | Browse featured / hot jobs |
| `/companies` | `CompaniesPage` | Public | Browse approved companies directory |
| `/companies/:id` | `CompanyProfilePage` | Public | View company details and its open jobs |
| `/plans/:audience` | `PlanSelectionPage` | Public | View and select subscription plans |
| `/subscriptions` | `SubscriptionsPage` | Public | Manage/explore subscription plans |
| `/register` | `RegisterPage` | Public | Candidate account registration |
| `/employer/register` | `EmployerRegisterPage` | Public | Entry point for employer registration |
| `/login` | `LoginPage` | Public | Candidate sign-in |
| `/dashboard` | `DashboardPage` | Protected (`candidate` only) | Personal dashboard, profile, applications, status tracking |
| `*` | `LandingPage` | Fallback | Redirects unknown routes to landing page |

### 2.2 Candidate A-to-Z Workflow
1. **Browse Public Content**: Visitor explores `/`, `/jobs`, `/hot-jobs`, `/companies`, `/companies/:id`, `/about`, and `/plans/:audience`.
2. **Register**: Candidate signs up at `/register` → `POST /api/v1/auth/register` (or `/auth/register/candidate`). Password is hashed with `bcryptjs` (cost 12) and a 6-digit OTP is generated.
3. **Verify OTP**: Candidate verifies the 6-digit OTP (`POST /api/v1/auth/otp/verify`, max 5 attempts, 10-minute expiry). Account becomes `isVerified = true`.
4. **Login**: Candidate signs in at `/login` → `POST /api/v1/auth/login`. Backend verifies `isActive` and `isVerified`, issues JWT access + refresh tokens, and creates a session.
5. **Protected Dashboard Access**: `CandidateProtectedRoute` checks for a valid `accessToken` and `user.role === 'candidate'`. Unauthorized users are redirected to `/login`.
6. **Complete Profile & Upload Resume**: Candidate updates profile details (`candidates` module) and uploads documents (`storage` module).
7. **Apply for Jobs**: Candidate views only `published` jobs and submits applications (`applications` module).
8. **Subscriptions / Payments**: Candidate can view and purchase plans via `/plans/:audience` and `/subscriptions` (`payments` module).
9. **Track Applications, Interviews & Offers**: Candidate monitors application statuses, scheduled interviews, and offers from `/dashboard`.

---

## 3. Website 2: Employer & Internal HR Website (`employer/` — Port `3001`)

**Who uses it:**
- **External Employer Roles:** `company_owner`, `employer_hr`
- **Internal HR Manager Roles:** `hr_head`, `recruitment_manager`, `hr_operations_manager`
- **Internal HR Staff Roles:** `team_leader`, `hr_coordinator`, `recruiter`, `counsellor`, `screening_executive`, `interview_coordinator`, `placement_executive`

**Local URL:** http://localhost:3001

### 3.1 Login, Registration & Admin Approval Gate
`LoginPage` in `employer/src/main.tsx` supports 5 modes: `login`, `register`, `otp`, `forgot`, and `reset`.

1. **Company Registration (`EmployerFullRegistrationForm`)**:
   - Registers a `company_owner` account and creates a pending `Company` record.
   - Sends a 6-digit verification OTP.
2. **OTP Verification**:
   - Verifies email via `POST /api/v1/auth/otp/verify`.
3. **Sign In & Role Check**:
   - Calls `POST /api/v1/auth/login`.
   - Rejects candidates and admins — only Employer and Internal HR roles may enter this portal.
4. **Mandatory Company Approval Check (External Employers Only)**:
   - After login, calls `GET /api/v1/companies/me`.
   - If `verificationStatus` / `status` is **not** `approved` or `verified`:
     - Session is immediately cleared.
     - If `rejected`, displays the rejection reason.
     - If `pending`, displays `"Your company is not approved yet (Pending Admin Approval)."`
   - Only approved companies can enter `/employer/dashboard`.
5. **Password Recovery**:
   - `forgot` sends a 6-digit recovery OTP (`POST /auth/forgot-password`).
   - `reset` verifies the OTP, sets the new password, and revokes all active sessions (`POST /auth/reset-password`).

### 3.2 External Employer Routes & Workflow (`company_owner`, `employer_hr`)

| Sidebar Module | Route | Who Can Access | Component / Work |
| :--- | :--- | :--- | :--- |
| **Overview** | `/employer/dashboard` | `company_owner`, `employer_hr` | `EmployerDashboardView` — KPIs, active jobs, pending approvals, applications, interviews |
| **HR Management** | `/employer/hr-management` | `manage:hr_accounts` (`company_owner`) | `HrManagementView` — Create/manage company `employer_hr` accounts |
| **Job Postings** | `/employer/job-postings` | `create:jobs` | `JobPostingsView` / `VacancyWizardModal` — Create and manage company job postings |
| **Applications** | `/employer/applications` | Both | `ApplicationsView` — Review candidates who applied to company jobs |
| **Interviews & Outcomes** | `/employer/interviews` | Both | `InterviewsOutcomesView` — Schedule interviews and track final outcomes |
| **Managed Requests** | `/employer/managed-requests` | Both | `ManagedRequestsView` — Submit/track managed recruitment requests |
| **Subscriptions** | `/employer/subscriptions` | `company_owner` | `EmployerSubscriptionsView` — View and manage company billing & plans |
| **Company Profile** | `/employer/company-profile` | `company_owner` | `CompanyProfileView` — Update company details and logo |

**Job Approval Workflow:**
```mermaid
flowchart LR
    HR[employer_hr creates job] --> PA[Status: pending_approval]
    PA --> REVIEW{company_owner / admin / hr_head reviews}
    REVIEW -->|Approve| PUB[Status: published]
    REVIEW -->|Reject| REJ[Status: rejected]
    PUB --> LIVE[Visible on candidate/ :3000]
```

### 3.3 Internal HR Manager & Staff Routes & Workflow

| Sidebar Module | Route | Allowed Roles / Permissions | Component / Work |
| :--- | :--- | :--- | :--- |
| **Overview (Manager)** | `/hr-manager/dashboard` | `hr_head`, `recruitment_manager`, `hr_operations_manager` | `HrManagerDashboardView` — Org/branch overview & KPIs |
| **Overview (Staff)** | `/hr/dashboard` | `team_leader`, `hr_coordinator`, `recruiter`, `counsellor`, `screening_executive`, `interview_coordinator`, `placement_executive` | `HrStaffDashboardView` — Personal assigned work & pipeline stats |
| **HR Employee Management** | `/employer/hr-management` | Internal Manager with `companyId` | Manage branch HR employees |
| **Branch Vacancies** | `/employer/job-postings` | Internal Manager with `companyId` + `create:jobs` | Manage branch vacancies |
| **Vacancy Approvals** | `/employer/job-approvals` | Internal Manager with `companyId` + `approve:jobs` | Approve/reject branch vacancies |
| **Branch Applications** | `/employer/applications` | Internal Manager with `companyId` | Review branch applications |
| **Branch Interviews** | `/employer/interviews` | Internal Manager with `companyId` | Coordinate branch interviews |
| **Sourcing & Follow-ups** | `/internal/sourcing` | `recruiter`, `team_leader`, `hr_coordinator` + `manage:recruitment_pipeline` | `SourcingAndFollowupsView` — Candidate sourcing and follow-up tracking |
| **Counselling & Screening** | `/internal/counselling` | `recruiter`, `counsellor`, `screening_executive`, `team_leader`, `hr_coordinator` + `manage:recruitment_pipeline` | `CounsellingAndScreeningView` — Candidate counselling and initial screening |
| **Interviews & Outcomes** | `/internal/interviews` | `manage:recruitment_pipeline` | Schedule interviews and track selection/placement outcomes |
| **Team Reports** | `/internal/reports` | Internal HR Managers | `HrManagerReportsView` — Team & recruitment performance reports |

*(Additional internal views available in codebase: `HrManagerRecruitmentView`, `HrManagerTeamTasksView`, `AttendanceAndLeavesView`, `HrmsAdminView`.)*

---

## 4. Website 3: Super Admin Website (`super-admin/` — Port `3003`)

**Who uses it:** `super_admin` and `admin` only.
**Local URL:** http://localhost:3003

### 4.1 Admin Login & Security
- `AdminLogin` supports `login`, `forgot`, and `reset` (OTP password reset).
- Only users where `isAdminRole(user.role)` is true can access this portal.
- Every route is wrapped in `PermissionGuard` checking the user's permission from `@essprout/permissions`.
- On page load, calls `GET /api/v1/auth/me` to validate the session; if invalid, clears session and returns to login.

### 4.2 Complete Route, Module & Permission Map

| Sidebar Module | Route | Required Permission | Component | A-to-Z Work |
| :--- | :--- | :--- | :--- | :--- |
| **Dashboard** | `/` | `manage:platform` | `DashboardView` | Platform-wide KPIs, metrics, and overview |
| **Employer Management** | `/company-onboarding` | `approve:companies` | `EmployersView` | Review pending companies, **approve** or **reject** (with reason) so employers can log in |
| **Job Management** | `/job-management` | `approve:jobs` | `JobsView` | View, approve, reject, or moderate all platform jobs |
| **Hot Jobs** | `/hot-jobs` | `approve:jobs` | `JobsView (hotOnly)` | Curate and manage featured hot jobs shown on `candidate/` |
| **Candidate Leads** | `/leads` | `manage:platform` | `CandidateLeadsView` | Review and extract candidate leads |
| **Candidates Management** | `/candidates` | `manage:platform` | `CandidatesManagementView` | View and manage registered candidate profiles |
| **Banners** | `/banners` | `manage:platform` | `BannersView` | Manage homepage/promotional banners displayed on `candidate/` |
| **Finance & Plans** | `/finance` | `manage:payments` | `FinanceView` | Manage pricing, subscription plans, and financial overview |
| **Transactions** | `/transactions` | `manage:payments` | `TransactionsView` | View and track payment transactions |
| **Notifications** | `/notifications` | `manage:platform` | `NotificationsView` | Send and manage platform notifications |
| **Reports & Analytics** | `/reports` | `view:audit_logs` | `ReportsView` | Platform-wide reports and analytics |
| **Audit Logs** | `/audit-logs` | `view:audit_logs` | `AuditLogsView` | Inspect security, login, status, and approval audit logs |
| **Settings & Master Data** | `/settings` | `manage:platform` | `SettingsView` | Manage locations, master data, and system settings |
| **Users (Direct Route)** | `/users` | `manage:platform` | `UsersView` | Create/manage internal, external & admin users, activate/suspend, toggle verify, assign roles |
| **Recruitment CRM (Direct Route)** | `/recruitment` | `manage:recruitment_pipeline` | `RecruitmentCrmView` | Oversee internal recruitment CRM |
| **HRMS (Direct Route)** | `/hrms` | `manage:hrms` | `HrmsView` | Oversee internal HRMS operations |

---

## 5. Centralised User, Auth & RBAC Endpoints

### 5.1 Auth Endpoints (`/api/v1/auth`)
- `POST /auth/register` — Register `candidate` or `company_owner` (creates pending company if `companyName` is provided).
- `POST /auth/register/candidate` — Candidate-only registration alias.
- `POST /auth/otp/request` — Request a new 6-digit OTP.
- `POST /auth/otp/verify` — Verify 6-digit OTP (max 5 attempts, 10-min expiry).
- `POST /auth/login` — Authenticate and issue JWT access/refresh tokens + `SessionModel`.
- `POST /auth/refresh` — Rotate refresh token and revoke previous session.
- `POST /auth/logout` — Revoke all active sessions for the user.
- `POST /auth/forgot-password` — Send 6-digit password recovery OTP.
- `POST /auth/reset-password` — Reset password using OTP and revoke active sessions.
- `GET /auth/me` — Fetch current user, roles, permissions, portal metadata, and org scope.

### 5.2 Admin User Management Endpoints (`/api/v1/admin/users`)
- `GET /admin/users` — List/search users with `assignedRoles`.
- `POST /admin/users` — Create internal, external, or admin user.
- `PATCH /admin/users/:id/status` — Activate or suspend user (suspension revokes active sessions immediately).
- `PATCH /admin/users/:id/verify` — Toggle `isVerified`.
- `PATCH /admin/users/:id/role` — Update primary role (enforces external vs internal separation).
- `POST /admin/users/:id/roles` & `DELETE /admin/users/:id/roles/:roleCode` — Multi-role assignment/revocation for internal employees.

---

## 6. Complete Backend Modules (`backend/src/modules/`)

| Module | File(s) | Responsibility |
| :--- | :--- | :--- |
| `admin` | `admin.routes.ts`, `leads-extraction.routes.ts`, `pricing.routes.ts` | User management, leads extraction, dynamic pricing |
| `applications` | `applications.routes.ts` | Candidate job applications & status tracking |
| `auth` | `auth.routes.ts`, `auth.test.ts` | Registration, OTP, login, sessions, password reset |
| `candidates` | `candidates.routes.ts` | Candidate profiles |
| `companies` | `companies.routes.ts` | Company onboarding, profile, verification status |
| `docs` | `openapi.routes.ts` | OpenAPI docs at `/api/v1/docs` |
| `hrms` | `hrms.routes.ts` | Internal HRMS operations |
| `interviews` | `interviews.routes.ts` | Interview scheduling & coordination |
| `jobs` | `jobs.routes.ts` | Job creation, approval, rejection, publishing, hot jobs |
| `locations` | `locations.routes.ts` | City/state/location master data |
| `master-data` | `master-data.routes.ts` | Shared platform master data |
| `notifications` | `notifications.routes.ts` | Platform notifications |
| `offers` | `outcomes.routes.ts` | Offers & placement outcomes |
| `payments` | `payments.routes.ts` | Plans, subscriptions, Razorpay payments, transactions |
| `recruitment` | `recruitment.routes.ts` | Internal recruitment pipeline |
| `reports` | `reports.routes.ts` | Analytics & reporting |
| `site-content` | `site-content.routes.ts` | Banners and public CMS content |
| `storage` | `storage.routes.ts` | File uploads (resumes, logos, documents) |

---

## 7. Data Isolation Rules

1. **External Company Users (`company_owner`, `employer_hr`)**:
   - Strictly scoped to `req.user.companyId`.
   - Cannot access other companies' jobs, applications, or `/hrms/*`, `/recruitment/*`, `/admin/*`.
2. **Internal Employees**:
   - `super_admin`, `admin`, `hr_head`, `hr_operations_manager` → Full internal organisation scope.
   - `recruitment_manager` → Scoped by `branchId`, `departmentId`/`department`, and `reportingManagerId`.
   - `team_leader` → Scoped by `teamId`/`team` and `reportingManagerId`.
   - `recruiter` & other HR staff → Scoped to self (`userId`), direct reports, and assigned work.
3. **End-to-End Business Lifecycle**:
   ```mermaid
   flowchart TD
       S1[1. Company Registers on employer/ :3001] --> S2[2. Owner Verifies OTP]
       S2 --> S3[3. Super Admin Approves Company on super-admin/ :3003]
       S3 --> S4[4. Company Owner Logs In & Creates Employer HR]
       S4 --> S5[5. Employer HR Creates Job -> pending_approval]
       S5 --> S6[6. Company Owner / Admin Approves Job -> published]
       S6 --> S7[7. Candidate Registers, Verifies OTP & Logs In on candidate/ :3000]
       S7 --> S8[8. Candidate Browses Published / Hot Jobs & Applies]
       S8 --> S9[9. Employer / Internal HR Screens, Schedules Interview & Sends Offer]
       S9 --> S10[10. Candidate Tracks Outcome & Placement Completed]
       S10 --> S11[11. Payments, Reports & Audit Logs Tracked on super-admin/ :3003]
   ```

---

## 8. Running the Websites Locally

Run from the project root (`d:\ESSPROUT`):
```bat
start.bat
```

| Service | Local URL |
| :--- | :--- |
| Backend API | http://localhost:5000/health |
| API Docs (OpenAPI) | http://localhost:5000/api/v1/docs |
| Candidate Website | http://localhost:3000 |
| Employer & Internal HR Website | http://localhost:3001 |
| Super Admin Website | http://localhost:3003 |
