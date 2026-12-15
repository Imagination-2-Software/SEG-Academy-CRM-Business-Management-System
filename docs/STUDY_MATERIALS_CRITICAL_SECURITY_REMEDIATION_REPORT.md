# SEG Academy CRM â€” Phase 1 Study Materials Critical Security Remediation Report

**Date:** December 1, 2026
**Scope:** Phase 1 Critical Storage Security Fixes (`CRITICAL-01` through `CRITICAL-04` from [STUDY_MATERIALS_STORAGE_SECURITY_AUDIT.md](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/docs/STUDY_MATERIALS_STORAGE_SECURITY_AUDIT.md))
**Constraints Respected:** No live Supabase connections, no bucket creation, no Prisma schema migrations or database writes, no `.env` edits, no High/Frontend scope expansion, no git commits/pushes.

---

## 1. Vulnerabilities Fixed

### `CRITICAL-01` â€” Removed In-Memory Simulated Storage & Metadata-Only Uploads
- Removed the process-local `simulatedStorage` `Map` fallback from `StudyMaterialsStorageService` (`apps/api/src/academic/study-materials-storage.service.ts`).
- Added `assertStorageConfigured()` so missing or placeholder `STORAGE_ENDPOINT` / `STORAGE_SECRET_KEY` credentials fail closed with `ServiceUnavailableException` (`HTTP 503`) on upload, download, and delete operations instead of silently caching files in volatile memory.
- Required verified binary upload inputs (`fileContentBase64` and `originalFileName`) on `CreateStudyMaterialDto` (`apps/api/src/academic/dto/study-material.dto.ts`) and in `StudyMaterialsService.create()` (`apps/api/src/academic/study-materials.service.ts`).
- Enforced upload-first persistence: `StudyMaterialsService.create()` uploads the validated file to persistent object storage first, persists the `StudyMaterial` record inside `prisma.$transaction`, and executes compensating `storageService.deleteFile()` cleanup if the database transaction fails.

### `CRITICAL-02` â€” Eliminated Synthetic/Fabricated File Downloads
- Completely removed the synthetic binary generator (`%PDF-1.4`, empty `PK`, and fabricated plain-text stubs) from `StudyMaterialsStorageService.getFile()`.
- Missing storage objects (`HTTP 404` from persistent storage) now throw `NotFoundException` (`HTTP 404`), never `200 OK` with dummy bytes.
- Ensured `StudyMaterialsService.download()` retrieves the real object from persistent storage *before* recording the `STUDY_MATERIAL_DOWNLOADED` audit log entry.
- Added `'Cache-Control': 'private, no-store, no-cache, must-revalidate'` and `503` Swagger `@ApiResponse` metadata on `GET /api/v1/materials/:id/download` in `StudyMaterialsController`.

