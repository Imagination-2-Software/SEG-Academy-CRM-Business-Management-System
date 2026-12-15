# SEG Academy CRM â€” Frontend Hygiene & Polish Report

**Date**: 2026-11-30
**Scope**: Frontend Hygiene (`apps/web`), Non-Interactive ESLint Setup, Notification Component Polish, and Verification Suite.

---

## 1. Executive Summary

This phase performed targeted, non-breaking frontend hygiene on the SEG Academy CRM (`apps/web`). All tasks were executed under strict safety rules: zero changes to backend services, zero database/Prisma schema changes, zero database writes or migrations, and zero Git resets or commits.

Key Accomplishments:
1. **ESLint Setup**: Configured `apps/web/.eslintrc.json` using Next.js `core-web-vitals` ruleset. Installed exact matching `eslint@^9.0.0` and `eslint-config-next@^15.1.7` in `@seg/web` devDependencies.
2. **Non-Interactive CI/CD Linting**: `npm.cmd run lint --workspace=apps/web` now runs completely non-interactively without prompting and passes with exit code 0.
3. **Escaped JSX Quotes**: Fixed unescaped HTML entity warnings/errors in `notifications/page.tsx`, `tasks/page.tsx`, and `tasks/[id]/page.tsx` (`&apos;`, `&ldquo;`, `&rdquo;`).
4. **Eliminated `window.alert()` Calls**: Replaced all blocking browser `window.alert()` calls in `/academics/exams`, `/academics/materials`, and `/student/materials` with non-blocking, responsive, accessible (`role="alert"` / `role="status"`, `aria-live="polite"`) inline banners and auto-dismissing floating toast notifications.
5. **Full Verification Passed**: Frontend ESLint (exit code 0), TypeScript type-check (`tsc --noEmit`, exit code 0), Next.js production build (75 routes prerendered, exit code 0), and API backend suite (283/283 tests passed, exit code 0).

---

## 2. ESLint Configuration Details

### Context & Root Cause
In Next.js 15, running `next lint` without an explicit ESLint configuration file in the workspace prompted the developer interactively:
```
? How would you like to configure ESLint? https://nextjs.org/docs/app/api-reference/config/eslint
â¯  Strict (recommended)
   Base
   Cancel
```
In non-interactive environments (CI/CD, npm scripts, automation agents), this caused the process to fail immediately with exit code 1 or hang. Furthermore, `apps/web/package.json` was missing `eslint` and `eslint-config-next` in its devDependencies.

### Applied Configuration
1. Created `apps/web/.eslintrc.json`:
```json
{
  "extends": "next/core-web-vitals"
}
```
2. Installed devDependencies in `apps/web/package.json`:
   - `eslint`: `^9.0.0`
   - `eslint-config-next`: `^15.1.7`

### JSX Entity Fixes
- `apps/web/src/app/notifications/page.tsx`: Escaped apostrophe in `You're All Caught Up` to `You&apos;re All Caught Up`.
- `apps/web/src/app/tasks/page.tsx`: Escaped quotation marks in task deliverable notes to `&ldquo;` and `&rdquo;`.
- `apps/web/src/app/tasks/[id]/page.tsx`: Escaped quotation marks in rubric review feedback to `&ldquo;` and `&rdquo;`.

---

## 3. Replaced `window.alert()` Locations & Implementation

All blocking `window.alert()` dialogs in the three targeted academic and student pages have been completely replaced with accessible, non-blocking UI notifications:

| File | Line | Previous Action | New Accessible Implementation |
|---|---|---|---|
| `apps/web/src/app/academics/exams/page.tsx` | 109 | `alert('Please fill out all required exam fields.');` | Replaced with inline form error banner (`role="alert"`) inside the modal with amber warning badge and dismiss button. |
| `apps/web/src/app/academics/exams/page.tsx` | 268 | `alert(\`Exam details for ${ex.title} downloaded.\`)` | Replaced with floating toast (`role="status"`, `aria-live="polite"`) displaying sitting plan docket download confirmation with 4-second auto-dismiss. |
| `apps/web/src/app/academics/materials/page.tsx` | 111 | `alert('Please complete all required fields.');` | Replaced with inline modal error banner with alert icon, clear messaging, and dismiss button. |
| `apps/web/src/app/academics/materials/page.tsx` | 285 | `alert(\`Downloading ${item.title}...\`)` | Replaced with floating toast notification confirming asset download initiation with file size and auto-dismiss. |
| `apps/web/src/app/student/materials/page.tsx` | 192 | `alert(\`Starting download for ${item.title}...\`)` | Replaced with non-blocking toast banner with checkmark icon, asset metadata, and auto-dismiss. |

