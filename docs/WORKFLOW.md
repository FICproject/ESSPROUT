# ESSPROUT — Full Project Workflow

## 1. Monorepo Structure

```text
ESSPROUT/
├── backend/                 # Single centralized REST API (/api/v1)
│   └── src/
│       ├── config/          # Environment & app configuration
│       ├── database/        # MongoDB Atlas connection & setup
│       ├── middleware/      # Auth, RBAC, validation, error handling
│       └── modules/         # auth, companies, jobs, candidates, applications, payments
├── packages/                # Shared monorepo packages
│   ├── api-client/          # Shared HTTP client for /api/v1
│   ├── auth/                # Shared auth helpers
│   ├── config-typescript/   # Shared TS configs
│   ├── constants/           # Shared constants
│   ├── design-tokens/       # Shared UI design tokens
│   ├── permissions/         # @essprout/permissions (RBAC roles & permissions)
│   ├── schemas/             # Shared validation schemas
│   ├── types/               # Shared TypeScript types
│   ├── ui/                  # Shared UI components
│   └── utils/               # Shared utility functions
├── web-candidate/           # Candidate web portal
├── web-employer/            # Employer & HR web portal
├── web-internal/            # Internal operations web portal
├── web-super-admin/         # Super Admin web portal
├── mobile-candidate/        # Candidate mobile app
├── mobile-recruiter/        # Recruiter mobile app
└── infrastructure/          # deployment/, docker/, nginx/
```

---

## 2. End-to-End System & Request Flow

```mermaid
flowchart LR
    C[Web & Mobile Clients] -->|@essprout/api-client| N[Nginx / API Gateway]
    N -->|/api/v1| M[Backend Middleware]
    M -->|@essprout/permissions| R{RBAC Check}
    R -->|Denied| D[403 Forbidden]
    R -->|Allowed| MOD[Backend Modules]
    MOD --> DB[(MongoDB Atlas + Audit Logs)]
```

1. **Client Layer**: All web (`web-*`) and mobile (`mobile-*`) apps call `/api/v1` using `@essprout/api-client` with shared types (`@essprout/types`) and schemas (`@essprout/schemas`).
2. **Routing & Gateway**: Requests route through `infrastructure/nginx` to `backend/`.
3. **Middleware & RBAC**: `backend/src/middleware` authenticates the user and checks permissions via `@essprout/permissions`.
4. **Business Logic**: `backend/src/modules` (`auth`, `companies`, `jobs`, `candidates`, `applications`, `payments`) executes the operation.
5. **Persistence**: Data is stored in MongoDB Atlas using Mongoose models with `ObjectId` references, indexes, and audit logs.

---

## 3. Complete Role-Based Workflows

### 3.1 Candidate Workflow (`web-candidate`, `mobile-candidate`)
1. **Register / Login** (`auth` module).
2. **Profile Setup** (`candidates` module): Complete candidate profile details.
3. **Browse Jobs** (`jobs` module): View only `published` jobs.
4. **Apply** (`applications` module): Submit job applications and track application status.

### 3.2 Employer HR & Company Owner Workflow (`web-employer`)
1. **Register / Login** (`auth` module).
2. **Company Setup** (`companies` module): Create/manage company profile.
3. **Mandatory Job Approval Workflow** (`jobs` module):
   - **Employer HR** creates a job → status is `pending_approval`.
   - **Company Owner** reviews the job:
     - **Approve** → status becomes `published` (live for candidates).
     - **Reject** → status becomes `rejected`.
4. **Review Applications** (`applications` module): View and manage candidate applications.
5. **Payments** (`payments` module): Handle employer/platform payment flows.

```mermaid
flowchart LR
    HR[Employer HR creates job] --> P[pending_approval]
    P --> CO{Company Owner}
    CO -->|Approve| PUB[published]
    CO -->|Reject| REJ[rejected]
    PUB --> CAND[Visible to Candidates]
```

### 3.3 Recruiter Workflow (`mobile-recruiter`)
1. **Login** (`auth` module).
2. **Manage Pipeline** (`jobs`, `candidates`, `applications`): Review candidates and track hiring progress on mobile.

### 3.4 Internal Operations Workflow (`web-internal`)
1. **Login** (`auth` module) with internal ops role.
2. **Operations**: Support and oversee companies, jobs, and platform operations via `/api/v1`.

### 3.5 Super Admin Workflow (`web-super-admin`)
1. **Login** (`auth` module) with Super Admin role.
2. **Platform Governance**: Full administrative oversight across companies, users, RBAC, and audit logs.

---

## 4. Infrastructure & Deployment Workflow (`infrastructure/`)
- **`infrastructure/docker/`**: Containerization for services.
- **`infrastructure/nginx/`**: Reverse proxy & routing to `/api/v1` and frontend apps.
- **`infrastructure/deployment/`**: Deployment scripts and environment setup.

