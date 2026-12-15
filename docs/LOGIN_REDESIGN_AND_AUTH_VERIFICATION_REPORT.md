# SEG Academy CRM â€” Login Redesign & Full-System Verification Report

**Date:** December 1, 2026
**Scope:** Login-First Entry Redesign (`/` and `/login`), Portal-Role Authentication Verification, Forgot/Reset Password Integration, Role-Based Redirects, Security Audit, Database Read-Only Inspection, and Regression Testing.

---

## 1. UI Changes & Screenshots

The public 6-card role-selection landing screen has been removed from `/` and replaced with a unified, responsive **Login-First** enterprise authentication screen (`LoginScreen`) shared by both `/` and `/login`.

### Visual & UX Enhancements
- **Brand Identity**: Built around the official `<SegLogo />` emblem and SEG Academy palette:
  - Plum (`#55225c`) primary actions & desktop showcase panel
  - Orange (`#f37032`) brand wordmark & recovery links
  - Golden (`#FBB019`) focus/accent highlights
- **Strict Login Form Field Order**:
  1. **Login As** dropdown (`#login-as`) positioned above Email with exact 6 options:
     - `Admin / Founder`
     - `HR Manager`
     - `Finance Manager`
     - `Employee`
     - `Student`
     - `Faculty / Academic`
  2. **Email Address** input (`#login-email`)
  3. **Password** input (`#login-password`) with accessible **Show/Hide Password** icon (`Eye` / `EyeOff`, `aria-label`, `aria-pressed`)
  4. **Forgot Password?** link (`/forgot-password`)
  5. **Sign In** submit button (disabled loading state `"Signing In..."` + duplicate submission lock)
- **Heading & Copy**: Displays `Welcome Back!` with clear supporting copy and accessible inline validation (`aria-invalid`, field errors, and `role="alert"` / `role="status"` banners).
- **Responsive Layout**:
  - Desktop (`>= 1024px`): Split-screen layout with a Plum/Orange/Golden showcase panel on the left and centered Sign In card on the right.
  - Tablet & Mobile (`< 1024px`): Compact centered brand header with `<SegLogo />` above the Sign In card and zero horizontal overflow.
- **Bug Fixed During Visual Inspection**:
  - Fixed an SVG gradient ID collision in `SegLogo` (`segPlumGrad` / `segOrangeGrad`) by adopting `React.useId()` so hidden desktop instances inside `.hidden.lg:flex` no longer break gradient fills on visible mobile instances.
  - Added defensive optional chaining on `hr/dashboard/page.tsx` metrics rendering (`data?.headcount?.total`, `data?.departments?.length`).

### Captured Browser Screenshots (Playwright Chromium)
- Desktop Login (`1280x720`): `scripts/screenshots/login_redesign_desktop.png`
- Mobile Login (`390x844`): `scripts/screenshots/login_redesign_mobile.png`
- Forgot Password (`/forgot-password`): `scripts/screenshots/forgot_password_page.png`

---

## 2. Files Created & Modified

### Created
- `apps/web/src/components/auth/login-screen.tsx` â€” Shared responsive Login-First Sign In component (`LoginScreen` + `LOGIN_ROLE_OPTIONS` + validation + role redirect resolver).
- `apps/api/src/auth/__tests__/login-portal-rbac.spec.ts` â€” Unit & security tests for `LoginPortalRole`, role matching, mismatch auditing, disabled users, and open-redirect rejection.
- `apps/web/e2e/auth-login-redesign.spec.ts` â€” Playwright browser verification suite for `/`, `/login`, `/forgot-password`, `/reset-password`, form order, validation, password toggle, all 6 role redirects, cross-portal isolation, and responsive viewports.
- `docs/LOGIN_REDESIGN_AND_AUTH_VERIFICATION_REPORT.md` â€” This report.