### `CRITICAL-03` â€” Enforced Server-Controlled UUID Storage Keys, Bucket Isolation & No-Upsert
- Removed client-supplied `storageKey` completely from both `CreateStudyMaterialDto` and `UpdateStudyMaterialDto`. Under global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`, any caller supplying `storageKey` is rejected (`HTTP 400`).
- Enforced exclusive server-side UUID key generation using `crypto.randomUUID()` under `materials/{courseId}/{uuid}.{ext}`.
- Tightened `validateStorageKey()` with `STRICT_MATERIAL_STORAGE_KEY_REGEX` (`materials/{courseId}/{uuid}.{ext}`), explicitly blocking `students/` KYC prefixes, `..`, encoded traversal sequences (`%2e`, `%2f`, `%5c`), backslashes, and null bytes.
- Replaced `'x-upsert': 'true'` with `'x-upsert': 'false'` in `StudyMaterialsStorageService.storeFile()` so existing objects can never be overwritten silently.
- Isolated Study Materials into a dedicated bucket (`STUDY_MATERIALS_STORAGE_BUCKET || 'seg-study-materials'` via `getBucketName()`), separate from the student KYC bucket (`seg-crm-documents`).
- Hardened `StudyMaterialsService.update()` replacement flow (compensating delete on DB rollback, cleanup of superseded blob after commit, rejecting `fileFormat` changes without a replacement upload) and made permanent deletion (`remove(..., permanent=true)`) execute Prisma deletion and HTTP-verified `deleteFile()` inside `$transaction`.

### `CRITICAL-04` â€” Enforced Strict Binary Magic-Byte, Extension & MIME Validation
- Removed the permissive UTF-8 `text/plain` fallback in `validateFileSignature()` that previously permitted arbitrary HTML/JavaScript/script payloads.
- Replaced arbitrary string validation on `fileFormat` with the `AllowedMaterialFormat` enum (`PDF`, `DOCX`, `PPTX`, `ZIP`, `PNG`, `JPEG`, `JPG`) and added `MAX_BASE64_PAYLOAD_LENGTH = 70_000_000` checked prior to Base64 buffer allocation (`decodeBase64Payload()`).
- Implemented `EXTENSION_POLICY_MAP` across allowed extensions (`pdf`, `docx`, `pptx`, `zip`, `png`, `jpg`, `jpeg`) validating:
  1. Filename extension allowlist,
  2. Binary magic bytes (`%PDF-`, `\x89PNG`, `\xFF\xD8\xFF`, `PK\x03\x04`),
  3. Optional declared MIME consistency, and
  4. Equivalence between uploaded file signature/extension and `dto.fileFormat` (`assertDeclaredFormatMatches()`).

---

## 2. Files Changed

| File | Summary of Changes |
|---|---|
| [study-material.dto.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/dto/study-material.dto.ts) | Added `AllowedMaterialFormat` enum and `MAX_BASE64_PAYLOAD_LENGTH`; removed `storageKey` from create/update DTOs; made `fileContentBase64` and `originalFileName` required on `CreateStudyMaterialDto`. |
| [study-materials-storage.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials-storage.service.ts) | Removed `simulatedStorage` and synthetic generator; added `assertStorageConfigured()` (`503`), bucket isolation (`seg-study-materials`), `x-upsert: 'false'`, UUID key generation, strict traversal/cross-module key checks, strict extension/MIME/magic-byte policy, `404` on missing objects, and HTTP status verification in `deleteFile()`. |
| [study-materials.service.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials.service.ts) | Added bounded Base64 decoding & `fileFormat` equivalence verification; required persisted uploads on `create()` with compensating rollback; cleaned up old blobs on `update()`; made permanent `remove()` transactional with storage deletion; kept all existing RBAC, cohort enrolment, and audit logging checks intact. |
| [study-materials.controller.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/study-materials.controller.ts) | Added `'Cache-Control': 'private, no-store, no-cache, must-revalidate'` on downloads and documented `503` Swagger responses. |
| [study-materials.service.spec.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/__tests__/study-materials.service.spec.ts) | Rewrote and expanded tests into `StudyMaterialsService & Storage Critical Security Remediation Suite` covering fail-closed `503`, missing object `404`, DTO rejection of `storageKey`, `x-upsert: false`, bucket isolation, HTML/JS/executable rejection, MIME/signature/extension mismatch detection, size bounds, transactional rollbacks, cleanup, and preserved RBAC checks (`globalThis.fetch` mocked; no live Supabase calls). |

---

## 3. Tests Added & Verification Results

### Study Materials Critical Security Test Cases Added (`18/18` passing)
Suite: `StudyMaterialsService & Storage Critical Security Remediation Suite` in [study-materials.service.spec.ts](file:///c:/Users/segac/OneDrive/Desktop/SEG-Academy-CRM-Business-Management-System/apps/api/src/academic/__tests__/study-materials.service.spec.ts):
- **Storage Fail-Closed & No Synthetic Content (`1.1`â€“`1.3`)**: Unconfigured/placeholder credentials fail with `ServiceUnavailableException` (`503`); missing storage objects return `NotFoundException` (`404`) without fabricated fallback bytes.
- **Server-Controlled Keys & Isolation (`2.1`â€“`2.3`)**: Client-supplied `storageKey` rejected on `POST`/`PATCH` under `ValidationPipe`; server generates UUID keys in `seg-study-materials` with `x-upsert: false`; `validateStorageKey()` blocks `students/` KYC paths, `..`, and encoded traversals.
- **Strict File & Magic-Byte Validation (`3.1`â€“`3.6`)**: Rejects HTML/JS disguised payloads, executables/scripts/SVG/TXT, extension-vs-magic-byte mismatches, MIME mismatches, `dto.fileFormat` mismatches, and oversized > 50 MB / Base64 payloads before DB writes.
- **Upload Integrity & Atomic Lifecycle (`4.1`â€“`4.4`)**: Enforces mandatory upload fields on create, rolls back uploaded objects on DB transaction failures, deletes superseded blobs on update replacement, and executes atomic permanent delete.
- **Preserved RBAC & Enrolment Access (`5.1`â€“`5.3`)**: Verifies enrolled student download + audit logging, unenrolled student / intern denial, and assigned trainer cohort permissions vs. unassigned course and permanent delete denial.

### Executed Verification Commands

| Check | Command | Result |
|---|---|---|
| Backend Type-Check | `npm.cmd --workspace=@seg/api run type-check` (`tsc --noEmit`) | **Passed** (exit code `0`) |
| Full Backend Test Suite | `npm.cmd run test:api` | **Passed** (`354/354` tests passing across `57` suites; `0` failed, `0` skipped, `0` cancelled; includes all `18` Study Materials security tests) |
| Backend Production Build | `npm.cmd --workspace=@seg/api run build` (`nest build`) | **Passed** (exit code `0`) |
| Backend Lint | `npm.cmd --workspace=@seg/api run lint` | **Failed** (exit code `2` â€” pre-existing repository gap: `ESLint: 9.39.5`, `ESLint couldn't find an eslint.config.(js|mjs|cjs) file` in `apps/api`) |

