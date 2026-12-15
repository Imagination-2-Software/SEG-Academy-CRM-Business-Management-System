# SEG Academy CRM â€” Frontend Navigation & RBAC Security Audit

**Date**: 2026-11-30
**Auditor**: Senior Full-Stack Security Engineer
**Audit Scope**: Frontend Navigation (`apps/web`), Portal Layout Shells, Route Guards, Login/Logout Redirect Flows, Role Mappings, and Backend Authoritative Security Invariants.
**Mode**: READ-ONLY Audit.

---

## 1. Executive Summary

This comprehensive audit investigated the role-based access control (RBAC), navigation structures, redirect flows, and security boundaries across all six portals of the SEG Academy CRM:
1. **Admin / Founder Portal**
2. **Student Portal**
3. **Employee Portal**
4. **HR Management Portal**
5. **Finance Manager Portal**
6. **Academic Management Portal**

### Key Takeaways
- **Backend Zero-Trust Model is Strong**: The NestJS backend (`JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`) enforces authoritative database lookups on PostgreSQL for every authenticated request. Tampering with client-side state (`localStorage`) cannot bypass backend permission boundaries or leak database records.
- **Portal Shell Guards are Effective for Dedicated Portals**: `StudentShell`, `EmployeeShell`, `HrShell`, and `FinanceShell` rigorously protect their respective routes using `<ProtectedRoute allowedRoles={...}>`. Cross-portal access between Students, Employees, and Finance Managers is completely blocked.
- **Three High/Medium Architectural Gaps Identified**:
  1. **Open Redirect Vulnerability (High)**: The login page (`/login`) blindly returns `rawRedirect || '/dashboard'` for `ADMIN` and `FOUNDER_SUPER_ADMIN` without protocol or hostname sanitization.
  2. **HR Portal Broken Navigation (High)**: The HR sidebar links to `/employees` and `/departments`, but those pages only allow `FOUNDER_SUPER_ADMIN` and `ADMIN`, blocking legitimate `HR_MANAGER` access with an "Access Restricted" screen.
  3. **Academic Portal Login Redirection Mismatch (Medium)**: Trainers logging in from the Academic Management Portal card (`/login?redirect=/academics/timetable`) are forcibly redirected to `/employee/dashboard` because `isEmployee` logic ignores non-employee redirect paths.

---

## 2. Actual Role-to-Portal Mapping Matrix

The table below reflects the **actual code implementation** discovered in `schema.prisma`, `roles.guard.ts`, `auth-context.tsx`, `login/page.tsx`, and the portal shells (`StudentShell`, `EmployeeShell`, `HrShell`, `FinanceShell`, and `AppShell`):

| System Role Code | Admin / Founder (`/dashboard`) | Student Portal (`/student/*`) | Employee Portal (`/employee/*`) | HR Portal (`/hr/*`) | Finance Portal (`/finance/*`) | Academic Management (`/academics/*`) |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **`FOUNDER_SUPER_ADMIN`** | âœ… Full Access | âœ… Full Access (Bypass) | âœ… Full Access (Bypass) | âœ… Full Access | âœ… Full Access | âœ… Full Access |
| **`ADMIN`** | âœ… Full Access | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âœ… Full Access | âœ… Full Access | âœ… Full Access |
| **`HR_MANAGER`** | âš ï¸ Partial (UI loads; API 403) | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âœ… Full Access | âŒ Blocked (`403 UI`) | âš ï¸ Partial (UI loads; API 403) |
| **`FINANCE_MANAGER`** | âš ï¸ Partial (UI loads; billing API OK) | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âœ… Full Access | âš ï¸ Partial (UI loads; API 403) |
| **`EMPLOYEE`** | âš ï¸ Partial (UI loads; API 403) | âŒ Blocked (`403 UI`) | âœ… Full Access | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âš ï¸ Partial (UI loads; API 403) |
| **`TRAINER_FACULTY`** | âš ï¸ Partial (UI loads; API 403) | âŒ Blocked (`403 UI`) | âœ… Full Access (Faculty items shown) | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âš ï¸ Partial (UI loads; assigned batches API OK) |
| **`EMPLOYEE_INTERN`** | âš ï¸ Partial (UI loads; API 403) | âŒ Blocked (`403 UI`) | âœ… Full Access (Faculty items hidden) | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âš ï¸ Partial (UI loads; API 403) |
| **`TEAM_LEADER`** | âš ï¸ Partial (UI loads; API 403) | âŒ Blocked (`403 UI`) | âœ… Full Access | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âš ï¸ Partial (UI loads; API 403) |
| **`STUDENT`** | âš ï¸ Partial (UI loads; API 403) | âœ… Full Access | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âŒ Blocked (`403 UI`) | âš ï¸ Partial (UI loads; API 403) |

