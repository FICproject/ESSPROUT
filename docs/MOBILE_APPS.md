# ESSPROUT Mobile Applications (React Native CLI)

Three bare React Native CLI (TypeScript, no Expo) applications integrated into the `essprout-platform` monorepo:

- `admin-mobile/` (`@essprout/admin-mobile`) — Super Admin mobile app
- `employer-mobile/` (`@essprout/employer-mobile`) — Company / Employer & HR mobile app
- `candidate-mobile/` (`@essprout/candidate-mobile`) — Candidate / Job Seeker mobile app

All three apps connect directly to the existing backend (`backend/`, `/api/v1`) and reuse shared workspace packages (`@essprout/api-client`, `@essprout/design-tokens`, `@essprout/constants`, `@essprout/types`, `@essprout/schemas`, `@essprout/utils`, and `@essprout/permissions` for admin).

## Quick Start

1. Start the backend API from the repo root:
   ```bash
   pnpm --filter @essprout/api dev
   ```
2. Install workspace dependencies:
   ```bash
   pnpm install
   ```
3. Generate native `android/` and `ios/` projects (if running on a device/emulator for the first time):
   Use `@react-native-community/cli` (`npx @react-native-community/cli init`) or copy the native template for React Native `0.76.3` into each app directory, then run `pod install` inside `ios/` on macOS.
4. Start Metro & launch an app:
   ```bash
   pnpm --filter @essprout/candidate-mobile start
   pnpm --filter @essprout/candidate-mobile android
   pnpm --filter @essprout/employer-mobile android
   pnpm --filter @essprout/admin-mobile android
   ```

## Backend URL Configuration

Each app's `src/config/env.ts` defaults to:
- Android Emulator: `http://10.0.2.2:5000/api/v1`
- iOS Simulator: `http://localhost:5000/api/v1`

For physical devices, replace the host with your machine's LAN IP.

## Initial Feature Parity Checklist

### Candidate (`candidate-mobile`)
- [x] Login & Registration (`/auth/login`, `/auth/register/candidate`)
- [x] Dashboard with recommended jobs & application count
- [x] Job Search & Job Details with Apply (`/jobs`, `/applications`)
- [x] My Applications tracking (`/applications/my`)
- [x] Subscription Plans list (`/payments/plans`)
- [x] Profile & Logout
- [ ] OTP verification, full profile editor, resume upload, saved jobs, companies directory, notifications, Razorpay payment verification

### Employer (`employer-mobile`)
- [x] Login (`/auth/login`)
- [x] Employer Dashboard with job stats
- [x] Job Listing & Post New Job (`/jobs`)
- [x] Applicants list (`/applications`)
- [x] Profile & Logout
- [ ] Company registration, edit/delete job, interview scheduling, HRMS/HR manager/staff views, lead extraction, subscriptions & Razorpay payments

### Admin (`admin-mobile`)
- [x] Login (`/auth/login`)
- [x] Overview Dashboard (`/companies`, `/jobs`, `/admin/users`)
- [x] Employers list (`/companies`)
- [x] Jobs list (`/jobs`)
- [x] Profile & Logout
- [ ] Branch verification, dynamic pricing, banners, transactions, recruitment CRM, support management, candidate leads, reports