---

## 5. Functional & Non-Functional Requirements

### 5.1 Functional Requirements
1. **Authentication & Session Management (`auth`)**:
   - Secure login/registration across all web and mobile clients.
   - Role-based access control enforced server-side via `@essprout/permissions`.
2. **Company Management (`companies`)**:
   - Company onboarding, profile management, and oversight by Internal Ops / Super Admin.
3. **Job Management & Mandatory Approval (`jobs`)**:
   - Employer HR creates jobs in `pending_approval` state.
   - Company Owner must `approve` (`published`) or `reject` (`rejected`) before candidates can see them.
4. **Candidate Management (`candidates`)**:
   - Candidate profile creation, updates, and discovery of `published` jobs.
5. **Application Tracking (`applications`)**:
   - Candidates apply to `published` jobs and track status.
   - Employer HR / Recruiters review and manage applications.
6. **Payments (`payments`)**:
   - Platform payment processing and billing workflows.
7. **Shared Monorepo Standards (`packages/`)**:
   - Consistent types (`@essprout/types`), validation (`@essprout/schemas`), API client (`@essprout/api-client`), UI (`@essprout/ui`), and design tokens (`@essprout/design-tokens`).

### 5.2 Non-Functional Requirements
1. **Security & Governance**: Server-side RBAC enforcement on every `/api/v1` endpoint and audit logging in MongoDB Atlas.
2. **Data Integrity**: Single MongoDB Atlas database with Mongoose schemas, `ObjectId` references, and indexes.
3. **Scalability & Maintainability**: Modular backend (`backend/src/modules/*`) and containerized deployment (`infrastructure/docker/`, `infrastructure/nginx/`).

---

## 6. Complete Role-by-Role Work & Permissions (`@essprout/permissions`)

### 6.1 External & Admin Roles

| Role | App(s) | Permissions | Full Work / Responsibilities |
| :--- | :--- | :--- | :--- |
| `super_admin` | `web-super-admin` | All permissions (`manage:platform`, `approve:companies`, `approve:jobs`, `create:jobs`, `manage:hr_accounts`, `apply:jobs`, `manage:recruitment_pipeline`, `manage:hrms`, `manage:payments`) | Full platform governance, approve/manage companies, oversee all jobs, HR accounts, recruitment pipeline, HRMS, payments, and audit logs. |
| `company_owner` | `web-employer` | `approve:jobs`, `create:jobs`, `manage:hr_accounts` | Manage company profile & HR accounts, create jobs, and approve (`published`) or reject (`rejected`) jobs created by `employer_hr`. |
| `employer_hr` | `web-employer` | `create:jobs` | Create job postings (saved as `pending_approval`) and manage hiring workflow for their company. |
| `candidate` | `web-candidate`, `mobile-candidate` | `apply:jobs` | Complete candidate profile, browse `published` jobs, apply to jobs, and track application status. |

### 6.2 Internal Operations Roles (`INTERNAL_ROLES` — `web-internal` / `mobile-recruiter`)

| Role | Permissions | Full Work / Responsibilities |
| :--- | :--- | :--- |
| `hr_head` | `manage:recruitment_pipeline`, `manage:hrms`, `approve:jobs` | Oversee end-to-end recruitment pipeline, manage HRMS operations, and approve jobs. |
| `recruitment_manager` | `manage:recruitment_pipeline` | Manage recruitment pipeline, coordinate recruiters, and track hiring progress. |
| `hr_operations_manager` | `manage:hrms` | Manage internal HRMS operations and HR workflows. |
| `team_leader` | `manage:recruitment_pipeline` | Lead recruitment team and manage assigned recruitment pipeline. |
| `hr_coordinator` | `manage:recruitment_pipeline`, `manage:hrms` | Coordinate recruitment pipeline activities and support HRMS operations. |
| `recruiter` | `manage:recruitment_pipeline` | Source, screen, and move candidates through the recruitment pipeline (`mobile-recruiter` / `web-internal`). |
| `counsellor` | `manage:recruitment_pipeline` | Guide candidates and manage recruitment pipeline stages. |
| `screening_executive` | `manage:recruitment_pipeline` | Screen candidate profiles and applications in the recruitment pipeline. |
| `interview_coordinator` | `manage:recruitment_pipeline` | Schedule and coordinate candidate interviews in the recruitment pipeline. |
| `placement_executive` | `manage:recruitment_pipeline` | Handle candidate placement and final hiring stages in the recruitment pipeline. |
| `finance_user` | `manage:payments` | Manage platform payments, billing, and financial transactions. |
| `support_user` | *(none)* | View-only / basic support access without write permissions. |