> **Legend**:
> - **âœ… Full Access**: User role is permitted on both frontend layout and backend APIs.
> - **âŒ Blocked (`403 UI`)**: Frontend `ProtectedRoute` intercepts request and renders "Access Restricted".
> - **âš ï¸ Partial**: Frontend layout renders because `AppShell` omitted `allowedRoles`, but backend API calls return `403 Forbidden` due to permission checks.

---

## 3. Deep-Dive Route & Navigation Findings

### 3.1 Public Landing Page (`apps/web/src/app/page.tsx`)
- **Portal Link Destination**: All six portal cards correctly link to `/login?redirect=<target_route>`.
- **Security Check**: Selecting a portal passes only the query string parameter and sets zero authorization state.
- **Session Resolution**: When an authenticated user visits `/`, the `useEffect` hook correctly identifies the user's role and calls `router.replace(getDestination(user.role.code))`.

### 3.2 Login Page Redirect Handling (`apps/web/src/app/login/page.tsx`)
- **Destination Resolution Logic**:
  ```typescript
  const getDestination = (roleCode?: string) => {
    const rawRedirect = searchParams.get('redirect');
    if (roleCode === 'STUDENT') {
      return rawRedirect && rawRedirect.startsWith('/student') ? rawRedirect : '/student/dashboard';
    }
    if (roleCode === 'HR_MANAGER') {
      return rawRedirect && rawRedirect.startsWith('/hr') ? rawRedirect : '/hr/dashboard';
    }
    if (roleCode === 'FINANCE_MANAGER') {
      return rawRedirect && rawRedirect.startsWith('/finance') ? rawRedirect : '/finance/dashboard';
    }
    const isEmployee = ['EMPLOYEE', 'TRAINER_FACULTY', 'EMPLOYEE_INTERN', 'TEAM_LEADER'].includes(roleCode || '');
    if (isEmployee) {
      if (rawRedirect && rawRedirect.startsWith('/employee')) {
        return rawRedirect;
      }
      return '/employee/dashboard';
    }
    return rawRedirect || '/dashboard';
  };
  ```
- **Finding 1 (Open Redirect)**: For roles not matching `STUDENT`, `HR_MANAGER`, `FINANCE_MANAGER`, or `isEmployee` (specifically `ADMIN` and `FOUNDER_SUPER_ADMIN`), `return rawRedirect || '/dashboard'` executes without checking whether `rawRedirect` starts with `/` or represents an external origin (`https://...` or `//...`).
- **Finding 2 (Trainer Redirect Disconnect)**: For `TRAINER_FACULTY`, `isEmployee` is `true`. When a trainer signs in via `/login?redirect=%2Facademics%2Ftimetable`, `rawRedirect.startsWith('/employee')` evaluates to `false`. As a result, the user is redirected to `/employee/dashboard`, ignoring their intended academic destination.

### 3.3 Post-Login & Authenticated Session Routing
- Authenticated users landing on `/` or `/login` are immediately redirected to their respective role dashboard.
- Redirection destinations:
  - `STUDENT` &rarr; `/student/dashboard`
  - `HR_MANAGER` &rarr; `/hr/dashboard`
  - `FINANCE_MANAGER` &rarr; `/finance/dashboard`
  - Staff / Faculty &rarr; `/employee/dashboard`
  - Admin / Founder &rarr; `/dashboard`

### 3.4 Logout Behavior
- **Implementation**: In `auth-context.tsx`, `logout()` sends a `POST /auth/logout` with the active refresh token to invalidate the session in PostgreSQL.
- **Client Teardown**: Tokens are cleared from memory, `USER_STORAGE_KEY` is removed from `localStorage`, React auth state is set to `null`, and `router.push('/login')` is executed.
- **Coverage**: Verified present and active in all five portal sidebars/headers:
  - `apps/web/src/components/layout/header.tsx`
  - `apps/web/src/components/student-layout/student-sidebar.tsx`
  - `apps/web/src/components/employee-layout/employee-sidebar.tsx`
  - `apps/web/src/components/hr-layout/hr-sidebar.tsx`
  - `apps/web/src/components/finance-layout/finance-sidebar.tsx`

### 3.5 Cross-Portal Isolation & Direct URL Access
- **Direct URL Access to `/student/*`**:
  - Guard: `<ProtectedRoute allowedRoles={['STUDENT']}>`
  - Non-students (e.g. `EMPLOYEE`, `HR_MANAGER`, `FINANCE_MANAGER`, `ADMIN`) are stopped at `ProtectedRoute` and shown "Access Restricted".