### Modified
- `apps/web/src/app/page.tsx` â€” Replaced role-selection landing screen with `<LoginScreen />`.
- `apps/web/src/app/login/page.tsx` â€” Delegated `/login` to `<LoginScreen />`.
- `apps/web/src/app/forgot-password/page.tsx` â€” Added `<SegLogo />`, email validation, duplicate-submit guard, SEG brand colours, and Back to Sign In link to `/`.
- `apps/web/src/app/reset-password/page.tsx` â€” Added `<SegLogo />`, show/hide password toggles, duplicate-submit guard, SEG brand colours, and Back to Sign In link to `/`.
- `apps/web/src/components/ui/seg-logo.tsx` â€” Scoped SVG `<linearGradient>` IDs with `useId()` to prevent multi-instance gradient collisions across responsive layouts.
- `apps/web/src/lib/auth/auth-context.tsx` â€” Added `pathname !== '/'` guard in `seg:auth:expired` listener so `/` stays on `/` cleanly.
- `apps/web/src/lib/api/types.ts` â€” Added optional `redirectUrl?: string` to `AuthResponseData`.
- `apps/web/src/components/layout/navigation.ts` â€” Restricted `Dashboard` (`/dashboard`) sidebar link with `requiredRoles: ['FOUNDER_SUPER_ADMIN', 'ADMIN']`.
- `apps/web/src/components/layout/sidebar.tsx` & `apps/web/src/components/layout/header.tsx` â€” Made brand logo / CRM breadcrumb links role-aware (`/academics/timetable` for `TRAINER_FACULTY`, `/dashboard` for admins).
- `apps/web/src/app/hr/dashboard/page.tsx` â€” Added optional chaining (`data?.headcount?.total`, `data?.departments?.length`) to prevent runtime crashes when loading metrics.
- `apps/api/src/auth/dto/auth.dto.ts` â€” Added `LoginPortalRole` enum plus optional `loginAs` and `redirect` fields to `LoginDto`.
- `apps/api/src/auth/auth.service.ts` â€” Added `PORTAL_ALLOWED_ROLES`, `PORTAL_DEFAULT_REDIRECTS`, `sanitizeRedirect()`, `isRedirectPermittedForRole()`, `resolveAuthorizedRedirect()`, post-password portal-role enforcement with `LOGIN_PORTAL_ROLE_MISMATCH` audit logging, and `redirectUrl` return value.

---

## 3. Authentication Integration Details

- **Credential Verification Flow (`AuthService.login`)**:
  1. Looks up `User` by normalized email with `Role` and `ProfileEmployee` relation; executes dummy Argon2id verification on missing user to defeat timing side-channels.
  2. Confirms `user.status === 'ACTIVE'` (rejects `SUSPENDED` / `DEACTIVATED` / `INVITED` accounts with generic `401 Invalid email or password.`).
  3. Verifies password against Argon2id hash.
  4. **Only after credential verification**, checks `dto.loginAs` against `PORTAL_ALLOWED_ROLES` derived from the authoritative PostgreSQL `user.role.code`. Mismatches log `LOGIN_PORTAL_ROLE_MISMATCH` via `AuditService` and return `403 ForbiddenException`.
  5. Issues short-lived HS256 JWT access token + rotated opaque SHA-256 hashed `RefreshToken` persisted in PostgreSQL, along with server-computed `redirectUrl`.
- **Zero-Trust API Enforcement**:
  - `JwtAuthGuard` re-fetches `user`, `role`, and `role.permissions` from PostgreSQL on every authenticated request (`sub` claim only), ignoring any client-side `localStorage` manipulation.
  - `RolesGuard` preserves legacy role compatibility (`EMPLOYEE_INTERN`, `TRAINER_FACULTY`, `TEAM_LEADER` -> `EMPLOYEE`; `ADMIN` -> `HR_MANAGER`; `FOUNDER_SUPER_ADMIN` universal access).
- **Forgot Password & Email Verification (`PasswordResetService` + `EmailService`)**:
  - Generates 32-byte CSPRNG tokens (`64` hex chars), stores SHA-256 hashes in `TokenStorageService` with `15`-minute expiry (`PASSWORD_RESET_EXPIRES_MINUTES`) and `60`-second per-email cooldown.
  - `resetPassword()` atomically consumes the token (single-use), hashes the new password with Argon2id, updates `User.passwordHash`, and revokes all active `RefreshToken` records in a Prisma transaction.
  - **SMTP Configuration Status**: Inspected `.env` and `packages/database/.env` without exposing secrets â€” `SMTP_HOST` and `SMTP_PASS` are currently placeholder/empty (`EmailService` logs `[DevEmailTransport] Simulated email delivery` without printing tokens). **Live SMTP email delivery is NOT configured or tested in this environment.**

---

## 4. Role-Based Redirect Verification

| Dropdown Option (`LoginPortalRole`) | Authorized Database `role.code` Values | Default Redirect Target | Verified Behavior |
|---|---|---|---|
| **Admin / Founder** (`ADMIN_FOUNDER`) | `FOUNDER_SUPER_ADMIN`, `ADMIN` | `/dashboard` | Verified (Backend + Browser) |
| **HR Manager** (`HR_MANAGER`) | `HR_MANAGER`, `ADMIN`, `FOUNDER_SUPER_ADMIN` | `/hr/dashboard` | Verified (Backend + Browser) |
| **Finance Manager** (`FINANCE_MANAGER`) | `FINANCE_MANAGER`, `ADMIN`, `FOUNDER_SUPER_ADMIN` | `/finance/dashboard` | Verified (Backend + Browser) |
| **Employee** (`EMPLOYEE`) | `EMPLOYEE`, `EMPLOYEE_INTERN`, `TRAINER_FACULTY`, `TEAM_LEADER`, `FOUNDER_SUPER_ADMIN` | `/employee/dashboard` | Verified (Backend + Browser) |
| **Student** (`STUDENT`) | `STUDENT`, `FOUNDER_SUPER_ADMIN` | `/student/dashboard` | Verified (Backend + Browser) |
| **Faculty / Academic** (`FACULTY_ACADEMIC`) | `TRAINER_FACULTY`, `ADMIN`, `FOUNDER_SUPER_ADMIN` | `/academics/timetable` | Verified (Backend + Browser) |

