# ESSPROUT Phase 1: Authentication, RBAC & Data Isolation

## 1. Website Applications & Role Mapping

| Application | Port | Allowed Roles | Default Dashboard Route |
| :--- | :--- | :--- | :--- |
| **Admin Website** (`super-admin`) | `3003` | `super_admin`, `admin` | `/` |
| **Candidate Website** (`candidate`) | `3000` | `candidate` | `/dashboard` |
| **Employer & Internal HR Website** (`employer`) | `3001` | **Employer**: `company_owner`, `employer_hr`<br>**HR Manager**: `hr_head`, `recruitment_manager`, `hr_operations_manager`<br>**HR Staff**: `team_leader`, `hr_coordinator`, `recruiter`, `counsellor`, `screening_executive`, `interview_coordinator`, `placement_executive` | `/employer/dashboard`<br>`/hr-manager/dashboard`<br>`/hr/dashboard` |

## 2. Authentication Endpoints (`/api/v1/auth`)

- `POST /auth/register`: Registers `candidate` or `company_owner` (with optional `companyName` to create a pending `Company` record), hashes password with `bcryptjs` (cost 12), generates 6-digit OTP, records `OtpLogModel` and `AuditLog`.
- `POST /auth/register/candidate`: Candidate-only registration alias.
- `POST /auth/otp/request`: Issues a fresh 6-digit verification OTP.
- `POST /auth/otp/verify`: Verifies OTP (max 5 attempts, 10-minute expiry) and sets `isVerified = true`.
- `POST /auth/login`: Validates email + password, enforces `isActive === true` (`403 ACCOUNT_SUSPENDED`) and `isVerified === true` (`403 ACCOUNT_UNVERIFIED`), issues JWT access + refresh tokens, creates `SessionModel`, and returns `user` with `roles`, `permissions`, `userType`, `portal`, `dashboardRoute`, and `employeeScope`.
- `POST /auth/refresh`: Rotates refresh token and revokes prior session.
- `POST /auth/logout`: Requires `authenticate`, revokes all active `SessionModel` records for the user, and records `USER_LOGGED_OUT`.
- `POST /auth/forgot-password`: Sends 6-digit recovery OTP.
- `POST /auth/reset-password`: Verifies recovery OTP, updates password hash, and revokes all active sessions.
- `GET /auth/me`: Returns authenticated user profile, effective permissions, portal metadata, and `employeeScope`.

## 3. Centralised User & Role Management (`/api/v1/admin/users`)

All endpoints require `authenticate` + `PERMISSIONS.MANAGE_PLATFORM` (`super_admin`, `admin`):

- `GET /admin/users`: List/search users with `assignedRoles`.
- `POST /admin/users`: Create internal/external/admin user with password hashing, `UserRoleModel` assignment, external vs internal validation, and optional `Employee` org profile (`branchId`, `department`, `team`, `reportingManagerId`).
- `PATCH /admin/users/:id/status`: Activate or suspend (`isActive`). Suspension immediately revokes all active `SessionModel` records.
- `PATCH /admin/users/:id/verify`: Admin verification toggle (`isVerified`).
- `PATCH /admin/users/:id/role`: Update primary role (enforcing external company vs internal employee separation).
- `POST /admin/users/:id/roles` & `DELETE /admin/users/:id/roles/:roleCode`: Multi-role assignment/revocation for internal employees only.

## 4. Role Permissions & Data Isolation

- **External Company Isolation**: `company_owner` and `employer_hr` are scoped strictly to `req.user.companyId`. They cannot access `/hrms/*`, `/recruitment/*`, `/admin/*`, or other companies' jobs/applications.
- **Internal Employee Isolation**: Internal Essprout employees cannot have a `companyId` and cannot access external `/companies/me` or `/jobs/company`.
- **Org Scope (`backend/src/services/rbac.service.ts`)**:
  - `super_admin`, `admin`, `hr_head`, `hr_operations_manager`: Full internal organisation scope.
  - `recruitment_manager`: Scoped by `branchId`, `departmentId`/`department`, and `reportingManagerId`.
  - `team_leader`: Scoped by `teamId`/`team` and `reportingManagerId`.
  - `recruiter` & other staff: Scoped to self (`userId`), direct reports (`reportingManagerId`), and assigned work (`assignedTo`, `assignedRecruiterId`).
