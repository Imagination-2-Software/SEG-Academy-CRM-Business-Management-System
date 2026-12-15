# SEG Academy CRM â€” Study Materials Storage Security & Production-Readiness Audit

**Date:** December 1, 2026
**Audit Type:** READ-ONLY Architecture, Security, Persistence & Production-Readiness Audit
**Scope:**
- `apps/api/src/academic/study-materials-storage.service.ts`
- `apps/api/src/academic/study-materials.service.ts`
- `apps/api/src/academic/study-materials.controller.ts`
- `apps/api/src/academic/dto/study-material.dto.ts`
- `apps/api/src/main.ts`, `apps/api/src/common/config/env.validation.ts`, `apps/api/src/common/security/security-headers.middleware.ts`
- `packages/database/prisma/schema.prisma` (`StudyMaterial`, `MaterialCategory`, `ProfileStudent`)
- `apps/web/src/app/academics/materials/page.tsx` & `apps/web/src/app/student/materials/page.tsx`
- `apps/api/src/academic/__tests__/study-materials.service.spec.ts`

---

## 1. Executive Summary

The Study Materials backend provides clean NestJS controller boundaries, role-based visibility scoping (`ADMIN`/`FOUNDER_SUPER_ADMIN`, instructed-cohort `TRAINER_FACULTY`, enrolled `STUDENT`), audit event logging, and unit test coverage (`23` tests in `study-materials.service.spec.ts`).

**However, the module is NOT production-ready for real file storage or delivery.** The audit verified **4 Critical**, **5 High**, **4 Medium**, and **2 Low/Informational** findings across storage durability, upload mechanics, MIME/extension validation, authorization scoping, and bucket isolation.

### Top Production Blockers
1. **Ephemeral In-Memory Storage (`Critical`)**: When live storage credentials are missing or not loaded into `apps/api`, uploaded files reside solely in a process-local `Map` (`simulatedStorage`) and are permanently destroyed on server restart or across instances.
2. **Fabricated File Downloads (`Critical`)**: Missing storage objects silently return synthesized dummy PDFs/ZIPs/TXTs with `200 OK` and a `STUDY_MATERIAL_DOWNLOADED` audit record instead of failing safely.
3. **Arbitrary Bucket Key Overwrite via Client-Supplied `storageKey` + `x-upsert: true` (`Critical`)**: Authenticated faculty/admins can pass a `customStorageKey` (e.g., pointing to `students/<id>/kyc/...` in the shared `seg-crm-documents` bucket) and overwrite objects in storage *before* DB uniqueness validation runs.
4. **Extension vs. Binary Content Mismatch (`Critical`)**: The permissive UTF-8 text fallback in `validateFileSignature()` allows arbitrary HTML/JS/script payloads to pass validation without checking that the detected binary type matches the filename extension (`originalFileName`) or `fileFormat`.
5. **100 KB Express Body Limit Blocks Inline Uploads + Unwired Frontend (`High`)**: Default Express JSON limits reject real Base64 uploads > ~75 KB while `academics/materials` and `student/materials` remain client-side mock screens not yet wired to `/api/v1/materials`.

---

## 2. Current Storage Architecture

```mermaid
flowchart LR
    FE["Frontend (academics/materials & student/materials)<br/>[Currently hardcoded local state, NOT wired to API]"]
    API["StudyMaterialsController<br/>(/api/v1/materials)"]
    SVC["StudyMaterialsService<br/>(RBAC scoping + Prisma CRUD)"]
    STG["StudyMaterialsStorageService"]
    ENV{"isStorageConfigured()?"}
    SB["Supabase Storage REST API<br/>${endpoint}/object/${bucket}/${key}<br/>[x-upsert: true]"]
    RAM["In-Memory Map (simulatedStorage)<br/>+ Synthetic PDF/ZIP/TXT Generator"]
    DB["PostgreSQL (study_materials table)<br/>storageBucket: 'seg-crm-documents'"]

    FE -. "Not connected yet" .-> API
    API --> SVC
    SVC --> STG
    SVC --> DB
    STG --> ENV
    ENV -- "endpoint & secretKey present" --> SB
    ENV -- "missing / placeholder" --> RAM
```

