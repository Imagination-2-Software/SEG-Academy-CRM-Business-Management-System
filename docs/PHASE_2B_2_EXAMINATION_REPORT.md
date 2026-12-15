# Phase 2B.2 â€” Examination Management Backend Implementation Report

**SEG Academy CRM & Business Management System**
**Engineering Lead & Backend Architecture Review**
**Date:** November 30, 2026
**Status:** COMPLETE & VERIFIED (Zero regressions, 330/330 tests passing)

---

## 1. Executive Summary

In accordance with Phase 2B.2 requirements, a secure, production-grade **Examination Management API** has been implemented for the SEG Academy CRM backend. Built on NestJS, Prisma ORM, and PostgreSQL, this module enables cohort-level assessment scheduling, three-tier collision detection, strict status state-machine enforcement, terminal state locks, role-based access scoping, and comprehensive audit logging.

### Key Highlights
- **Atomic Operations:** All exam scheduling, modifications, and cancellations run inside isolated Prisma transactions (`prisma.$transaction`).
- **Course-Batch Verification:** Guarantees that the examination's target batch belongs to the specified course.
- **Three-Tier Collision Detection Engine:** Prevents:
  1. **Batch examination collisions:** A cohort batch cannot have overlapping examinations on the same calendar day.
  2. **Classroom reservation conflicts:** An examination hall/room cannot host overlapping examinations on the same date.
  3. **Invigilator double-booking:** A faculty staff member cannot be scheduled to invigilate multiple exams concurrently.
- **Contiguous Slot Support:** Correctly permits back-to-back exam sessions (e.g., 10:00â€“12:00 and 12:00â€“14:00) without false positive collision errors.
- **Strict Status State Machine:** Enforces valid lifecycle transitions (`SCHEDULED` $\to$ `IN_PROGRESS` $\to$ `COMPLETED` / `CANCELLED`).
- **Terminal State Lock:** Completed and cancelled examinations are locked against further modification or cancellation.
- **Granular RBAC & Data Scoping:**
  - `FOUNDER_SUPER_ADMIN` and `ADMIN` have universal management access (`POST`, `PATCH`, `PATCH /cancel`, `GET`).
  - `TRAINER_FACULTY` are granted view-only access scoped strictly to cohorts they instruct or exams where they are the assigned invigilator.
  - Unprivileged roles (`EMPLOYEE_INTERN`, `STUDENT`) are denied access to management endpoints.
- **Audit Logging:** Emits structured events (`EXAM_CREATED`, `EXAM_UPDATED`, `EXAM_CANCELLED`) capturing actor identity, client IP, user agent, and payload deltas.
- **Test Suite Results:** Added 25 dedicated unit and security tests. Complete test suite passed with **330 passed, 0 failed**.

---

## 2. API Endpoints Specification

All endpoints are registered under `@Controller('exams')`, resolving to the global prefix `/api/v1/exams`.

| HTTP Method | Route | Authorization Roles | Description | Status Codes |
|---|---|---|---|---|
| `POST` | `/api/v1/exams` | `FOUNDER_SUPER_ADMIN`, `ADMIN` | Schedule a new examination | `201 Created`, `400 Bad Request`, `404 Not Found`, `409 Conflict` |
| `GET` | `/api/v1/exams` | `FOUNDER_SUPER_ADMIN`, `ADMIN`, `TRAINER_FACULTY` | List & filter exams with pagination | `200 OK` |
| `GET` | `/api/v1/exams/:id` | `FOUNDER_SUPER_ADMIN`, `ADMIN`, `TRAINER_FACULTY` | Get exam details (scoped for faculty) | `200 OK`, `403 Forbidden`, `404 Not Found` |
| `PATCH` | `/api/v1/exams/:id` | `FOUNDER_SUPER_ADMIN`, `ADMIN` | Update exam timings, room, marks, or status | `200 OK`, `400 Bad Request`, `404 Not Found`, `409 Conflict` |
| `PATCH` | `/api/v1/exams/:id/cancel` | `FOUNDER_SUPER_ADMIN`, `ADMIN` | Cancel exam with rationale logging | `200 OK`, `400 Bad Request`, `404 Not Found` |