---

## 4. Remaining Production Blockers (Out of Phase 1 Scope)

1. **`HIGH-01` â€” 100 KB Express JSON Body Limit & Base64 Transport**: `apps/api/src/main.ts` uses default `100 KB` `express.json()`, blocking inline Base64 uploads larger than ~75 KB; Base64 transport should be replaced with `multipart/form-data` streaming or pre-signed direct-to-storage upload URLs.
2. **`HIGH-02` â€” Trainer `update()` Cross-Course Reassignment IDOR**: `StudyMaterialsService.update()` validates `TRAINER_FACULTY` permissions against the existing record's `courseId`/`batchId`, but does not yet enforce trainer assignment against reassigned `dto.courseId`/`dto.batchId`.
3. **`HIGH-04` â€” Unmigrated `ProfileStudent.userId` Column**: `getStudentEnrolmentContext()` still relies on `prisma.profileStudent.findUnique({ where: { userId } })` when `actor.studentId` is absent.
4. **`HIGH-05` â€” Unwired Frontend Screens**: `apps/web/src/app/academics/materials/page.tsx` and `apps/web/src/app/student/materials/page.tsx` remain client-side mock screens not yet wired to `/api/v1/materials`.
5. **Streaming, Scoping & Startup Validation (`MEDIUM-01`, `MEDIUM-04`, `LOW-01`)**: Full-buffer download/upload handling (replace with `StreamableFile` / signed URLs), `ClassSchedule.instructorId` co-instructor scoping, `STORAGE_*` startup validation in `apps/api/src/common/config/env.validation.ts`, and OOXML internal entry / malware scanning remain pending.

---

## 5. Issues Still Requiring Supabase Configuration or Approval

1. **Create Dedicated Private Bucket (`seg-study-materials`)**: Provision `seg-study-materials` in Supabase Storage with `public = false`, `50 MB` (`52428800` bytes) file size limit, restricted MIME allowlist, and private RLS policies isolated from `seg-crm-documents`.
2. **Configure Runtime Storage Environment Variables**: Supply valid `STORAGE_ENDPOINT`, `STORAGE_SECRET_KEY`, and `STUDY_MATERIALS_STORAGE_BUCKET=seg-study-materials` in the runtime `.env` / deployment secret configuration read by `@seg/api` (note: `packages/database/.env` currently contains placeholder/empty storage values and `apps/api` has no local `.env`). Without live credentials configured, the API now intentionally fails closed with `503 Service Unavailable`.
3. **Database Schema Migration**: Approve and apply the pending Prisma migration adding `students.userId` (`ProfileStudent.userId`) and Phase 2A academic columns to Supabase PostgreSQL before enabling live student portal traffic.