### Observed Environment Configuration Status (Read-Only Check)
- `packages/database/.env`: `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY`, and `STORAGE_SECRET_KEY` are `PLACEHOLDER_OR_EMPTY` (`STORAGE_PROVIDER` and `STORAGE_BUCKET` are set).
- Root `.env`: `STORAGE_ENDPOINT` and `STORAGE_SECRET_KEY` are set, `STORAGE_ACCESS_KEY` is `PLACEHOLDER_OR_EMPTY`. Note that `ConfigModule` in `apps/api/src/app.module.ts:37-40` loads `['.env.local', '.env']` relative to runtime CWD (`apps/api`), where no `apps/api/.env` exists locally.
- `apps/api/src/common/config/env.validation.ts`: **Does not validate any `STORAGE_*` environment variables at startup.**

---

## 3. Security & Architecture Findings (Classified by Severity)

### CRITICAL-01: Ephemeral In-Memory Storage & Silent Non-Durable Persistence
- **Location**:
  - `apps/api/src/academic/study-materials-storage.service.ts:62, 73-80, 291-297`
  - `apps/api/src/academic/study-materials.service.ts:289-307`
- **Technical Root Cause**:
  1. When `isStorageConfigured()` returns `false`, `storeFile()` writes the binary buffer only to `private simulatedStorage = new Map<string, StoredMaterialPayload>()` in Node.js heap memory.
  2. In `StudyMaterialsService.create()` (`289-307`), if `dto.fileContentBase64` is omitted, no binary file is validated or stored at allâ€”yet the API persists the metadata row with an auto-generated `storageKey` and returns `201 Created`.
- **Realistic Impact**: Every uploaded study material disappears upon process restart, redeployment, crash, or load-balanced request routing to another replica. Metadata records become dangling pointers with zero underlying content.
- **Blocks Production?**: **YES â€” Direct production blocker.**
- **Recommended Fix**: Fail closed (`503 Service Unavailable`) when durable object storage is unconfigured in `production`/`staging`; require verifiable object existence (e.g., direct signed upload completion check or non-empty binary payload) before creating a `StudyMaterial` DB record.

---

### CRITICAL-02: Synthetic Binary Generator Serves Fabricated Files as Genuine Downloads
- **Location**:
  - `apps/api/src/academic/study-materials-storage.service.ts:358-396`
  - `apps/api/src/academic/study-materials.service.ts:718-733`
- **Technical Root Cause**: When `isStorageConfigured()` is `false` and `simulatedStorage.get(storageKey)` misses, `getFile()` fabricates synthetic PDF (`%PDF-1.4 ...`), empty ZIP (`PK\x03\x04`), or placeholder plain-text buffers (`lines 364-395`), which `StudyMaterialsService.download()` streams with `200 OK` and logs `STUDY_MATERIAL_DOWNLOADED`.
- **Realistic Impact**: Students and instructors silently receive bogus 50-byte stub documents if the storage cache resets or if storage env vars are misconfigured/placeholder, masking real data loss and corrupting audit integrity.
- **Blocks Production?**: **YES â€” Direct production blocker.**
- **Recommended Fix**: Remove synthetic file generation completely outside explicit unit-test mocks; return `404 Not Found` when a storage object does not exist and `503 Service Unavailable` when storage is unconfigured.

---

### CRITICAL-03: Client-Supplied `storageKey` + `x-upsert: true` Enables Cross-Course & Cross-Module Bucket Overwrite
- **Location**:
  - `apps/api/src/academic/dto/study-material.dto.ts:86-96, 186-193`
  - `apps/api/src/academic/study-materials-storage.service.ts:211-244, 262`
  - `apps/api/src/academic/study-materials.service.ts:286-322, 527-568`
- **Technical Root Cause**:
  1. `CreateStudyMaterialDto.storageKey` and `UpdateStudyMaterialDto.storageKey` accept arbitrary client-supplied paths.
  2. `UpdateStudyMaterialDto.storageKey` (`dto:186-193`) omits the `@Matches(/^[a-zA-Z0-9_\-./]+$/)` character restriction present on `CreateStudyMaterialDto`.
  3. `StudyMaterialsStorageService.storeFile()` sends `'x-upsert': 'true'` (`line 262`) to `${endpoint}/object/${bucket}/${storageKey}` *before* Prisma checks `studyMaterial.findUnique({ where: { storageKey } })` (`service:314-321`).
  4. `StudyMaterial` shares bucket `seg-crm-documents` with student KYC (`DocumentStorageService` prefix `students/{studentId}/kyc/...`), and `validateStorageKey()` does not restrict keys to `materials/{courseId}/`.