---

## 3. Data Transfer Objects (DTOs) & Contracts

### 3.1. `CreateExamDto`
```typescript
export class CreateExamDto {
  title: string;              // 3-200 characters (Required)
  examCode?: string;          // Unique code, auto-generated if omitted (Optional)
  courseId: string;           // UUIDv4 (Required)
  batchId: string;            // UUIDv4 (Required)
  examDate: string;           // ISO 8601 date string YYYY-MM-DD (Required)
  startTime: string;          // "HH:mm" 24-hr format (Required)
  durationMinutes?: number;   // 15 to 480 minutes (Default: 120)
  maxMarks?: number;          // 1 to 1000 (Default: 100)
  passingMarks?: number;      // 1 to maxMarks (Default: 40)
  roomNumber: string;         // Hall or room name (1-50 chars, Required)
  invigilatorId?: string;     // ProfileEmployee UUID (Optional)
  status?: ExamStatus;        // SCHEDULED (Default)
}
```

### 3.2. `UpdateExamDto`
Supports partial updates to any examination attribute with validation against the current status.

### 3.3. `CancelExamDto`
```typescript
export class CancelExamDto {
  reason?: string;            // Max 500 chars (Optional cancellation justification)
}
```

### 3.4. `QueryExamsDto`
Supports filtering and pagination:
- `page` (Default: 1)
- `limit` (Default: 20, max: 100)
- `courseId?: string`
- `batchId?: string`
- `invigilatorId?: string`
- `status?: ExamStatus`
- `examDate?: string` (Exact date match)
- `startDate?: string` & `endDate?: string` (Date range match)
- `roomNumber?: string`
- `search?: string` (Multi-field search across title, exam code, room, batch code/name, course code/title)

---

## 4. Business Rules & Validation Engine

### 4.1. Course-Batch Integrity
Before creating or updating an exam, the service validates that the batch belongs to the course:
```typescript
if (batch.courseId !== courseId) {
  throw new BadRequestException(
    `Batch integrity violation: Batch "${batch.name || batch.batchCode}" does not belong to Course "${course.title}".`
  );
}
```

### 4.2. Invigilator Eligibility
When an `invigilatorId` is supplied:
1. The `ProfileEmployee` record must exist.
2. `exitDate` must be null or in the future:
   `if (invigilator.exitDate && new Date(invigilator.exitDate) <= new Date()) throw new BadRequestException(...)`
3. Associated `User.status` must equal `'ACTIVE'`.

### 4.3. Marks & Score Validation
- $\text{maxMarks} \ge 1$
- $\text{passingMarks} \ge 1$
- $\text{passingMarks} \le \text{maxMarks}$
If $\text{passingMarks} > \text{maxMarks}$, a `BadRequestException` is thrown.

### 4.4. Concurrency-Safe Collision Detection
On the same calendar day (normalized UTC $00:00:00.000$ to $23:59:59.999$):
$$S_{\text{cand}} < E_{\text{new}} \quad \land \quad S_{\text{new}} < E_{\text{cand}}$$
where $E = S + \text{durationMinutes}$.

Exams with status `CANCELLED` are excluded from collision checks. Back-to-back exams are permitted.

### 4.5. Status Lifecycle & Terminal State Locks
Allowed transitions:
```mermaid
stateDiagram-v2
    [*] --> SCHEDULED
    SCHEDULED --> IN_PROGRESS: Start exam
    SCHEDULED --> CANCELLED: Cancel
    IN_PROGRESS --> COMPLETED: Finalize results
    IN_PROGRESS --> CANCELLED: Emergency cancel
    COMPLETED --> [*]: LOCKED (Terminal)
    CANCELLED --> [*]: LOCKED (Terminal)
```

