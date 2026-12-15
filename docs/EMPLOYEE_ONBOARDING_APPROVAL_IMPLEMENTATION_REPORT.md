# SEG Academy CRM â€” Employee Onboarding, Invitation, Activation & Approval Implementation Report

**Date**: December 1, 2026
**Scope**: Full-stack implementation of employee creation, single-use invitation generation, employee self-activation (password setup), and Founder/Admin approval/rejection lifecycle, while strictly avoiding any connection or mutation against live Supabase PostgreSQL.

---

## 1. Delivery Status Matrix (Strict Separation)

| Stage | Status | Details |
| :--- | :--- | :--- |
| **1. Local Code Implemented** | **YES** | Backend (`apps/api`), database schema/migration (`packages/database`), and frontend (`apps/web`) changes written cleanly. |
| **2. Prisma Migration Prepared** | **YES** | Idempotent SQL migration written at `packages/database/prisma/migrations/20261201000000_employee_onboarding_approval_invitations/migration.sql`. Schema validated locally with `@seg/database`. |
| **3. Applied to Supabase Database** | **NO (Not Applied)** | `prisma migrate deploy` / `db push` was **NOT** executed, per safety constraints. Live Supabase database was not touched. |
| **4. Live Supabase Persistence Verified** | **NO (Not Verified)** | End-to-end persistence against live PostgreSQL/Supabase could **NOT** be verified until migration approval/deployment and database E2E run. |

---

## 2. Database Schema & Prepared Migration

### Prisma Schema Updates (`packages/database/prisma/schema.prisma`)
- **`AccountStatus` enum**: Extended with `PENDING_APPROVAL` and `REJECTED` alongside `ACTIVE`, `INACTIVE`, `SUSPENDED`, and `INVITED`.
- **`EmployeeApprovalStatus` enum**: Added with values `PENDING_APPROVAL`, `APPROVED`, and `REJECTED`.
- **`ProfileEmployee` (`employees` table)**: Added `approvalStatus` (default `PENDING_APPROVAL`), `approvedById` (nullable FK -> `users.id`), `approvedAt`, `rejectionReason`, `invitedAt`, `activatedAt`, relation `approvedBy`, and indexes on `approvalStatus` / `approvedById`.
- **`EmployeeInvitationToken` (`employee_invitation_tokens` table)**: Added persistent table storing `employeeId`, `userId`, unique SHA-256 `tokenHash`, `createdById`, `expiresAt`, `usedAt`, `revokedAt`, and `createdAt`. Plaintext tokens are never persisted.

### Prepared Migration SQL
- File: `packages/database/prisma/migrations/20261201000000_employee_onboarding_approval_invitations/migration.sql`
- Includes safe idempotent DDL (`ADD VALUE IF NOT EXISTS`, guarded enum/constraint creation) and a backward-compatible backfill marking pre-existing `ACTIVE` employee accounts as `APPROVED` so existing active staff are not locked out upon deployment.
- **Note on `prisma generate` on Windows**: `npm.cmd --workspace=@seg/database run validate` passed. Regenerating Prisma Client updated `node_modules/.prisma/client/index.d.ts` and `index.js`, while replacing `query_engine-windows.dll.node` hit a Windows file lock (`EPERM`) from a pre-existing running Node process in the environment. Restarting local servers and running `npx prisma generate` cleanly before deployment is recommended.

---

## 3. Workflow, Role Permissions & Security Controls

### Workflow Implemented
1. **Employee Creation (`HR_MANAGER` / `ADMIN` / `FOUNDER_SUPER_ADMIN`)**:
   - Atomically creates `User` (`status: INVITED`, unguessable Argon2id placeholder hash), `ProfileEmployee` (`approvalStatus: PENDING_APPROVAL`, `invitedAt: now`), optional `InternDetails`, and a cryptographically random 32-byte invitation token stored solely as a SHA-256 hash (`72h` TTL).
   - Auto-generates `employeeCode` if omitted; enforces unique email and employeeCode constraints (`409 Conflict`).
   - Prevents privilege escalation: `HR_MANAGER` cannot assign `ADMIN` or `FOUNDER_SUPER_ADMIN` (`403 Forbidden`); `ADMIN` cannot assign `FOUNDER_SUPER_ADMIN` (`403 Forbidden`).
   - Raw invitation token / `activationPath` is suppressed in `NODE_ENV=production` API responses (intended for email delivery integration when enabled) and never written to server logs or audit logs.
