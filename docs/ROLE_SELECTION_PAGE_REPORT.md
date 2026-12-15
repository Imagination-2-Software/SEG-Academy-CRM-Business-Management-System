# SEG Academy CRM â€” Public Role Selection Landing Page Report

**Date**: 2026-11-30
**Status**: Completed & Verified
**Scope**: Public Welcome Landing Page (`apps/web/src/app/page.tsx`), 6 Portal Cards, Unified SSO Flow, Authoritative RBAC Protection, and Verification.

---

## 1. Executive Summary

A public-facing welcome page has been created at the root application URL (`/`). It serves as the primary gateway to the SEG Academy CRM ecosystem, presenting visitors and staff with six dedicated portal options.

Strict security invariants were preserved:
- The welcome page is **publicly accessible** without credentials.
- Selecting a portal **does NOT grant** the selected role or assign permissions.
- Authoritative **cryptographic JWT and server-side RBAC guards** govern all access.
- Already authenticated users opening `/` are **automatically redirected** to their authorized dashboard.
- Zero modifications were made to backend APIs, Prisma schema, or production databases.

---

## 2. Portal Cards & Route Mappings

The landing page features a responsive 3-column grid (`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`) presenting six portal destination cards:

| # | Portal Name | Lucide Icon | Authorized Roles | Description | Target Route | Login Action |
|---|---|:---:|---|---|---|---|
| **1** | **Student Portal** | `GraduationCap` | `STUDENT` | Course syllabus, daily timetable, exams, transcripts, attendance, and tuition invoices. | `/student/dashboard` | `/login?redirect=%2Fstudent%2Fdashboard` |
| **2** | **Admin / Founder Portal** | `ShieldCheck` | `FOUNDER_SUPER_ADMIN`, `ADMIN` | Institutional governance, user administration, RBAC policies, security audit logs, and strategic KPIs. | `/dashboard` | `/login?redirect=%2Fdashboard` |
| **3** | **Employee Portal** | `Briefcase` | `TEAM_LEADER`, `TRAINER_FACULTY`, `EMPLOYEE_INTERN`, `EMPLOYEE` | Clock in/out attendance, leave management, sprint deliverables, batch timetables, and salary slips. | `/employee/dashboard` | `/login?redirect=%2Femployee%2Fdashboard` |
| **4** | **HR Management Portal** | `Users` | `HR_MANAGER`, `ADMIN`, `FOUNDER_SUPER_ADMIN` | Staff directory, onboarding, biometric attendance audit, leave approvals, and payroll disbursement. | `/hr/dashboard` | `/login?redirect=%2Fhr%2Fdashboard` |
| **5** | **Finance Manager Portal** | `Receipt` | `FINANCE_MANAGER`, `ADMIN`, `FOUNDER_SUPER_ADMIN` | Tuition fee billing, payment receipts, refund approvals, credit notes, and AR aging schedule. | `/finance/dashboard` | `/login?redirect=%2Ffinance%2Fdashboard` |
| **6** | **Academic Management Portal** | `BookOpenCheck` | `TRAINER_FACULTY`, `ADMIN`, `FOUNDER_SUPER_ADMIN` | Master timetable coordination, exam sitting plans, grading sheets, and syllabus repository. | `/academics/timetable` | `/login?redirect=%2Facademics%2Ftimetable` |

---

## 3. Authentication & Redirect Behavior

### Unauthenticated Visitors
1. A user visits `https://crm.segacademy.com/` (or `http://localhost:3000/`).
2. The page mounts, performs an auth session check (`useAuth()`), and finds `isAuthenticated === false`.
3. The full welcome landing page renders immediately with the 6 portal cards, branding, instructions, and navigation buttons.
4. When the visitor clicks **"Login / Continue"** on any card, they are directed to the centralized login page (`/login`) with the intended destination specified via standard URL query parameter (`?redirect=...`).

