# SEG Academy CRM â€” Phase 2 Study Materials High-Severity Security Remediation Report

**Date:** December 1, 2026
**Scope:** Strictly `HIGH-01` (Secure File Upload Transport) and `HIGH-02` (Trainer Cross-Course Reassignment IDOR) from [STUDY_MATERIALS_STORAGE_SECURITY_AUDIT.md](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/docs/STUDY_MATERIALS_STORAGE_SECURITY_AUDIT.md)
**Boundaries Respected:** Did not raise Express's global `100 KB` `express.json()` limit; no live Supabase connections, bucket creation, or Prisma migrations; no production `.env` / secret edits; no frontend integration (`HIGH-05`) or DB migration (`HIGH-04`); no changes to unrelated modules.

---

## 1. Security Fixes Implemented

### `HIGH-01` â€” Secure Multipart/Form-Data File Upload Transport
- **Replaced Base64-in-JSON with Multer `multipart/form-data` Upload Transport**:
  - Updated `POST /api/v1/materials` and `PATCH /api/v1/materials/:id` in [study-materials.controller.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials.controller.ts) to use `@UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))` and `@UploadedFile()`.
  - Updated OpenAPI `@ApiConsumes` / `@ApiBody` schemas (`file` binary upload on `POST` and optional `file` replacement on `PATCH` supporting both `multipart/form-data` and JSON metadata edits) and documented `HTTP 413`.
  - Preserved `apps/api/src/main.ts`'s default `100 KB` `express.json()` body limit untouched.
- **Enforced Bounded Transport & Storage 50 MB Limits**:
  - Exported `MATERIAL_MULTER_OPTIONS` in [study-materials-storage.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials-storage.service.ts) enforcing `limits: { fileSize: MAX_MATERIAL_FILE_SIZE (50 MB), files: 1, fields: 20, fieldSize: 16 KB, parts: 25 }` plus an early `fileFilter` calling `StudyMaterialsStorageService.validateFilenameAndExtension()` before buffering files into memory.
  - Updated `StudyMaterialsStorageService.validatePayload()` to enforce `50 MB` (`PayloadTooLargeException` -> `HTTP 413`) and reject incomplete uploads where `reportedSize !== buffer.length` (`BadRequestException` -> `HTTP 400`).
