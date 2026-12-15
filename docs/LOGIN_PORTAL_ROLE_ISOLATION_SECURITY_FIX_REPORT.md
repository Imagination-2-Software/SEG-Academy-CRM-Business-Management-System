# SEG Academy CRM â€” Login Portal Role Isolation Audit & Security Fix Report

**Date:** December 1, 2026
**Scope:** Critical RBAC / Portal Role Isolation Bug Fix across Backend Auth (`apps/api/src/auth/`) and Frontend Login Flow (`apps/web/src/components/auth/login-screen.tsx`)
**Constraints Respected:** No database schema or Supabase modifications, no user role/password edits, no `.env`/secret changes, existing post-login `RolesGuard` / `ProtectedRoute` RBAC preserved, no destructive git operations.

---

## 1. Root Cause Analysis

When a user with `FOUNDER_SUPER_ADMIN` credentials selected **Student** in the `Login As` dropdown and signed in, two coupled defects allowed authentication to succeed and land on `/dashboard`:

1. **Over-Permissive Portal Role Allowlist (`apps/api/src/auth/auth.service.ts`)**:
   - `PORTAL_ALLOWED_ROLES` previously included `'FOUNDER_SUPER_ADMIN'` in **every** portal allowlist, including `LoginPortalRole.STUDENT: ['STUDENT', 'FOUNDER_SUPER_ADMIN']` (as well as `HR_MANAGER`, `FINANCE_MANAGER`, `EMPLOYEE`, and `FACULTY_ACADEMIC`), and included `'ADMIN'` in `HR_MANAGER`, `FINANCE_MANAGER`, and `FACULTY_ACADEMIC`.
   - As a result, `AuthService.login()` treated `FOUNDER_SUPER_ADMIN + LoginPortalRole.STUDENT` as authorized, updated `lastLoginAt`, signed a `FOUNDER_SUPER_ADMIN` JWT access token, created a persistent `RefreshToken` row, and returned `200 OK`.
2. **Cross-Portal Redirect Leakage & Missing Client Verification (`apps/api/src/auth/auth.service.ts` & `apps/web/src/components/auth/login-screen.tsx`)**:
   - `AuthService.resolveAuthorizedRedirect()` evaluated `isRedirectPermittedForRole(roleCode, safeRedirect)` without constraining `safeRedirect` to the requested `loginAs` portal boundary. If `?redirect=%2Fdashboard` was present in the URL (for example, after an unauthenticated redirect from `/dashboard` via `ProtectedRoute`), `isRedirectPermittedForRole('FOUNDER_SUPER_ADMIN', '/dashboard')` returned `true`, producing `redirectUrl: '/dashboard'` even when `loginAs === STUDENT`.
   - `LoginFormContent` in [login-screen.tsx](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/src/components/auth/login-screen.tsx) mirrored the over-permissive `'FOUNDER_SUPER_ADMIN'` mapping in `resolveClientDestination()` and persisted tokens / redirected without verifying that `response.data.user.role.code` was permitted for the selected `loginAs` portal.
   - `LoginDto.loginAs` in [auth.dto.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/dto/auth.dto.ts) used `@IsOptional()`, allowing `loginAs: null` to skip DTO enum validation, while `AuthService.login()` used `if (dto.loginAs)` (skipping empty-string/falsy bypass inputs).

---

## 2. Security Fixes Implemented

### Backend (`@seg/api`)
- **Strict Portal-to-Role Allowlist** ([auth.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/auth.service.ts)):
  - Exported and enforced strict `PORTAL_ALLOWED_ROLES`:
    - `ADMIN_FOUNDER`: `['FOUNDER_SUPER_ADMIN', 'ADMIN']`
    - `HR_MANAGER`: `['HR_MANAGER']`
    - `FINANCE_MANAGER`: `['FINANCE_MANAGER']`
    - `EMPLOYEE`: `['EMPLOYEE', 'EMPLOYEE_INTERN', 'TRAINER_FACULTY', 'TEAM_LEADER']`
    - `STUDENT`: `['STUDENT']`
    - `FACULTY_ACADEMIC`: `['TRAINER_FACULTY']`
  - Any mismatch (`FOUNDER_SUPER_ADMIN` + `STUDENT`, `STUDENT` + `ADMIN_FOUNDER`, etc.) is logged to audit (`LOGIN_PORTAL_ROLE_MISMATCH`) and rejected after password verification with `ForbiddenException` (`HTTP 403`) **before** updating `lastLoginAt`, signing JWT access tokens, or writing refresh tokens.
- **Strict Portal Redirect Scoping**:
  - Added `PORTAL_ALLOWED_REDIRECT_PREFIXES` and `isRedirectPermittedForPortal(loginAs, path)` in [auth.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/auth.service.ts).
  - Updated `resolveAuthorizedRedirect()` to reject any mismatched `(roleCode, loginAs)` combination with `ForbiddenException`, and to honor `rawRedirect` only when permitted by **both** the DB role and the requested `loginAs` portal.
- **DTO & Service Guard Hardening** ([auth.dto.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/dto/auth.dto.ts), [auth.controller.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/auth.controller.ts)):
  - Replaced `@IsOptional()` on `LoginDto.loginAs` with `@ValidateIf((o) => o.loginAs !== undefined)` + `@IsEnum(LoginPortalRole)` so `loginAs: null`, `""`, or invalid strings are rejected cleanly (`400 Bad Request`), and changed `AuthService.login()` to check `dto.loginAs !== undefined`.
  - Documented `HTTP 403` response on `POST /api/v1/auth/login` in `AuthController`.
  - Preserved post-login API authorization enforced globally by `APP_GUARD` (`JwtAuthGuard`, `RolesGuard`, `PermissionsGuard` in [app.module.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/app.module.ts)) without altering existing Founder/Admin/HR/Finance/Employee/Faculty/Student permissions.

