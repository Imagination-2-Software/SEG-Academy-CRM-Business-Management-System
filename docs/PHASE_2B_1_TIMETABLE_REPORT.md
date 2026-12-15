# Phase 2B.1 â€” Timetable Management Backend Implementation Report

**SEG Academy CRM & Business Management System**
**Engineering Lead & Backend Architecture Review**
**Date:** November 30, 2026
**Status:** COMPLETE & VERIFIED (Zero regressions, 305/305 tests passing)

---

## 1. Executive Summary

In accordance with Phase 2B.1 requirements, a production-grade **Timetable and Class Schedule Management API** has been implemented for the SEG Academy CRM backend. Built on NestJS, Prisma ORM, and PostgreSQL, this module enables comprehensive scheduling of academic batches, automatic collision prevention, role-based authorization, and tamper-evident audit logging.

### Key Highlights
- **Strict Data Consistency:** Every schedule creation and modification is encapsulated in atomic Prisma transactions (`prisma.$transaction`) with relationship checks.
- **Three-Tier Conflict Detection:** Automatically detects and prevents:
  1. **Batch schedule collisions** (a batch cannot have two classes at the same time).
  2. **Instructor double-booking** (a faculty member cannot be scheduled concurrently).
  3. **Classroom reservation conflicts** (a physical room/building cannot host overlapping sessions).
- **Contiguous Interval Support:** Seamlessly allows end-to-start contiguous slots (e.g., 09:30â€“11:30 and 11:30â€“13:30) without false positive collision errors.
- **Granular RBAC Security:**
  - `FOUNDER_SUPER_ADMIN` and `ADMIN` maintain unrestricted scheduling and deletion authority.
  - `TRAINER_FACULTY` can view timetable entries and modify *only* their own assigned sessions, with strict prevention against instructor reassignment.
  - Unprivileged roles (`EMPLOYEE_INTERN`, `STUDENT`) are denied modification access.
- **Audit Logging:** Every create, update, and delete action records structured audit entries into `audit_logs` capturing user identity, IP address, user agent, and payload diffs.
- **Test Coverage:** Added 22 dedicated unit, validation, conflict, and security tests. The complete backend test suite passed with **305 passed, 0 failed**.

---

## 2. API Endpoints Specification

All endpoints are registered under `@Controller('class-schedules')`, resolving to the global API prefix `/api/v1/class-schedules`.