- **Removed Client-Supplied Base64/Key Trust & Added Multipart Form Parsing**:
  - Removed `fileContentBase64`, `originalFileName`, `fileSize`, and `MAX_BASE64_PAYLOAD_LENGTH` from [study-material.dto.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/dto/study-material.dto.ts) so legacy Base64 JSON payloads are rejected under global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`.
  - Added `parseOptionalBoolean` and `batchId` normalization `@Transform` helpers so `multipart/form-data` string booleans (`'true'`/`'false'`) and empty/`'null'` batch clears validate cleanly.
  - Preserved Phase 1 binary magic-byte inspection, extension-to-MIME validation, server-side UUID storage key generation (`materials/{courseId}/{uuid}.{ext}`), bucket isolation (`seg-study-materials`), `x-upsert: false`, and transactional rollback cleanup (ignoring spoofable client MIME headers except to reject explicit extension mismatches, with canonical `Content-Type` always derived server-side).

### `HIGH-02` â€” Trainer Cross-Course & Cross-Batch Reassignment IDOR Prevention
- **Independent Source & Destination Scoping in `StudyMaterialsService.update()`**:
  - Added shared `isTrainerAuthorizedForCohort(context, courseId, batchId)` in [study-materials.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials.service.ts) and enforced it across both `create()` and `update()`.
  - When a `TRAINER_FACULTY` user updates a material, `update()` now verifies:
    1. **Source Authorization**: Actor uploaded the material or instructs the existing material's course/cohort.
    2. **Destination Authorization (Independent of Existing Course & Uploader Ownership)**: `targetCourseId` (`dto.courseId ?? existing.courseId`) and `targetBatchId` (`dto.batchId !== undefined ? dto.batchId : existing.batchId`) must fall within the trainer's `instructedCourseIds` / `instructedBatchIds`. If `targetBatchId` is present, the trainer must explicitly instruct that exact destination batch (blocking cross-batch injections into another trainer's cohort within the same course).
- **Pre-Storage Batch-Course Integrity Check**:
  - Moved `validateBatchAndCourse(this.prisma, targetCourseId, targetBatchId)` *before* replacement file upload (`storageService.storeFile()`) and *before* `prisma.$transaction()` so unauthorized reassignments (`403 Forbidden`), missing courses/batches (`404 Not Found`), and destination `batch.courseId !== targetCourseId` mismatches (`400 BadRequestException`) fail cleanly without creating orphaned storage objects or mutating metadata.
- **Preserved Authorized Permissions**:
  - `FOUNDER_SUPER_ADMIN` and `ADMIN` retain full cross-course and cross-batch reassignment privileges, and assigned trainers retain intra-scope create/update/replace permissions.

---

## 2. Files Changed

| File | Summary of Changes |
|---|---|
| [study-materials-storage.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials-storage.service.ts) | Exported `UploadedMaterialFile` interface and `MATERIAL_MULTER_OPTIONS`; extracted static `validateFilenameAndExtension()`; enforced `PayloadTooLargeException` (`413`) and incomplete-buffer (`reportedSize !== buffer.length`) checks in `validatePayload()`; allowed neutral `application/octet-stream` transport fallback while deriving authoritative `Content-Type` strictly server-side from magic bytes. |
| [study-material.dto.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/dto/study-material.dto.ts) | Removed `fileContentBase64`, `originalFileName`, `fileSize`, and `MAX_BASE64_PAYLOAD_LENGTH`; added `parseOptionalBoolean` and `batchId` normalization `@Transform` decorators for `multipart/form-data`. |
| [study-materials.controller.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials.controller.ts) | Switched `create` (`POST /api/v1/materials`) and `update` (`PATCH /api/v1/materials/:id`) to `@UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))` and `@UploadedFile()`; required binary `file` upload on `create`; updated Swagger `@ApiConsumes`, `@ApiBody`, and `413` responses. |
| [study-materials.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials.service.ts) | Replaced Base64 decoding with `UploadedMaterialFile` validation in `create()` and `update()`; added `isTrainerAuthorizedForCohort()` helper; enforced independent destination `(targetCourseId, targetBatchId)` checks for `TRAINER_FACULTY` and pre-storage `validateBatchAndCourse()` verification in `update()`. |
| [study-materials.service.spec.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/__tests__/study-materials.service.spec.ts) | Updated Phase 1 fixtures to `UploadedMaterialFile`; added real Express + Multer `multipart/form-data` HTTP test (`3.7`, testing `> 100 KB` upload, `.html` `fileFilter` rejection, and `> 50 MB` `413` rejection without altering Express JSON limits) plus `HIGH-02` IDOR/authorization tests (`5.4`â€“`5.7`). |

---

## 3. Investigation: Why Previous API Test Count Was 358 vs 354 (and Now 359)

Inspection of all `36` `.spec.ts` files in `apps/api/src` and `apps/api/package.json` (`scripts.test`) confirmed:
1. **No test suites or unrelated tests were excluded or deleted**: All `36` `.spec.ts` files in `apps/api/src` match the explicit `node --test` globs in `apps/api/package.json`, and all other 56 suites (`35` spec files) consistently contribute **`335` passing tests**.
2. **Reason `358 -> 354` happened after Phase 1**: Prior to Phase 1, [STUDY_MATERIALS_STORAGE_SECURITY_AUDIT.md](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/docs/STUDY_MATERIALS_STORAGE_SECURITY_AUDIT.md#L19) documented **`23` tests in `study-materials.service.spec.ts`** (`335 + 23 = 358`). During Phase 1 (`CRITICAL-01`â€“`CRITICAL-04`), `study-materials.service.spec.ts` was rewritten into `19` fail-closed security tests (`1.1`â€“`5.3`), removing/replacing the `4` legacy tests that had asserted removed/insecure behaviors (in-memory fallback storage, synthetic dummy downloads, client-supplied `storageKey`, and permissive plain-text/code uploads): `335 + 19 = 354`.
3. **Current Phase 2 Test Count (`359`)**: Adding `5` new tests (`3.7` and `5.4`â€“`5.7`) brings `study-materials.service.spec.ts` to **`24` passing tests**, raising the verified API suite total to **`359` passing tests** (`335 + 24 = 359`).

---

## 4. Verification Results

| Check | Command | Observed Result |
|---|---|---|
| Backend Type-Check | `npm.cmd --workspace=@seg/api run type-check` (`tsc --noEmit`) | **Passed** (exit code `0`) |
| Full Backend Test Suite | `npm.cmd run test:api` | **Passed** â€” **`359/359` tests passing across `57` suites** (`0` failed, `0` skipped, `0` cancelled; includes all **`24/24`** tests in `StudyMaterialsService, Controller & Storage Security Suite (Phase 1 + Phase 2)`) |
| Backend Production Build | `npm.cmd --workspace=@seg/api run build` (`nest build`) | **Passed** (exit code `0`) |

---

## 5. Remaining Production Blockers (Out of Phase 2 Scope)

1. **`HIGH-04` â€” Unmigrated `ProfileStudent.userId` Column**: `getStudentEnrolmentContext()` queries `prisma.profileStudent.findUnique({ where: { userId } })` when `actor.studentId` is absent; pending Phase 2A Supabase DB migration must be approved and applied.
2. **`HIGH-05` â€” Unwired Frontend Study Materials UI**: [academics/materials/page.tsx](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/src/app/academics/materials/page.tsx) and [student/materials/page.tsx](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/web/src/app/student/materials/page.tsx) still use local React mock state and must be wired to the `multipart/form-data` `/api/v1/materials` endpoints.
3. **Supabase Environment & Bucket Provisioning**: Create private bucket `seg-study-materials` (`public = false`, `50 MB` limit, restricted MIME list & private RLS) and populate live `STORAGE_ENDPOINT`, `STORAGE_SECRET_KEY`, and `STUDY_MATERIALS_STORAGE_BUCKET` in runtime deployment config (otherwise API cleanly fails closed with `503 Service Unavailable`).
4. **Remaining Medium / Low Hardening (`MEDIUM-01`, `MEDIUM-04`, `LOW-01`, `HIGH-01` memory scaling)**: `memoryStorage` buffers up to `50 MB` per active concurrent upload and `download()` buffers payload via `res.send` (future improvement: pre-signed direct-to-storage upload/download URLs + `StreamableFile`); `ClassSchedule.instructorId` co-instructor scoping; OOXML structure/malware scanning; `STORAGE_*` checks in `apps/api/src/common/config/env.validation.ts`; and ESLint v9 flat config setup in `apps/api`.