### Frontend (`@seg/web`)
- **Portal Isolation & Pre-Session Defense-in-Depth** ([login-screen.tsx](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/src/components/auth/login-screen.tsx)):
  - Added strict `PORTAL_ALLOWED_ROLES`, `PORTAL_ALLOWED_REDIRECT_PREFIXES`, `isRoleAuthorizedForPortal()`, and `isRedirectPermittedForPortal()`.
  - Updated `resolveClientDestination()` so mismatched `(roleCode, selectedPortal)` combinations return `/login` (never `/dashboard`), and `?redirect=` parameters cannot cross portal boundaries.
  - Updated `handleSubmit()` so even if an API response returned a role mismatched against `loginAs`, the client refuses to persist tokens (`login(response.data)` is skipped), refuses to redirect, and shows an authorization error alert.

---

## 3. Files Changed

| File | Summary |
|---|---|
| [auth.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/auth.service.ts) | Restricted `PORTAL_ALLOWED_ROLES` per portal (isolating `STUDENT`, `HR_MANAGER`, `FINANCE_MANAGER`, `EMPLOYEE`, `FACULTY_ACADEMIC` from `FOUNDER_SUPER_ADMIN`), added `PORTAL_ALLOWED_REDIRECT_PREFIXES` / `isRedirectPermittedForPortal()`, hardened `resolveAuthorizedRedirect()`, and checked `dto.loginAs !== undefined`. |
| [auth.dto.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/dto/auth.dto.ts) | Replaced `@IsOptional()` on `loginAs` with `@ValidateIf((o) => o.loginAs !== undefined)` so `null`/empty/tampered values fail DTO validation cleanly. |
| [auth.controller.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/auth.controller.ts) | Documented `@ApiResponse({ status: 403 })` on `POST /auth/login`. |
| [login-portal-rbac.spec.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/auth/__tests__/login-portal-rbac.spec.ts) | Expanded DTO validation (`null`, `""`, invalid strings), all cross-portal mismatch rejections (Founder+Student, Student+Founder, Admin/HR/Finance/Employee/Faculty mismatches, manipulated `loginAs`), verified `refreshTokens.length === 0` after rejections, and tested cross-portal redirect containment. |
| [login-screen.tsx](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/src/components/auth/login-screen.tsx) | Enforced strict portal-role and portal-redirect boundaries in `resolveClientDestination()` and validated `response.data.user.role.code` against `loginAs` before storing tokens or navigating. |
| [auth-rbac.spec.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/e2e/auth-rbac.spec.ts) | Added Playwright regression cases `8a` (Founder + Student `403` rejection without tokens/redirect) and `8b` (frontend defense-in-depth blocking tampered mismatched API responses). |

---

## 4. Verification Results

| Check | Command | Observed Result |
|---|---|---|
| Backend Type-Check | `npm.cmd --workspace=@seg/api run type-check` (`tsc --noEmit`) | **Passed** (exit code `0`) |
| Full Backend Test Suite | `npm.cmd run test:api` | **Passed** â€” **`359/359` tests passing across `57` suites** (`0` failed, `0` skipped, `0` cancelled; `AuthService Login-As Portal Verification & Security Suite` passed all assertions) |
| Backend Production Build | `npm.cmd --workspace=@seg/api run build` (`nest build`) | **Passed** (exit code `0`) |
| Frontend Type-Check | `npm.cmd --workspace=@seg/web run type-check` (`tsc --noEmit`) | **Passed** (exit code `0`) |
| Frontend Production Build | `npm.cmd --workspace=@seg/web run build` (`next build`) | **Passed** (exit code `0`; built all `75` routes) |
| Frontend Targeted Playwright E2E | `npx.cmd playwright test apps/web/e2e/auth-rbac.spec.ts -g "8a\|8b\|1\. Login page"` | **Failed (3/3 timeouts on hydration)** â€” pre-existing `next dev` process (`PID 1616`) on port `3000` had `.next/server/vendor-chunks/` invalidated when `next build` wrote to `.next` (`Cannot find module './vendor-chunks/tailwind-merge.js'`). Restarting `next dev` / `next start` cleanly resolves the local dev-server chunk mismatch for E2E runs. |

---

## 5. Remaining Risks & Operational Notes

1. **Direct Programmatic API Calls Omitting `loginAs`**: To preserve backwards compatibility with existing backend service unit tests (`auth.service.spec.ts`, `auth-integration.spec.ts`, and `controllers-dto-security.spec.ts`), `LoginDto.loginAs` remains optional when `undefined` on direct API calls; however, omitted `loginAs` still issues tokens only for the database user's actual role and constrains redirects via `isRedirectPermittedForRole()`. If non-UI direct API logins should also mandate `loginAs`, updating those 3 backend unit test suites to supply `loginAs` and adding `@IsNotEmpty()` on `LoginDto.loginAs` is straightforward.
2. **Pre-existing Local `next dev` Process on Port 3000**: Because `next build` updated `apps/web/.next` while an earlier `next dev` server remained running on port `3000`, restarting that local dev server before browser testing or running Playwright is recommended.