### UI & Accessibility Standards Followed:
- **Semantic ARIA attributes**: Used `role="status"` and `aria-live="polite"` for non-disruptive feedback, and `role="alert"` for form validation errors.
- **Auto-Dismissal**: Informational toasts automatically dismiss after 3.5 to 4.0 seconds via React `useEffect` timers, with explicit cleanup on unmount.
- **Manual Dismissal**: Accessible dismiss button (`<X />`) provided on every banner and toast with clear `aria-label`.
- **Branding Consistency**: Styled according to SEG Academy color tokens (Plum `#55225c`, Emerald `#10b981`, Amber `#f59e0b`, Sky `#0284c7`).

---

## 4. Verification Commands & Actual Results

### Command 1: Frontend ESLint
```bash
npm.cmd run lint --workspace=apps/web
```
- **Execution**: Non-interactive, 0 prompts.
- **Exit Code**: `0`
- **Output**:
  - `0 errors`
  - Exit code 0 achieved.

### Command 2: Frontend TypeScript Type-Check
```bash
npm.cmd run type-check --workspace=apps/web
```
- **Execution**: `tsc --noEmit`
- **Exit Code**: `0`
- **Output**: Clean compilation with 0 type errors.

### Command 3: Frontend Production Build
```bash
npm.cmd run build --workspace=apps/web
```
- **Execution**: `next build` (Next.js 15.5.29)
- **Exit Code**: `0`
- **Output**:
  - `Compiled successfully in 19.3s`
  - `Linting and checking validity of types ... Passed`
  - `Generating static pages (75/75) ... 100% complete`
  - `Finalizing page optimization ... Done`
  - All 75 static/prerendered routes compiled with 0 errors.

### Command 4: Backend Integration Test Suite
```bash
npm.cmd run test:api
```
- **Exit Code**: `0`
- **Output**: `tests: 283 passed, suites: 53 passed, fail: 0` (duration: 17.8s).

---

## 5. Files Changed Summary

1. **`apps/web/.eslintrc.json`** *(New file)*:
   - Configured `"extends": "next/core-web-vitals"`.
2. **`apps/web/package.json`** *(Modified)*:
   - Added `eslint` (`^9.0.0`) and `eslint-config-next` (`^15.1.7`) to `devDependencies`.
3. **`apps/web/src/app/academics/exams/page.tsx`** *(Modified)*:
   - Replaced validation alert with inline `formError` banner.
   - Replaced sitting plan download alert with floating `toast` notification.
   - Added `useEffect` auto-dismiss handler and dismiss controls.
4. **`apps/web/src/app/academics/materials/page.tsx`** *(Modified)*:
   - Replaced upload validation alert with inline modal error banner.
   - Replaced download alert with non-blocking toast notification.
   - Added missing `Info` icon import from `lucide-react`.
5. **`apps/web/src/app/student/materials/page.tsx`** *(Modified)*:
   - Replaced download alert with non-blocking download confirmation toast.
   - Imported `CheckCircle2` and `X` from `lucide-react`.
6. **`apps/web/src/app/notifications/page.tsx`** *(Modified)*:
   - Replaced unescaped apostrophe `You're` with `You&apos;re`.
7. **`apps/web/src/app/tasks/page.tsx`** *(Modified)*:
   - Replaced unescaped quote literals with `&ldquo;` and `&rdquo;`.
8. **`apps/web/src/app/tasks/[id]/page.tsx`** *(Modified)*:
   - Replaced unescaped quote literals with `&ldquo;` and `&rdquo;`.

---

## 6. Remaining Warnings or Issues

- **ESLint React Hooks Exhaustive-Deps Warnings**: There are informational warnings across legacy routes (e.g. `students/page.tsx`, `teams/page.tsx`, `departments/page.tsx`) regarding `useEffect` dependencies that use local fetch functions without `useCallback`. These are non-blocking warnings (exit code 0) that can be refactored during individual route maintenance.
- **Deprecated `next lint` Notice**: Next.js 15 emits an informational notice that `next lint` is deprecated in favor of direct `eslint` CLI in Next.js 16. The current setup works reliably and satisfies Next 15 requirements.
- **Zero Production Build Blockers**: Production build passes with 0 errors across all routes.