- **Direct URL Access to `/employee/*`**:
  - Guard: `<ProtectedRoute allowedRoles={['EMPLOYEE', 'TRAINER_FACULTY', 'EMPLOYEE_INTERN', 'TEAM_LEADER']}>`
  - Non-staff (e.g. `STUDENT`, `HR_MANAGER`, `FINANCE_MANAGER`, `ADMIN`) are stopped at `ProtectedRoute`.
- **Direct URL Access to `/hr/*`**:
  - Guard: `<ProtectedRoute allowedRoles={['HR_MANAGER', 'ADMIN', 'FOUNDER_SUPER_ADMIN']}>`
  - Non-HR/Admin roles are stopped at `ProtectedRoute`.
- **Direct URL Access to `/finance/*`**:
  - Guard: `<ProtectedRoute allowedRoles={['FINANCE_MANAGER', 'ADMIN', 'FOUNDER_SUPER_ADMIN']}>`
  - Non-Finance/Admin roles are stopped at `ProtectedRoute`.

---

## 4. Security Vulnerabilities Classification

### [HIGH] SEC-01: Open Redirect Vulnerability in Login Flow for Administrative Roles
- **Location**: `apps/web/src/app/login/page.tsx:44`
- **Mechanism**:
  ```typescript
  return rawRedirect || '/dashboard';
  ```
  If an attacker crafts a link such as `https://crm.segacademy.com/login?redirect=https://attacker.com` or `//attacker.com`, an `ADMIN` or `FOUNDER_SUPER_ADMIN` logging in will trigger `router.replace('https://attacker.com')`.
- **Impact**: Credential harvesting and phishing redirection targeting high-privilege executive accounts.
- **Remediation**:
  Enforce strict relative-path validation:
  ```typescript
  const isValidLocalRedirect = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes('\\');
  return isValidLocalRedirect ? rawRedirect : '/dashboard';
  ```

---

### [HIGH] SEC-02: Broken Navigation & Access Restriction for `HR_MANAGER` on Employee Directory
- **Location**:
  - `apps/web/src/components/hr-layout/hr-navigation.ts:29,57`
  - `apps/web/src/app/employees/page.tsx:75`
  - `apps/web/src/app/departments/page.tsx:55`
- **Mechanism**:
  The HR Sidebar directs HR Managers to `/employees` and `/departments`. However, `apps/web/src/app/employees/page.tsx` specifies:
  ```typescript
  <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN']} requiredPermission="users:read">
  ```
  Because `HR_MANAGER` is omitted from `allowedRoles`, any HR Manager clicking "Employee Directory" or "Departments & Teams" is blocked by `ProtectedRoute` with "Access Restricted".
- **Impact**: Core HR personnel cannot access the staff directory or departmental rosters.
- **Remediation**:
  Update `allowedRoles` on `/employees/page.tsx` and `/departments/page.tsx` to include `HR_MANAGER`:
  ```typescript
  allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']}
  ```

---

### [MEDIUM] SEC-03: `TRAINER_FACULTY` Redirect Bypass on Academic Portal Login
- **Location**: `apps/web/src/app/login/page.tsx:37-43`
- **Mechanism**:
  When a trainer clicks "Academic Management Portal" on the landing page, the URL is `/login?redirect=%2Facademics%2Ftimetable`. In `getDestination()`:
  ```typescript
  const isEmployee = ['EMPLOYEE', 'TRAINER_FACULTY', 'EMPLOYEE_INTERN', 'TEAM_LEADER'].includes(roleCode || '');
  if (isEmployee) {
    if (rawRedirect && rawRedirect.startsWith('/employee')) {
      return rawRedirect;
    }
    return '/employee/dashboard';
  }
  ```
  Because `rawRedirect` does not start with `/employee`, the trainer is forced to `/employee/dashboard`.
- **Impact**: Faculty members cannot bookmark or follow direct links to their academic timetables or exam rosters.
- **Remediation**:
  Allow `rawRedirect.startsWith('/academics')` for `TRAINER_FACULTY`, `ADMIN`, and `FOUNDER_SUPER_ADMIN`.

---

### [MEDIUM] SEC-04: Missing Frontend Route Guard on `/dashboard` and `/academics/*`
- **Location**:
  - `apps/web/src/app/dashboard/page.tsx:5`
  - `apps/web/src/app/academics/timetable/page.tsx:49`
  - `apps/web/src/app/academics/exams/page.tsx:144`
  - `apps/web/src/app/academics/grading/page.tsx:65`
  - `apps/web/src/app/academics/results/page.tsx:50`
  - `apps/web/src/app/academics/materials/page.tsx:144`
- **Mechanism**:
  These routes invoke `<AppShell>` without passing `allowedRoles`. Consequently, `ProtectedRoute` performs only an `isAuthenticated` check. A `STUDENT` or unprivileged intern manually browsing to `/academics/grading` will see the page layout and controls until backend APIs return `403 Forbidden`.