2. **Account Activation (Invited Employee via Public Link)**:
   - Public rate-limited endpoint `POST /api/v1/auth/employee/activate` (`5 req / 60s`) validates token hash, expiry (`expiresAt > now`), unused/unrevoked state, and eligible account status (`!= REJECTED/SUSPENDED`).
   - Atomically consumes token (`updateMany` guarded on `usedAt: null, revokedAt: null`), hashes the employee's chosen password with **Argon2id**, transitions `User.status` to `PENDING_APPROVAL`, sets `ProfileEmployee.activatedAt`, logs `EMPLOYEE_ACCOUNT_ACTIVATED`, and issues **zero** JWT or refresh tokens.
3. **Resend Invitation (`HR_MANAGER` / `ADMIN` / `FOUNDER_SUPER_ADMIN`)**:
   - `POST /api/v1/employees/:id/resend-invitation` revokes all prior unused tokens and issues a fresh 72h single-use hashed token for employees who are not yet activated/rejected.
4. **Founder / Admin Approval & Rejection (`FOUNDER_SUPER_ADMIN` / `ADMIN` only)**:
   - `POST /api/v1/employees/:id/approve`: Blocks `HR_MANAGER` and self-approval (`403 Forbidden`); requires account activation prior to approval (`400 Bad Request` while `INVITED`); atomically sets `User.status = ACTIVE` and `ProfileEmployee.approvalStatus = APPROVED` with `approvedById` and `approvedAt`.
   - `POST /api/v1/employees/:id/reject`: Requires a non-blank reason (`400 Bad Request`); sets `User.status = REJECTED`, `approvalStatus = REJECTED`, stores `rejectionReason`, and revokes all active refresh tokens and invitation tokens.
   - `PATCH /api/v1/employees/:id/status`: Blocks setting any unapproved employee `ACTIVE` (`403 Forbidden`); revokes active refresh tokens when suspending or deactivating.
5. **Authentication & Session Enforcement (`AuthService.login` & `JwtAuthGuard`)**:
   - Both `login()` and `JwtAuthGuard.canActivate()` enforce `user.status === 'ACTIVE'` AND `employee.approvalStatus === 'APPROVED'`. `INVITED`, `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`, and `INACTIVE` accounts cannot sign in or use existing tokens.

---

## 4. Backend & Frontend Implementation Inventory

### Backend (`apps/api`)
- `apps/api/src/auth/dto/employee-activation.dto.ts` â€” `ActivateEmployeeDto` (`token`, password complexity 8â€“128 chars).
- `apps/api/src/auth/auth.service.ts` & `apps/api/src/auth/auth.controller.ts` â€” `activateEmployee()`, login `approvalStatus` check, `@Public() @RateLimit(...) @Post('employee/activate')`.
- `apps/api/src/auth/guards/jwt-auth.guard.ts` â€” Live database `employee.approvalStatus === 'APPROVED'` verification on authenticated requests.
- `apps/api/src/organization/dto/employee.dto.ts` â€” Optional `employeeCode`, `ApproveEmployeeDto`, `RejectEmployeeDto`, `approvalStatus` filter, updated `UpdateEmployeeStatusDto`.
- `apps/api/src/organization/organization.service.ts` & `organization.controller.ts` â€” Onboarding, invitation lifecycle, approval/rejection, status transitions, and `@Roles` isolation (`FOUNDER_SUPER_ADMIN`, `ADMIN`, `HR_MANAGER` for creation/directory/resend; strictly `FOUNDER_SUPER_ADMIN`, `ADMIN` for approve/reject/status).
- `apps/api/src/hr/dto/hr.dto.ts` & `apps/api/src/hr/hr.service.ts` â€” Onboarding summary metrics (`invitedCount`, `pendingApprovalCount`, `rejectedCount`) and employee lifecycle fields (`approvalStatus`, `approvedBy`, `approvedAt`, `rejectionReason`, `invitedAt`, `activatedAt`).
- `apps/api/src/organization/__tests__/organization.service.spec.ts` & `employee-onboarding.spec.ts` â€” Updated mocks and added full stateful security workflow unit/guard tests.