- **Realistic Impact**: An authenticated `TRAINER_FACULTY` user can pass `storageKey: "students/<uuid>/kyc/<file>.pdf"` or another course's `storageKey` during `POST` or `PATCH` to overwrite existing KYC documents or other courses' curriculum assets in object storage (even if the DB transaction subsequently throws `409 Conflict`!).
- **Blocks Production?**: **YES â€” Direct security & data-integrity blocker.**
- **Recommended Fix**: Remove `storageKey` completely from `CreateStudyMaterialDto` and `UpdateStudyMaterialDto` so all object keys are exclusively server-generated (`materials/{courseId}/{uuid}.{ext}`), set `'x-upsert': 'false'`, and isolate study materials into a dedicated private bucket.

---

### CRITICAL-04: Magic-Byte Validation Bypass & Extension/Content Mismatch
- **Location**:
  - `apps/api/src/academic/study-materials-storage.service.ts:23-52, 85-194`
  - `apps/api/src/academic/study-materials.service.ts:291, 533`
- **Technical Root Cause**:
  1. `StudyMaterialsService.create()` (`291`) and `update()` (`533`) invoke `storeFile()` without passing `declaredMime`.
  2. `validateFileSignature()` (`125-138`) treats *any* buffer without a `0x00` null byte in the first 512 bytes as `text/plain`.
  3. `validatePayload()` (`148-194`) validates the extension of `originalName` and separately calls `validateFileSignature()`, **but never verifies that the detected binary signature matches the filename extension or `dto.fileFormat`**.
- **Realistic Impact**: A user can upload arbitrary HTML/JavaScript/script payloads under `originalFileName: "lecture.pdf"` and `fileFormat: "PDF"`, or disguise arbitrary text inside `.png`/`.docx`/`.zip` names. Additionally, allowing `.js`, `.ts`, `.py`, and uninspected `.zip` archives without malware scanning or OOXML structure verification creates malicious script distribution and zip-bomb risks.
- **Blocks Production?**: **YES â€” Security validation blocker.**
- **Recommended Fix**: Enforce strict extension-to-signature equivalence (e.g., `.pdf` must match `%PDF-`, `.png` must match `\x89PNG`, `.docx`/`.pptx` must verify OOXML ZIP entries), restrict `fileFormat` to a validated enum, and add server-side malware scanning / strict MIME mapping.

---

### HIGH-01: Default 100 KB Express Body Limit Breaks 50 MB Inline Uploads; Uncapped Base64 Allocation Risks DoS
- **Location**:
  - `apps/api/src/main.ts:11`
  - `apps/api/src/academic/dto/study-material.dto.ts:98-103, 195-200`
  - `apps/api/src/academic/study-materials.service.ts:289-290, 531-532`
  - `apps/api/src/academic/study-materials-storage.service.ts:21, 157`
- **Technical Root Cause**: `main.ts` relies on Express's default `100 KB` `express.json()` limit while `MAX_MATERIAL_FILE_SIZE` is `50 MB` (`~67 MB` Base64). Conversely, `CreateStudyMaterialDto.fileContentBase64` lacks `@MaxLength()`, and `StudyMaterialsService` decodes `Buffer.from(dto.fileContentBase64, 'base64')` eagerly in memory before `storeFile()` checks buffer length.
- **Realistic Impact**: Real uploads > ~75 KB fail with `413 Payload Too Large`; if global JSON limits were raised to `70 MB`, concurrent uploads would cause severe V8 heap spikes and memory DoS.
- **Blocks Production?**: **YES â€” Functional & availability blocker for files > 75 KB.**
- **Recommended Fix**: Replace Base64-in-JSON uploads with either multipart streaming (`FileInterceptor` with `limits: { fileSize }` as used in `StudentsController`) or, ideally, **pre-signed direct-to-storage upload URLs** so 50 MB binaries never pass through the API Node heap.

---