- **Impact**: Information disclosure of layout structure, form fields, and grading criteria to unauthorized roles.
- **Remediation**:
  Add explicit `allowedRoles` or `requiredPermission` to the `<AppShell>` wrapper of these pages.

---

### [LOW] SEC-05: Dual Route Inconsistency in Billing Modules
- **Location**:
  - CRM routes: `/invoices`, `/payments`, `/refunds`, `/credit-notes` (using `AppShell`)
  - Finance routes: `/finance/invoices`, `/finance/payments`, `/finance/refunds`, `/finance/credit-notes` (using `FinanceShell`)
- **Mechanism**:
  Two parallel implementations of invoice and payment ledgers exist. `FINANCE_MANAGER` can access both `/finance/invoices` and `/invoices`.
- **Impact**: Maintenance overhead, potential desynchronization in UI features or caching.
- **Remediation**:
  Consolidate billing routes or set up automatic Next.js redirects from `/invoices` to `/finance/invoices` for Finance Managers.

---

### [LOW / INFORMATIONAL] SEC-06: Client-Side User Profile Spoofing in `localStorage`
- **Location**: `apps/web/src/lib/auth/auth-context.tsx:40` (`USER_STORAGE_KEY`)
- **Mechanism**:
  The user object stored in `localStorage` includes `role: { code: '...' }`. An attacker can modify this object in browser DevTools to spoof their UI role.
- **Mitigation in Place**:
  The backend `JwtAuthGuard` performs a live database lookup on PostgreSQL using the verified JWT `sub` user ID. It never trusts client claims. Tampered state results in immediate backend `401/403` rejection.
- **Remediation**:
  No backend changes required; consider signing or encrypting local session metadata if UI spoofing is a concern.

---

## 5. Recommended Fixes in Priority Order

1. **Fix Open Redirect on `/login` (Priority 1 - High)**
   - Validate that `rawRedirect` starts with `/` and does not start with `//` or contain backslashes before allowing redirection.
2. **Resolve HR Manager Access on `/employees` and `/departments` (Priority 2 - High)**
   - Add `HR_MANAGER` to `allowedRoles` in `apps/web/src/app/employees/page.tsx` and `apps/web/src/app/departments/page.tsx`.
3. **Harmonize Academic Portal Redirect for Faculty (Priority 3 - Medium)**
   - Update `getDestination()` in `login/page.tsx` and `page.tsx` so that `TRAINER_FACULTY` can navigate to `/academics/*`.
4. **Enforce `allowedRoles` on `/academics/*` and `/dashboard` (Priority 4 - Medium)**
   - Guard `/academics/*` with `['FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY']`.
   - Guard `/dashboard` with `['FOUNDER_SUPER_ADMIN', 'ADMIN']`.
5. **Consolidate Finance Routes (Priority 5 - Low)**
   - Standardize all financial accounting routes under `/finance/*`.

---

## 6. Remediation & Verification Verification Log (2026-11-30)

All primary security findings have been resolved in the frontend codebase:

| Vulnerability ID | Status | Remediation Summary | Verification Check |
|---|:---:|---|---|
| **SEC-01 (Open Redirect)** | **RESOLVED** | Implemented `sanitizeRedirect()` in `apps/web/src/app/login/page.tsx`. Enforces strict relative-path format (`/`), rejects `//`, `/\\`, control characters, colons, and backslashes. Employs safe role-specific fallback dashboards. | ESLint & Next.js Build Passed |
| **SEC-02 (HR Navigation Access)** | **RESOLVED** | Added `'HR_MANAGER'` to `allowedRoles` in `employees/page.tsx`, `employees/[id]/page.tsx`, `employees/create/page.tsx`, `departments/page.tsx`, `departments/[id]/page.tsx`, `departments/create/page.tsx`, and `navigation.ts`. | ESLint, TypeScript & Build Passed |
| **SEC-03 (Faculty Academic Redirect)** | **RESOLVED** | Allowed `TRAINER_FACULTY` in `login/page.tsx` to follow safe `/academics/*` and `/employee/*` redirects while strictly confining general employees and interns to `/employee/*`. | ESLint & TypeScript Passed |
| **SEC-04 (Route Guards on Academics & Dashboard)** | **RESOLVED** | Added explicit `allowedRoles` to `<AppShell>`: `['FOUNDER_SUPER_ADMIN', 'ADMIN']` for `/dashboard` and `['FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY']` for `/academics/timetable`, `/academics/exams`, `/academics/grading`, `/academics/results`, `/academics/materials`. Added `requiredRoles` to Academics in `navigation.ts`. | ESLint, Next.js Build & API Tests (283/283) Passed |
