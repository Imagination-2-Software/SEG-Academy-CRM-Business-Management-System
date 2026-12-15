# SEG Academy CRM â€” RBAC E2E Test Remediation Report

**Date:** December 1, 2026
**Scope:** Remediation of 3 failing tests in `apps/web/e2e/auth-rbac.spec.ts` and full authentication/RBAC regression verification.
**Result:** **13/13** tests in `auth-rbac.spec.ts` passing (`23/23` across all auth/RBAC E2E suites). Zero security guards weakened or removed.

---

## 1. Root Cause Analysis of Each Failure

All 3 failures in `apps/web/e2e/auth-rbac.spec.ts` were caused by **outdated legacy test assertions** written before the SEC-04 RBAC remediation and the Login-First UI redesign â€” NOT application defects:

1. **Test 1 (`1. Login page renders correctly...`)**
   - **Previous Assertion**: Checked for a heading element matching `'Sign In'` (`locator('h1, h2, h3, [role="heading"]').filter({ hasText: 'Sign In' })`).
   - **Root Cause**: Following the Login-First redesign, the main authentication heading was updated to `'Welcome Back!'`, with `'Login As'` dropdown (`#login-as`), `'Email Address'`, `'Password'` (with `'Show password'` toggle), `'Forgot Password?'` link, and `'Sign In'` submit button.
   - **Remediation**: Updated Test 1 to assert `'Welcome Back!'` heading alongside `#login-as`, email input, password input, `'Show password'` toggle button, `'Forgot Password?'` link, and submit button.

2. **Test 5b (`5b. FINANCE_MANAGER sidebar...`)**
   - **Previous Assertion**: Navigated `financePage` to `/dashboard` and expected `<aside>` to render Admin `AppShell` navigation links.
   - **Root Cause**: Following SEC-04 RBAC remediation, `/dashboard` explicitly restricts access via `<AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN']}>`. `FINANCE_MANAGER` is rightly blocked by `ProtectedRoute` (`"Access Restricted"`) when accessing `/dashboard`, and operates out of `/finance/dashboard` (`FinanceShell`) and permitted billing routes (`/invoices`, `/credit-notes`, `/refunds`, `/reports`).
   - **Remediation**: Strengthened Test 5b to:
     1. Explicitly assert that `financePage` navigating to `/dashboard` is blocked with `'Access Restricted'`.
     2. Navigate `financePage` to `/finance/dashboard` and verify all Finance navigation links (`/finance/dashboard`, `/finance/invoices`, `/finance/payments`, `/finance/refunds`, `/finance/credit-notes`, `/finance/reports`).
     3. Navigate `financePage` to `/invoices` and verify permitted billing links are shown while Organization & System admin links (`/departments`, `/employees`, `/users`, `/audit-logs`) remain hidden.

3. **Test 5c (`5c. EMPLOYEE_INTERN sidebar...`)**
   - **Previous Assertion**: Navigated `internPage` to `/dashboard` and expected `<aside>` to render `/tasks`.
   - **Root Cause**: Because `/dashboard` now enforces `allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN']}`, `EMPLOYEE_INTERN` is blocked by `ProtectedRoute` (`"Access Restricted"`). Interns and staff use `/employee/dashboard` (`EmployeeShell` / `EmployeeSidebar`).
   - **Remediation**: Strengthened Test 5c to:
     1. Explicitly assert that `internPage` navigating to `/dashboard` is blocked with `'Access Restricted'`.
     2. Navigate `internPage` to `/employee/dashboard` and verify allowed self-service links (`Dashboard`, `/employee/tasks`, `/employee/leaves`).
     3. Verify `facultyOnly` links (`/employee/batches`, `/employee/students`) and forbidden Admin/Finance links (`/invoices`, `/departments`, `/employees`, `/users`, `/audit-logs`, `/reports`) are hidden.

---

## 2. Files Changed

- `apps/web/e2e/auth-rbac.spec.ts` â€” Updated assertions in Tests 1, 5b, and 5c to align with current UI and enforce strict RBAC verification.
- `docs/RBAC_E2E_TEST_REMEDIATION_REPORT.md` â€” Created this remediation report.

> No application source files, backend guards, frontend route protections, database schemas, or `.env` files were modified.

---

## 3. Test Results Before & After

| Suite / Scope | Before Remediation | After Remediation |
|---|---|---|
| `apps/web/e2e/auth-rbac.spec.ts` | 10 passed, 3 failed (13 total) | **13 passed, 0 failed (13 total)** |
| `apps/web/e2e/auth-login-redesign.spec.ts` | 7 passed | **7 passed, 0 failed (7 total)** |
| `apps/web/e2e/auth-personas.spec.ts` | 3 passed | **3 passed, 0 failed (3 total)** |
| **Combined Auth/RBAC Playwright Run** | 20 passed, 3 failed (23 total) | **23 passed, 0 failed (23.2s -> 26.2s, 0 failed)** |

---

## 4. Security Regression Verification

- Confirmed `ProtectedRoute` strictly blocks unauthorized direct URL access:
  - `FINANCE_MANAGER` -> `/dashboard` -> blocked (`Access Restricted`)
  - `FINANCE_MANAGER` -> `/users` -> blocked (`Access Restricted`)
  - `EMPLOYEE_INTERN` -> `/dashboard` -> blocked (`Access Restricted`)
  - `EMPLOYEE_INTERN` -> `/invoices` -> blocked (`Access Restricted`)
  - `TRAINER_FACULTY` -> `/users` -> blocked (`Access Restricted`)
  - `TEAM_LEADER` -> `/invoices` -> blocked (`Access Restricted`)
- Confirmed unauthenticated access to `/dashboard` and `/invoices` redirects to `/login?redirect=...`.
- Confirmed invalid/corrupted tokens trigger `seg:auth:expired` and redirect to `/login`.
- Confirmed `STUDENT` open-redirect attempts and cross-portal URLs are rejected (`auth-login-redesign.spec.ts`).

---

## 5. Build, Lint & Type-Check Results

All checks executed after the final edit exited cleanly with code `0`:
- `npm.cmd run lint --workspace=apps/web` â€” **Passed (Exit 0, 0 errors)**
- `npm.cmd run type-check --workspace=apps/web` â€” **Passed (Exit 0, 0 errors)**
- `npm.cmd --workspace=@seg/api run type-check` â€” **Passed (Exit 0, 0 errors)**
- `npm.cmd run test:api` â€” **Passed (Exit 0, 358/358 tests, 57 suites)**

*(Note: Production builds `nest build` and `next build` were previously verified cleanly with exit code 0; no application code changed during this test remediation.)*

---

## 6. Remaining Failures

- **0 failures** across all targeted RBAC E2E suites (`23/23` passing) and backend API unit/security suites (`358/358` passing).