### HIGH-02: Trainer Faculty Cross-Course IDOR Reassignment in `update()`
- **Location**: `apps/api/src/academic/study-materials.service.ts:501-568`
- **Technical Root Cause**: In `update()`, authorization for `TRAINER_FACULTY` checks `existing.courseId` and `existing.batchId` (`lines 506-510`), **but never verifies authorization against `dto.courseId` or `dto.batchId`** when updating those fields.
- **Realistic Impact**: A trainer assigned to Course A can upload a material under Course A and call `PATCH /api/v1/materials/:id` with `{ courseId: "<Course B UUID>", batchId: null }` to inject arbitrary materials into Course B (instructed by another faculty member and visible to Course B's students).
- **Blocks Production?**: **YES â€” Authorization bypass / IDOR blocker.**
- **Recommended Fix**: When `TRAINER_FACULTY` supplies `dto.courseId` or `dto.batchId`, enforce `getTrainerInstructionContext()` authorization on the **target** `targetCourseId`/`targetBatchId` as well as the existing record.

---

### HIGH-03: Non-Atomic Storage Deletion & Orphaned Blob Accumulation on Update / Purge Failures
- **Location**:
  - `apps/api/src/academic/study-materials.service.ts:531-568, 639-646`
  - `apps/api/src/academic/study-materials-storage.service.ts:402-423`
- **Technical Root Cause**:
  1. `update()` uploads a replacement file before the Prisma transaction; it never deletes the previous `existing.storageKey` upon success, and never cleans up the newly uploaded file if Prisma fails.
  2. `remove(..., permanent=true)` calls `storageService.deleteFile()` *before* `prisma.studyMaterial.delete()`, outside transaction rollback control, and `deleteFile()` ignores non-2xx HTTP responses from Supabase (`lines 408-419`).
- **Realistic Impact**: Failed storage deletes silently succeed while DB rows vanish (orphaned paid storage blobs); failed DB deletes leave broken metadata pointing to purged blobs.
- **Blocks Production?**: **Partially (Operational integrity issue; fix before scaling).**
- **Recommended Fix**: Delete DB records inside a transaction first (or mark `PENDING_PURGE` in an outbox table), verify HTTP `res.ok || res.status === 404` on storage delete with retry/cleanup queue, and purge old keys only after DB commit succeeds.

---

### HIGH-04: Unmigrated `ProfileStudent.userId` Query Failure in `getStudentEnrolmentContext()`
- **Location**: `apps/api/src/academic/study-materials.service.ts:74-88`
- **Technical Root Cause**: When `actor.studentId` is not present on the request context, `getStudentEnrolmentContext()` queries `prisma.profileStudent.findUnique({ where: { userId: actor.userId } })`. Per our verified database check, `students.userId` does not yet exist in the un-migrated Supabase database.
- **Realistic Impact**: Any `STUDENT` token lacking `studentId` (for example, if `email` differs or post-refresh lookup falls back) triggers a `500 Internal Server Error` from Prisma (`P2022` column missing). Note: `JwtAuthGuard` currently populates `studentId` via `email` lookup, mitigating this *only* when user email and student profile email match identically.
- **Blocks Production?**: **YES if student login goes live before Phase 2A DB migration is deployed.**
- **Recommended Fix**: Align database migration (`students.userId`) before enabling student portal live traffic, or temporarily include fallback lookup by `actor.email` while un-migrated.

---

### HIGH-05: Frontend Materials Pages Not Integrated with Backend API (Fake Client-Side State)
- **Location**:
  - `apps/web/src/app/academics/materials/page.tsx:58-95, 117-146, 298-304`
  - `apps/web/src/app/student/materials/page.tsx:44-85, 200-206`
- **Technical Root Cause**: Neither frontend view calls `/api/v1/materials` or `/api/v1/materials/:id/download`. Uploads create in-memory React array entries with a free-text `"Estimated Size"` input (no `<input type="file">`), and downloads only trigger a toast banner.
- **Realistic Impact**: Users cannot actually upload or download study materials through the web UI.
- **Blocks Production?**: **YES â€” End-to-end feature blocker.**
- **Recommended Fix**: Implement an `apps/web/src/lib/api/materials.ts` client and connect `<input type="file">` uploads + authenticated blob/signed downloads on both portals.

---

### MEDIUM-01: Missing `Cache-Control` Header & Full-Buffer Memory Consumption on Download
- **Location**:
  - `apps/api/src/academic/study-materials.controller.ts:105-111`
  - `apps/api/src/academic/study-materials-storage.service.ts:334-344`
- **Technical Root Cause**: `StudyMaterialsController.download()` lacks `Cache-Control: private, no-store, no-cache, must-revalidate` (unlike `StudentsController.streamDocument:246`). In addition, both `getFile()` and `res.send(file.buffer)` read the entire object (up to 50 MB) into memory instead of streaming.
- **Realistic Impact**: Shared/campus lab browsers or intermediate caches could retain restricted course materials, and concurrent downloads of large files increase OOM risk.
- **Recommended Fix**: Add `Cache-Control: private, no-store, no-cache, must-revalidate`, preserve global `X-Content-Type-Options: nosniff` (`security-headers.middleware.ts:52`), and issue short-lived signed URLs or stream `res.body` using `StreamableFile`.

---

### MEDIUM-02: Hardcoded `storageBucket` in Database Record & Shared KYC Bucket
- **Location**:
  - `apps/api/src/academic/study-materials.service.ts:334`
  - `apps/api/src/academic/study-materials-storage.service.ts:65`
  - `packages/database/prisma/schema.prisma:989`
- **Technical Root Cause**: `StudyMaterialsService.create()` hardcodes `storageBucket: 'seg-crm-documents'` even if `process.env.STORAGE_BUCKET` is customized, and reuses the same bucket as `DocumentStorageService` (student KYC PII/ID documents). `StudyMaterialsStorageService` also reads `process.env` directly rather than NestJS `ConfigService`.
- **Realistic Impact**: Bucket configuration changes break DB metadata provenance; sharing one bucket mixes PII KYC documents and educational assets under one IAM/bucket boundary.
- **Recommended Fix**: Inject `ConfigService`, store `this.storageService.getBucketName()`, and provision a dedicated private `seg-study-materials` bucket separate from `seg-kyc-documents`.

---

### MEDIUM-03: `fileFormat` Accepts Arbitrary Strings & Diverges from Actual MIME / Extension
- **Location**:
  - `apps/api/src/academic/dto/study-material.dto.ts:66-74, 167-175`
  - `apps/api/src/academic/study-materials.service.ts:735`
- **Technical Root Cause**: `fileFormat` only validates `@MinLength(2) @MaxLength(20)` and is concatenated directly into `Content-Disposition` filename (`safeFilename`) in `download()`, regardless of the actual MIME type returned by storage.
- **Recommended Fix**: Restrict `fileFormat` to a strict enum matching allowed extensions and derive extension from verified binary metadata.

---

### MEDIUM-04: Trainer Scoping Ignores `ClassSchedule.instructorId`
- **Location**: `apps/api/src/academic/study-materials.service.ts:127-137`
- **Technical Root Cause**: Trainer instruction context queries only `Batch.instructorId`, not `ClassSchedule.instructorId`.
- **Impact**: Co-instructors or session faculty assigned in timetable schedules (`ClassSchedule`) are denied upload/access to their batch's materials unless listed as primary `Batch.instructorId`. (Informational/Medium operational limitation.)

---

### LOW / INFORMATIONAL-01: URL-Encoding Missing on Storage Fetch Paths & `STORAGE_*` Startup Validation Omitted
- **Location**:
  - `apps/api/src/academic/study-materials-storage.service.ts:255, 314, 407`
  - `apps/api/src/common/config/env.validation.ts:20-107`
- **Details**: `EnvironmentVariables` does not validate `STORAGE_PROVIDER`, `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, or `STORAGE_SECRET_KEY` at startup; `delete` and `fetch` paths interpolate `storageKey` directly without `encodeURIComponent` per segment.

### LOW / INFORMATIONAL-02 (Unverified Environment Assumption): Remote Supabase Bucket Privacy & RLS Policies
- **Details**: Because live Supabase API connections and bucket inspection are prohibited in this read-only audit, it is **unverified** whether the remote `seg-crm-documents` bucket exists, has `public = false`, enforces a 50 MB bucket upload cap, or enforces private RLS rules.

---

## 4. Upload & Download Flow Analysis

| Stage | Current Behavior | Security / Reliability Verification |
|---|---|---|
| **1. Frontend Form** | `academics/materials` uses mock React array + text size box | **Broken**: No file input or API integration |
| **2. HTTP Transport** | `POST /api/v1/materials` (`application/json` with `fileContentBase64`) | **Blocked > ~75 KB** by Express default 100 KB JSON limit; `@MaxLength` missing on DTO |
| **3. Auth & RBAC** | `JwtAuthGuard` + `RolesGuard` (`ADMIN`, `FOUNDER_SUPER_ADMIN`, `TRAINER_FACULTY`) | **Mostly Solid**, except `update()` fails to verify `TRAINER_FACULTY` ownership on new `dto.courseId`/`dto.batchId` |
| **4. Key & Validation** | Allows client `customStorageKey`; checks magic bytes with permissive `text/plain` fallback | **Vulnerable**: Extension/content mismatch; `x-upsert: true` overwrites before DB check |
| **5. Persistence** | Supabase REST if configured; else RAM `Map`; metadata-only accepted without binary | **Unacceptable**: Data lost on restart; metadata-only creates orphaned pointers |
| **6. Download** | `GET /api/v1/materials/:id/download` checks RBAC & enrolment, buffers payload via `res.send` | **Risky**: Fabricated stub returned on miss; missing `Cache-Control: no-store`; full-heap buffering |
| **7. Deletion** | Default soft-archive (`isPublished: false`); `?permanent=true` Super Admin only | **Non-Atomic**: Storage delete errors ignored; old files orphaned on `PATCH` replacement |

---

## 5. Data Persistence & Failure Mode Matrix

| Failure Scenario | Current System Outcome | Severity |
|---|---|---|
| API process restarts or deploys | All files uploaded in simulated mode are **permanently lost** | **Critical** |
| Horizontal scaling (2+ API instances) | Instance B misses Instance A's `simulatedStorage` and returns **fake PDFs** | **Critical** |
| Metadata-only `POST /materials` | Returns `201 Created` with fake `storageKey`; downloads return synthetic stub | **Critical** |
| Remote Supabase returns `5xx` during `DELETE` | DB row is deleted; storage file becomes permanent orphan | **High** |
| Remote Supabase unreachable on `GET` | Throws `500 InternalServerErrorException` | **Medium** |
| `STORAGE_ENDPOINT` / `STORAGE_SECRET_KEY` missing in Prod | Silently degrades to RAM + synthetic stubs instead of failing startup | **Critical** |

---

## 6. Recommended Permanent Storage Architecture

Given the project already runs on **Supabase PostgreSQL** and has initial REST storage patterns in `DocumentStorageService`:

### Option Comparison

| Criterion | Option A: **Supabase Storage Private Buckets** (Recommended) | Option B: **AWS S3 / Cloudflare R2 Private Bucket** | Option C: **Local Disk (`./uploads`)** |
|---|---|---|---|
| **Compatibility with Current Stack** | Native to existing Supabase project, single vendor/billing, matches existing `STORAGE_*` design | Requires new cloud credentials, IAM policies, AWS SDK v3 (`@aws-sdk/client-s3`), extra vendor | Incompatible with stateless containers / multi-instance deployments |
| **Access Control & Security** | Private bucket (`public: false`) + short-lived signed upload/download URLs + strict RLS | Private bucket + IAM + Pre-signed S3 URLs | Vulnerable to path traversal & host disk exhaustion; no native signed URLs |
| **Memory & Scalability** | Direct client-to-Supabase pre-signed `PUT` upload + signed `GET` download bypasses NestJS RAM entirely | Direct client-to-S3 pre-signed URLs | Buffers through NestJS process |
| **Operational Overhead** | Low (managed backups, CDN edge caching for signed URLs, zero extra SDK required if using REST or `@supabase/supabase-js`) | Medium (separate IAM/bucket lifecycle setup) | High (volume mounts, backup scripts) |

### Recommended Architecture: Dedicated Private Supabase Storage Bucket + Pre-Signed URL Flow
1. **Separate Private Buckets**:
   - `seg-study-materials` (`public = false`, `file_size_limit = 52428800`, allowed MIME list configured on bucket).
   - Keep `seg-kyc-documents` strictly isolated for student KYC PII.
2. **Pre-Signed Two-Step Upload (or Multipart Streaming with `@fastify`/`multer` disk/stream)**:
   - **Step 1 (`POST /api/v1/materials/upload-intent`)**: Backend validates RBAC, course/batch integrity, extension, and size metadata; generates server-only `storageKey = materials/{courseId}/{uuid}.{ext}`; returns a short-lived (5-minute) Supabase signed upload URL.
   - **Step 2 (Direct Browser `PUT` to Signed URL)**: Client uploads binary up to 50 MB directly to private Supabase Storage (zero NestJS heap impact).
   - **Step 3 (`POST /api/v1/materials` finalize)**: Backend verifies object existence and metadata via storage `HEAD`/metadata API (plus optional magic-byte inspection via range request `bytes=0-511`) inside a transaction before creating the `StudyMaterial` row.
3. **Authenticated Download via Short-Lived Signed URLs (60â€“120s TTL)**:
   - `GET /api/v1/materials/:id/download` verifies JWT, RBAC, and active student enrolment, logs `STUDY_MATERIAL_DOWNLOADED`, and either returns a 60-second signed private download URL (`Cache-Control: no-store`) or streams directly without buffering 50 MB into Node RAM.

---

## 7. Prioritized Remediation Plan

1. **P0 â€” Immediate Blockers (Before Any Production Enablement)**:
   - Disable `simulatedStorage` and synthetic binary fallback in `NODE_ENV=production|staging`; fail closed (`503 Service Unavailable`) if storage is unconfigured, and enforce `STORAGE_*` checks in `env.validation.ts`.
   - Remove `storageKey` input from `CreateStudyMaterialDto` and `UpdateStudyMaterialDto`; enforce server-only UUID-based keys under `materials/{courseId}/` with `x-upsert: false`.
   - Enforce strict extension-to-magic-byte matching and reject metadata-only `create()` without confirmed uploaded object.
   - Fix `TRAINER_FACULTY` cross-course reassignment bug in `StudyMaterialsService.update()`.
2. **P1 â€” High Priority Reliability & Scalability**:
   - Replace Base64-in-JSON upload with Pre-Signed Upload URLs (or `multipart/form-data` streaming) to eliminate the 100 KB Express limit and heap DoS risk.
   - Provision dedicated private `seg-study-materials` bucket in Supabase and decouple from `seg-kyc-documents`.
   - Make update-replacement and permanent purge atomic/idempotent with verified HTTP response checking on `DELETE` and cleanup of superseded files.
   - Wire `apps/web/src/app/academics/materials/page.tsx` and `apps/web/src/app/student/materials/page.tsx` to real backend endpoints.
   - Resolve `students.userId` database migration before live student enrolment queries run.
3. **P2 â€” Hardening & Defense-in-Depth**:
   - Add `Cache-Control: private, no-store, no-cache, must-revalidate` and streaming on downloads.
   - Add `ClassSchedule.instructorId` to trainer scoping context and enum-restrict `fileFormat`.
   - Integrate antivirus/malware scanning for uploaded archives/documents.

---

## 8. Tests Required After Remediation

1. **Startup & Fail-Closed Storage Tests**: Verify API rejects upload/download with `503` when `STORAGE_*` is missing/placeholder in production mode (no synthetic stubs returned).
2. **Storage Key & Overwrite Security Tests**: Confirm any client-supplied `storageKey` in `POST`/`PATCH` is rejected (`forbidNonWhitelisted`), and verify `x-upsert: false` prevents overwriting existing keys or `students/` KYC prefixes.
3. **Magic-Byte & Extension Spoofing Tests**: Upload HTML/JS payload named `lecture.pdf`, `.exe` renamed `.pdf`, corrupted ZIP claiming `.docx`, and confirm `400 Bad Request`.
4. **Trainer Cross-Course IDOR Tests**: Confirm `TRAINER_FACULTY` attempting `PATCH /materials/:id` with an unassigned `courseId` or `batchId` fails with `403 Forbidden`.
5. **Upload Size & Memory Bounds Tests**: Verify `50 MB + 1 byte` upload fails cleanly before full buffer allocation; verify multipart or pre-signed flow handles `10â€“50 MB` files without `413` errors.
6. **Atomic Update & Purge Cleanup Tests**: Confirm failed DB transaction cleans up newly uploaded blob; confirm failed storage `DELETE` throws/retries cleanly rather than silently orphaning objects; confirm successful file replacement deletes the prior storage object.
7. **End-to-End Browser Upload/Download Verification**: Test real file upload in `/academics/materials`, enrolment-scoped download in `/student/materials`, `Cache-Control: no-store` header verification, and `403` denial for unenrolled students and interns.