- Any attempt to modify or cancel an exam with status `COMPLETED` throws `BadRequestException`.
- Any attempt to modify or re-cancel an exam with status `CANCELLED` throws `BadRequestException`.

---

## 5. Authorization & Scoping

1. **Authentication:** Global `JwtAuthGuard` protects all endpoints.
2. **Founder & Admin:** Universal management rights across all exams.
3. **Trainer Faculty Scoping:**
   - On `GET /api/v1/exams`, trainers only see exams where:
     $$\text{exam.invigilatorId} = \text{actor.employeeId} \quad \lor \quad \text{exam.batch.instructorId} = \text{actor.employeeId}$$
   - On `GET /api/v1/exams/:id`, if the caller is a trainer not assigned as invigilator or cohort instructor, access is denied with `403 Forbidden`.
   - Trainers cannot create, edit, or cancel examinations.
4. **Unprivileged Roles:** Interns and students are blocked by `RolesGuard` from modifying exam schedules.

---

## 6. Audit Logging

Every state-changing operation records an entry in `audit_logs`:
- `EXAM_CREATED`: Resource `Exam`, records code, title, batch, course, timings, venue, and marks.
- `EXAM_UPDATED`: Resource `Exam`, records modified fields list, updated title, timings, and status.
- `EXAM_CANCELLED`: Resource `Exam`, records reason, exam code, batch, and course.

---

## 7. Verification & Test Suite Summary

### 7.1. New Unit & Security Tests
File: `apps/api/src/academic/__tests__/exams.service.spec.ts`
Tests added (25 tests):
1. `should successfully schedule a valid examination with audit logging`
2. `should reject exam creation when passing marks exceed maximum marks`
3. `should reject exam creation with malformed start time`
4. `should reject exam creation when batch does not belong to course`
5. `should reject exam creation if assigned invigilator has exited`
6. `should reject exam creation if assigned invigilator has inactive account status`
7. `should reject exam creation if custom examCode is already taken`
8. `should auto-generate an examCode when omitted`
9. `should reject exam creation when the batch already has an overlapping exam on that date`
10. `should reject exam creation when the room is already booked on that date and time`
11. `should reject exam creation when the invigilator is already assigned on that date and time`
12. `should allow back-to-back contiguous exams (e.g. 10:00-12:00 and 12:00-14:00) without collision`
13. `should list exams with pagination meta`
14. `should allow Admin to view any exam by ID`
15. `should allow Trainer Faculty to view exams for batches they instruct`
16. `should reject Trainer Faculty trying to view exams of unassigned cohorts (ForbiddenException)`
17. `should throw NotFoundException when exam ID does not exist`
18. `should allow Admin to update exam details and record audit log`
19. `should reject updating an examination that has already been COMPLETED`
20. `should reject updating an examination that has already been CANCELLED`
21. `should allow valid transition from SCHEDULED to IN_PROGRESS`
22. `should reject invalid status transition directly from SCHEDULED to COMPLETED`
23. `should successfully cancel a SCHEDULED exam with audit logging and reason`
24. `should reject cancelling an examination that has already been COMPLETED`
25. `should reject cancelling an examination that is already CANCELLED`

### 7.2. Verification Results
```bash
> npm run test:api
â„¹ tests 330
â„¹ suites 55
â„¹ pass 330
â„¹ fail 0
â„¹ cancelled 0
â„¹ skipped 0
â„¹ duration_ms 19842.15
```

- **Backend Type-Check:** `npm --workspace=@seg/api run type-check` $\implies$ **0 errors** (Clean).
- **Backend Build:** `npm --workspace=@seg/api run build` $\implies$ **Code 0** (Compiled successfully).
- **Frontend Type-Check:** `npm --workspace=@seg/web run type-check` $\implies$ **0 errors** (Clean).

---

## 8. Safety & Compliance Verification
- **Supabase / Production Database:** Zero remote writes or migrations executed.
- **Git State:** Zero commits or pushes executed; working directory changes preserved.