Open redirects (`https://evil.com`, `//evil.com`, `/\evil.com`, control characters) and cross-portal redirects (e.g., `STUDENT` attempting `?redirect=/dashboard` or `HR_MANAGER` attempting `?redirect=/finance/invoices`) are sanitized and blocked on both `LoginScreen` and `AuthService.resolveAuthorizedRedirect()`.

---

## 5. Frontend Test Results

- **Playwright Suite (`apps/web/e2e/auth-login-redesign.spec.ts`) â€” EXECUTED against Next.js production server (`localhost:3000`) with mocked API responses**: **7 / 7 passed (15.8s)**:
  1. Main URL (`/`) loads Sign In directly with `Welcome Back!`, official branding, exact 6 dropdown options, and verified top-to-bottom form field order (`Login As` < `Email Address` < `Password` < `Forgot Password?` < `Sign In`).
  2. Empty field validation, invalid email format validation, and Show/Hide password icon toggle.
  3. Loading state (`disabled` button + `"Signing In..."`), duplicate submission lock (`requestCount === 1`), and safe `403` portal mismatch error banner.
  4. All 6 role dropdown logins redirect to authorized dashboards and persist across browser reload.
  5. Unauthenticated `/hr/dashboard` redirect to `/login?redirect=%2Fhr%2Fdashboard` (with dropdown pre-selection), open-redirect resistance, and Student cross-portal access blocking (`Access Restricted`).
  6. `/forgot-password` and `/reset-password` flows (missing token screen, password mismatch alert, completion state, Back to Sign In to `/`).
  7. Mobile (`390x844`) and Tablet (`768x1024`) responsive layout verification with zero horizontal overflow.
- **Playwright Suite (`apps/web/e2e/auth-personas.spec.ts`) â€” EXECUTED**: **3 / 3 passed (861ms)**.
- **Legacy Playwright Suite (`apps/web/e2e/auth-rbac.spec.ts`) â€” EXECUTED**: **10 / 13 passed, 3 failed (28.6s)**:
  - Passed: unauthenticated redirects (`/dashboard`, `/invoices`), session reload persistence, logout token cleanup, Founder sidebar visibility, cross-portal blocks (`EMPLOYEE_INTERN`, `TRAINER_FACULTY`, `TEAM_LEADER`, `FINANCE_MANAGER`), corrupted token expiry redirect.
  - Failed (outdated test assertions in legacy Part 14 spec, NOT regressions): Test 1 asserted heading text `'Sign In'` (updated to `'Welcome Back!'`); Tests 5b & 5c navigated `FINANCE_MANAGER` and `EMPLOYEE_INTERN` to `/dashboard` (which is now intentionally blocked by `allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN']}`).
- **Not Executed**: Full multi-module browser E2E suite against live NestJS + live PostgreSQL credentials (intentionally avoided to preserve production Supabase state and avoid writing test users/tokens into production DB).

---

## 6. Backend Test Results

- **Executed (`npm.cmd run test:api`)**: **358 / 358 tests passed across 57 suites, 0 failed (34.65s)**.
  - Includes new suite `apps/api/src/auth/__tests__/login-portal-rbac.spec.ts` covering:
    - All 6 `LoginPortalRole` enum validations & rejection of arbitrary strings.
    - All authorized role + portal pairings and computed redirects.
    - Role mismatch rejection (`403 ForbiddenException`) + `LOGIN_PORTAL_ROLE_MISMATCH` audit event generation.
    - Invalid password, non-existent user, and `SUSPENDED` account rejection with generic `401` (preventing role enumeration).
    - Backend `resolveAuthorizedRedirect()` rejection of external URLs, protocol-relative URLs, backslash spoofing, header injection, and cross-portal redirects.
  - Existing auth & security suites also passed (`auth.service.spec.ts` refresh token rotation & reuse/replay rejection, `token.service.spec.ts` expired/tampered JWT rejection, `authorization.guards.spec.ts`, `phase1-rbac-legacy-compatibility.spec.ts`, `password-reset.spec.ts`, `rate-limiter.spec.ts`, `input-sanitization.spec.ts`).