| HTTP Method | Route | Authorization Roles | Description | Status Codes |
|---|---|---|---|---|
| `POST` | `/api/v1/class-schedules` | `FOUNDER_SUPER_ADMIN`, `ADMIN` | Schedule a new class session | `201 Created`, `400 Bad Request`, `404 Not Found`, `409 Conflict` |
| `GET` | `/api/v1/class-schedules` | `FOUNDER_SUPER_ADMIN`, `ADMIN`, `TRAINER_FACULTY` | List & filter schedules with pagination | `200 OK` |
| `GET` | `/api/v1/class-schedules/:id` | `FOUNDER_SUPER_ADMIN`, `ADMIN`, `TRAINER_FACULTY` | Get detailed schedule by ID | `200 OK`, `404 Not Found` |
| `PATCH` | `/api/v1/class-schedules/:id` | `FOUNDER_SUPER_ADMIN`, `ADMIN`, `TRAINER_FACULTY` (own only) | Update timing, room, or session metadata | `200 OK`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`, `409 Conflict` |
| `DELETE` | `/api/v1/class-schedules/:id` | `FOUNDER_SUPER_ADMIN`, `ADMIN` | Remove an existing class schedule | `200 OK`, `404 Not Found` |

---

## 3. Data Transfer Objects (DTOs) & Contracts

### 3.1. `CreateClassScheduleDto`
```typescript
export class CreateClassScheduleDto {
  batchId: string;           // UUIDv4 (Required)
  courseId: string;          // UUIDv4 (Required)
  instructorId?: string;     // UUIDv4 (ProfileEmployee ID, Optional)
  dayOfWeek: DayOfWeek;      // Enum: MONDAY .. SUNDAY (Required)
  startTime: string;         // "HH:mm" 24-hr format (Required)
  endTime: string;           // "HH:mm" 24-hr format (Required)
  roomNumber: string;        // Classroom / Lab name (1-50 chars, Required)
  building?: string;         // Campus building / block (Max 100 chars, Optional)
  sessionType?: SessionType; // Enum: THEORY, PRACTICUM_LAB, SEMINAR, MENTORING (Default: THEORY)
  isActive?: boolean;        // Default: true
}
```

### 3.2. `UpdateClassScheduleDto`
Partial schema of `CreateClassScheduleDto` allowing optional updates to any scheduling attribute while preserving database integrity.

### 3.3. `QueryClassSchedulesDto`
Supports filtering and pagination:
- `page` (Default: 1, min: 1)
- `limit` (Default: 20, max: 100)
- `batchId?: string`
- `courseId?: string`
- `instructorId?: string`
- `dayOfWeek?: DayOfWeek`
- `sessionType?: SessionType`
- `roomNumber?: string`
- `building?: string`
- `isActive?: boolean`
- `search?: string` (Case-insensitive multi-field search across batch code/name, course code/title, classroom, building, and faculty name)

---

## 4. Conflict Detection & Business Integrity Algorithms

### 4.1. Course-Batch Integrity
Before creating or updating a schedule slot, the service verifies that the selected `batchId` belongs to the specified `courseId`:
```typescript
if (batch.courseId !== courseId) {
  throw new BadRequestException(
    `Batch integrity violation: Batch "${batch.name || batch.batchCode}" does not belong to Course "${course.title}".`
  );
}
```

### 4.2. Trainer Eligibility Validation
If an `instructorId` (`ProfileEmployee.id`) is assigned:
1. Verifies the employee record exists.
2. Verifies that `exitDate` is null or in the future:
   `if (instructor.exitDate && new Date(instructor.exitDate) <= new Date()) throw new BadRequestException(...)`
3. Verifies that the associated `User.status === 'ACTIVE'`.

### 4.3. Time Interval Parsing & Validation
All times are strictly parsed into total minutes elapsed from midnight ($0 \le m \le 1439$). The service enforces:
$$t_{\text{end}} > t_{\text{start}}$$
Sessions with identical start/end times or reverse boundaries are rejected with `BadRequestException`.

### 4.4. Collision Detection Formula
Two time intervals $[S_{\text{new}}, E_{\text{new}})$ and $[S_{\text{existing}}, E_{\text{existing}})$ on the same `dayOfWeek` overlap if and only if:
$$S_{\text{existing}} < E_{\text{new}} \quad \land \quad S_{\text{new}} < E_{\text{existing}}$$

This formulation guarantees that back-to-back classes (e.g. 09:30â€“11:30 and 11:30â€“13:30) are correctly treated as non-overlapping:
- Existing: $S_1 = 570, E_1 = 690$
- New: $S_2 = 690, E_2 = 810$
- $S_1 < E_2 \implies 570 < 810$ (True)
- $S_2 < E_1 \implies 690 < 690$ (False) $\implies$ **No conflict detected**.

---

## 5. Security & RBAC Enforcement

1. **Authentication:** All routes are protected by the global `JwtAuthGuard`. Unauthenticated requests receive `401 Unauthorized`.
2. **Role Authorization:**
   - Routes decorated with `@Roles(...)` are verified by `RolesGuard`.
   - `FOUNDER_SUPER_ADMIN` enjoys universal superuser access.
   - `ADMIN` has full operational access across all timetable CRUD operations.
   - `TRAINER_FACULTY` can read all timetable schedules to view student/room allocation.
   - On `PATCH /api/v1/class-schedules/:id`, if the caller is `TRAINER_FACULTY` without administrative roles:
     - The schedule's `instructorId` must match the caller's linked `ProfileEmployee.id`. Any attempt to edit another trainer's schedule throws `ForbiddenException`.
     - Trainers are prevented from reassigning the `instructorId` to another employee (`ForbiddenException`).
   - `DELETE` is strictly restricted to `FOUNDER_SUPER_ADMIN` and `ADMIN`.

---

## 6. Audit Logging

Every state mutation executes an asynchronous audit log entry via `AuditService`:
- `CLASS_SCHEDULE_CREATED`: Resource `ClassSchedule`, records schedule ID, batch ID, course ID, instructor ID, room, and timings.
- `CLASS_SCHEDULE_UPDATED`: Resource `ClassSchedule`, records modified fields diff and updated schedule data.
- `CLASS_SCHEDULE_DELETED`: Resource `ClassSchedule`, records deleted schedule ID, timings, and metadata.

All log entries capture actor identity (`userId`), client IP address, and browser/client User-Agent.

---

## 7. Verification & Test Results

### 7.1. New Test Suite
File: `apps/api/src/academic/__tests__/class-schedules.service.spec.ts`
Tests added:
1. `should successfully create a valid class schedule slot with audit logging`
2. `should reject schedule creation when endTime is not strictly after startTime`
3. `should reject schedule creation when endTime equals startTime`
4. `should reject schedule creation with malformed time format`
5. `should reject schedule creation when batch does not belong to the selected course`
6. `should reject schedule creation if course is not found`
7. `should reject schedule creation if assigned trainer has exited the organisation`
8. `should reject schedule creation if assigned trainer has an inactive user account`
9. `should reject schedule creation when the batch already has an overlapping session on the same weekday`
10. `should reject schedule creation when the trainer is already booked for another session during the time window`
11. `should reject schedule creation when the classroom is already booked for another session during the time window`
12. `should allow contiguous back-to-back sessions (e.g. 09:30-11:30 and 11:30-13:30) without collision`
13. `should list class schedules with pagination and filters`
14. `should find a single class schedule by ID`
15. `should throw NotFoundException if schedule does not exist`
16. `should allow Admin to update schedule details and record audit log`
17. `should allow Trainer Faculty to update their own assigned schedule`
18. `should reject Trainer Faculty trying to update another trainer's schedule (ForbiddenException)`
19. `should reject Trainer Faculty trying to reassign the instructor ID (ForbiddenException)`
20. `should reject update if modified timing creates a conflict`
21. `should successfully delete a schedule and record audit log`
22. `should throw NotFoundException when attempting to delete non-existent schedule`

### 7.2. Test Runner Execution
```bash
> npm run test:api
â„¹ tests 305
â„¹ suites 54
â„¹ pass 305
â„¹ fail 0
â„¹ cancelled 0
â„¹ skipped 0
â„¹ duration_ms 22388.87
```

### 7.3. Type Checks & Compilation
- `npm --workspace=@seg/api run type-check`: **0 errors** (Clean).
- `npm --workspace=@seg/api run build`: **Compiled successfully** (Code 0).
- `npm --workspace=@seg/web run type-check`: **0 errors** (Clean).

---

## 8. Compliance & Commitments
- **Zero database modifications:** No migrations run; Supabase database remained untouched.
- **Zero file regressions:** All existing uncommitted files in working tree were strictly preserved.
- **Zero git writes:** No commits or pushes were executed.