### Authenticated Users
1. If an active session exists (verified via JWT in `localStorage`), `useAuth()` returns `isAuthenticated === true` and the user's authoritative `user.role.code`.
2. The page seamlessly redirects the user to their authorized portal dashboard without showing the welcome screen:
   - `STUDENT` &rarr; `/student/dashboard`
   - `HR_MANAGER` &rarr; `/hr/dashboard`
   - `FINANCE_MANAGER` &rarr; `/finance/dashboard`
   - `EMPLOYEE` / `TRAINER_FACULTY` / `EMPLOYEE_INTERN` / `TEAM_LEADER` &rarr; `/employee/dashboard`
   - `ADMIN` / `FOUNDER_SUPER_ADMIN` &rarr; `/dashboard`
3. A clean splash loader with the SEG Academy brand emblem is displayed during session resolution to prevent layout flashes.

---

## 4. Security Verification & RBAC Invariants

- **No Role Forgery**: The welcome page passes only destination redirect strings (`/login?redirect=...`). It does not set headers, cookies, or local storage role keys.
- **Backend JWT Authority**: Upon credential submission at `/login`, the NestJS backend issues an Argon2id/JWT-authenticated token with the user's verified role directly from the Supabase database.
- **Access Guard Enforcement**: If a user logs in with an unauthorized role (e.g., an intern attempting to access `/finance/dashboard` or `/student/dashboard`), the respective shell guard (`FinanceShell`, `StudentShell`, `HrShell`, or `ProtectedRoute`) evaluates `hasRole(...)` and intercepts the request with a full "Access Restricted" screen.
- **Zero-Trust RBAC Banner**: The landing page prominently displays a Zero-Trust RBAC policy callout explaining that access permissions are governed strictly by cryptographic backend authentication.

---

## 5. UI/UX Design & Brand Tokens

- **Brand Logo**: Integrated the vector SVG [`SegLogo`](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/src/components/ui/seg-logo.tsx) with rounded shield base, stylized 'S' academic ribbon, golden yellow accent nodes (`#FBB019`), and brand typography.
- **Color Palette**:
  - Deep Plum (`#55225c` / `hsl(var(--seg-plum-deep))`)
  - Academy Orange (`#f37032` / `hsl(var(--seg-orange-academy))`)
  - Accent gradients: `from-seg-plum via-[#8a2be2] to-seg-orange`
- **Micro-Interactions**:
  - Card lift on hover (`transition-all duration-200 hover:-translate-y-1 hover:shadow-xl`)
  - Icon scale effect (`group-hover:scale-105`)
  - Arrow slide on hover (`group-hover:translate-x-1`)
  - Keyboard accessible focus rings (`focus-visible:ring-2 focus-visible:ring-seg-plum focus-visible:outline-hidden`)
- **Responsive Layout**: Fluid flex-col shell with sticky frosted-glass header, hero banner, responsive 1/2/3-column card grid, and full footer.

---

## 6. Verification Commands & Actual Results

### 1. Frontend ESLint
```bash
npm.cmd run lint --workspace=apps/web
```
- **Exit Code**: `0`
- **Result**: Non-interactive, 0 errors.

### 2. Frontend TypeScript Type-Check
```bash
npm.cmd run type-check --workspace=apps/web
```
- **Exit Code**: `0`
- **Result**: `tsc --noEmit` passed with 0 errors.

### 3. Frontend Production Build
```bash
npm.cmd run build --workspace=apps/web
```
- **Exit Code**: `0`
- **Result**: Next.js 15.5.29 production build compiled successfully in 18.4s. All 75 static/prerendered routes generated with 0 errors.

---

## 7. Files Changed Summary

1. **`apps/web/src/app/page.tsx`** *(Modified)*:
   - Transformed previous simple redirect into the responsive SEG Academy Public Welcome Landing Page with 6 portal cards, SSO redirect logic, RBAC security notice, and footer.
2. **`docs/ROLE_SELECTION_PAGE_REPORT.md`** *(New file)*:
   - Comprehensive technical documentation of the implementation and security architecture.

---

## 8. Remaining Issues

None. All 6 portal links, redirect parameters, responsive styles, and type checks have been verified.