### Frontend (`apps/web`)
- `apps/web/src/lib/api/organization.ts` & `apps/web/src/lib/api/hr.ts` â€” Updated lifecycle types, badges (`getAccountStatusBadge`, `getApprovalStatusBadge`), API clients (`resendEmployeeInvitation`, `approveEmployee`, `rejectEmployee`, `activateEmployeeAccount`), and onboarding response mapping.
- `apps/web/src/app/employees/create/page.tsx` â€” Role dropdown restricted for HR callers, non-prod invitation activation link panel on creation, optional employee code.
- `apps/web/src/app/employees/page.tsx` â€” Dual Account Status & Approval Status filters/badges, HR manager access.
- `apps/web/src/app/employees/[id]/page.tsx` â€” Onboarding & Approval Lifecycle panel plus role-gated Resend Invitation, Approve, Reject (with mandatory reason), and Suspend/Activate actions.
- `apps/web/src/app/hr/onboarding/page.tsx` â€” Onboarding status summary cards, lifecycle tracking table, HR invitation resend button, and Founder/Admin-only Approve/Reject controls.
- `apps/web/src/app/activate-employee/page.tsx` â€” Public activation page (`POST /api/v1/auth/employee/activate`) showing clear pending-approval confirmation without issuing tokens.

---

## 5. Local Verification Results (Latest Runs)

| Check Command | Scope | Result | Notes |
| :--- | :--- | :--- | :--- |
| `npm.cmd --workspace=@seg/database run validate` | Prisma schema syntax & relations | **PASS** (exit 0) | Validated locally; not migrated to Supabase. |
| `npm.cmd --workspace=@seg/api run type-check` | Backend TypeScript (`tsc --noEmit`) | **PASS** (exit 0) | 0 errors across API & tests. |
| `npm.cmd run test:api` | Full `@seg/api` unit & security suite | **PASS** (exit 0) | **364 / 364 tests passing** across **58 suites** (`0` failures, `0` skipped), mocked Prisma + real Argon2id/JWT services. |
| `npm.cmd --workspace=@seg/api run build` | Backend NestJS build (`nest build`) | **PASS** (exit 0) | Compiled cleanly. |
| `npm.cmd --workspace=@seg/web run type-check` | Frontend TypeScript (`tsc --noEmit`) | **PASS** (exit 0) | 0 errors. |
| `npm.cmd --workspace=@seg/web run lint` | Frontend ESLint (`next lint`) | **PASS** (exit 0) | 0 errors; pre-existing `react-hooks/exhaustive-deps` warnings remain on 22 pages (including existing `employees/*`). |
| `npm.cmd --workspace=@seg/web run build` | Frontend production build (`next build`) | **PASS** (exit 0) | Compiled cleanly across **76 routes** including `/activate-employee`, `/hr/onboarding`, `/employees`, `/employees/create`, and `/employees/[id]`. |

---

## 6. Pending Steps Before Production / Live Verification
1. Stop any running local Node server locking `query_engine-windows.dll.node` and run `npm.cmd --workspace=@seg/database run generate` cleanly.
2. Review `packages/database/prisma/migrations/20261201000000_employee_onboarding_approval_invitations/migration.sql` and apply explicitly via `npx prisma migrate deploy` against the target Supabase database when ready.
3. Configure outbound email delivery (SMTP/provider) to deliver `/activate-employee?token=...` links in `NODE_ENV=production` where plaintext tokens are omitted from API responses.
4. Execute live database integration / Playwright E2E verification against a seeded environment once the migration is applied.