---

## 7. Database Verification Results (Read-Only Inspection)

Inspected live Supabase PostgreSQL via read-only Prisma queries (no writes, migrations, or secret output):
- **Roles Table (`public.roles`)**: 6 system roles currently seeded (`FOUNDER_SUPER_ADMIN`: 1 user / 1 perm, `ADMIN`: 0 users / 29 perms, `FINANCE_MANAGER`: 0 users / 14 perms, `TEAM_LEADER`: 0 users / 11 perms, `TRAINER_FACULTY`: 0 users / 5 perms, `EMPLOYEE_INTERN`: 0 users / 2 perms).
- **Users Table (`public.users`)**: `1` user record (`status: ACTIVE`, `role: FOUNDER_SUPER_ADMIN`, `employee: null`).
- **Profiles & Tokens**: `1` `ProfileStudent` record, `0` `ProfileEmployee` records, `9` active and `9` revoked `RefreshToken` records.
- **Schema Sync Observation**:
  - Querying `ProfileStudent.userId` fails against the live DB (`The column students.userId does not exist in the current database`) because Phase 2A schema additions remain un-migrated on Supabase per project safety rules.
  - `AuthService.login` and `JwtAuthGuard` safely look up students by `email`, so existing login execution does not hit `students.userId`.
  - Roles `HR_MANAGER`, `EMPLOYEE`, and `STUDENT` are supported in code/guards/UI but are not yet seeded in Supabase `public.roles`.

---

## 8. Security Findings

1. **Client `localStorage` Profile Integrity (Low / Mitigated)**: `AuthContext` caches display metadata in `seg_crm_user_profile`; backend `JwtAuthGuard` always enforces authoritative PostgreSQL role & permissions per request.
2. **In-Memory Reset Token Store (Medium â€” Architectural)**: `TokenStorageService` holds password-reset and email-verification tokens in process memory (`Map`). Server restarts or horizontal scaling across multiple API instances invalidate pending reset tokens.
3. **Simulated Email Transport (High â€” Environment Config)**: `SMTP_HOST` and `SMTP_PASS` are unconfigured placeholders, so forgot-password requests succeed cleanly in UI/API using `[DevEmailTransport]` simulation without sending real external emails.

---

## 9. Build, Lint & Type-Check Results

All verification checks ran cleanly with exit code `0` after the final code changes:
- `npm.cmd run lint --workspace=apps/web` â€” **Passed (Exit 0, 0 errors)**
- `npm.cmd run type-check --workspace=apps/web` â€” **Passed (Exit 0, 0 errors)**
- `npm.cmd --workspace=@seg/api run type-check` â€” **Passed (Exit 0, 0 errors)**
- `npm.cmd --workspace=@seg/api run build` â€” **Passed (Exit 0, `nest build`)**
- `npm.cmd --workspace=@seg/web run build` â€” **Passed (Exit 0, 75/75 Next.js routes compiled)**
- `npm.cmd run test:api` â€” **Passed (Exit 0, 358/358 tests, 57 suites)**

---

## 10. Remaining Issues Classified by Severity

| Severity | Issue | Location / Context |
|---|---|---|
| **Critical** | None identified in current login/auth code paths. | â€” |
| **High** | **SMTP credentials not configured**: Real password-reset email delivery operates in simulated dev mode until `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` are configured in production environment. | `.env`, `apps/api/src/email/email.service.ts` |
| **High** | **Pending Supabase schema migration & missing role seeds**: `students.userId` column, Phase 2A academic/HR tables, and `HR_MANAGER` / `EMPLOYEE` / `STUDENT` rows in `public.roles` are not yet applied to live Supabase. | `packages/database/prisma/schema.prisma`, `packages/database/prisma/seeds/initial_rbac_seed.sql` |
| **Medium** | **In-memory `TokenStorageService`**: Password-reset and verification tokens will not survive API restarts or multi-instance load balancing until persisted in PostgreSQL/Redis. | `apps/api/src/auth/token-storage.service.ts` |
| **Medium** | **Legacy `apps/web/e2e/auth-rbac.spec.ts` assertions outdated**: Tests 1, 5b, and 5c still assert the old `'Sign In'` heading and unguarded `/dashboard` access for `FINANCE_MANAGER` / `EMPLOYEE_INTERN`. | `apps/web/e2e/auth-rbac.spec.ts` |
| **Low** | **Pre-existing ESLint `react-hooks/exhaustive-deps` warnings**: 22 existing hook dependency warnings remain in unrelated pages (`academics/*`, `batches`, `invoices`, `employees`, `students`, `teams`, etc.). | `apps/web/src/app/**` |
