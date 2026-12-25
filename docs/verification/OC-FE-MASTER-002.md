# OC-FE-MASTER-002 · Verification Report

**Branch:** `codex/oc-fe-master-002`
**Frontend baseline:** `968ac33f190dec4ec0415b8aeb4c52d5c2b559ed`
**Read-only backend reference:** `17991c3192276b26a006a90cf02048cd43e83631` (verified clean before and after execution)
**Date:** 2026-12-25
**Verdict:** `COMPLETE WITH DOCUMENTED BACKEND LIMITATIONS`

---

## 1. Automated Verification Matrix

All Node/npm commands executed using the pinned local toolchain (`Node 24.24.0`, `npm 11.21.3`) on Windows x64.

| Command / Gate | Exit | Actual Result & Counts |
|---|---:|---|
| `npm run check:toolchain` | 0 | Verified Node `24.24.0` and npm `11.21.3` match both lockfiles. |
| `npm run contracts:check` | 0 | `203` reviewed REST operations, `115` schemas verified against snapshot. |
| `node scripts/contracts.mjs --compare ../OurChapter/docs/api/openapi-v1.json` | 0 | Zero semantic drift against read-only backend OpenAPI specification. |
| `npm run format:check` | 0 | Prettier clean across all tracked files. |
| `npm run lint` | 0 | ESLint (`src`, `tests`, `--max-warnings 0`): 0 errors, 0 warnings. |
| `npm run check:architecture` | 0 | All domain/core/shared/feature/layout/generated boundary rules passed. |
| `npm run check:i18n` | 0 | All EN and AR dictionaries (including 4 new Phase 01 namespaces + `navigation.json`), parameter parity, Arabic 6-branch plural parity, and zero literal template text verified. |
| `npm run test:checks` | 0 | **14 passed**, 0 failed, 0 skipped. |
| `npm run test:unit` | 0 | **76 passed** across **15 test files**, 0 failed, 0 skipped (up from 60/11 baseline; covers session coordinator & 9 bootstrap states, guards & safe return URLs, access projection, validators/TOTP QR, `mergePreferences`, `diffSpaceChanges`/catalog helpers, and `PhotoUploadController`). |
| `npm run build:prod` | 0 | Initial raw JS+CSS `316,814` B (`98,162` B gzip); non-code assets `445,208` B; total `1,236,987` B across `71` files; all 12 production screens lazy-loaded; budget gate passed. |
| `npm run build:preview` | 0 | Development preview compiled cleanly (`dist/preview`). |
| `npm run test:production` | 0 | Optimized production bundle verified on intercepted HTTPS origin: public entry, auth routes, and Arabic switch passed; `/dev/*` and `/admin/*` recovered neutrally; `/app/*` and `/onboarding` redirected to `/auth/login`; zero `ocProof`, zero unauthorized API calls, zero credential storage leaks. |
| `npm run test:e2e` | 0 | **33 passed**, 0 failed, 0 skipped (29 Chromium + 2 Firefox smoke + 2 WebKit smoke). Includes 6 new Phase 01 deterministic E2E suites covering `E2E-15`, `E2E-16`, `E2E-17`, 409 version conflict diff/retry, offline local TOTP QR + recovery codes, keyboard-only navigation, and `@axe` WCAG 2.2 AA scans across all 12 screens in EN & AR. |
| `npm run test:accessibility` | 0 | **7 passed**, 0 failed, 0 skipped. Zero WCAG 2.0/2.1/2.2 A/AA violations across public, catalog, shells, and all Phase 01 auth, onboarding, invite, workspace, and settings screens in both English and Arabic. |
| `npm run screenshots:zoom` | 0 | **18/18 passed** at 200% native browser zoom (`720` CSS px width, `0px` horizontal overflow across EN & AR). |
| `node scripts/screenshots-phase01.mjs` | 0 | **40/40 passed** (`0px` horizontal overflow across 10 representative screens × EN/AR × `1440×900` desktop & `390×844` mobile). Manifest at [phase01-manifest.csv](../ui-ux/screenshots/phase01-manifest.csv). |
| `npm audit` | 0 | `0` vulnerabilities. |
| `npm audit --prefix scripts/generator` | 0 | `0` vulnerabilities. |
| `./scripts/live.ps1 -BackendCheckout $disposable` (`OC_MEDIA_WORKER_READY=1`) | 0 | **9 passed**, 0 failed, 0 skipped in `2.1m` against real Kestrel API, disposable SQL Express database, `JobPump` worker, ClamAV `1.5.5` (`127.0.0.1:13311`), and FFmpeg/ffprobe. |

---

## 2. Real-Backend E2E Scenario Coverage (`E2E-01` through `E2E-17`)

| Scenario | Execution Mode | Test File & Verification Summary | Result |
|---|---|---|---|
| **E2E-01** Registration & Verification | Live Backend | `tests/live/phase01.live.spec.ts` — Registered 4 independent synthetic `@example.test` accounts via `/auth/register`, retrieved offline DataProtection-encrypted proofs from disposable outbox, confirmed via `/auth/verify`. | PASS |
| **E2E-02** Authentication & Lifecycle | Live Backend | `tests/live/auth.spec.ts` + `phase01.live.spec.ts` — UI sign-in, account/security/locale bootstrap, single-flight token refresh rotation, revalidation, and server + local logout. | PASS |
| **E2E-03** Couple Space Creation | Live Backend | `tests/live/phase01.live.spec.ts` — 4-step `/onboarding` with real PNG uploaded in `staged` scope, scanned by ClamAV `1.5.5` and derived by FFmpeg worker to `ready`, submitted `POST /space`, transitioned to `/app/home` (`Pending partner`), prevented duplicate onboarding. | PASS |
| **E2E-04** Partner Invitation | Live Backend | `tests/live/phase01.live.spec.ts` — Pending founder sent invitation, anonymous recipient opened `/invite/:token`, followed `/auth/login` handoff without token query leakage, returned to `/invite/:token`, accepted invitation. | PASS |
| **E2E-05** Shared Workspace | Live Backend | `tests/live/phase01.live.spec.ts` — Both independent accounts resolved to the same active couple space (`Active couple space`, equal edit permissions). | PASS |
| **E2E-06** Tenant Isolation | Live Backend | `tests/live/phase01.live.spec.ts` + `transport.spec.ts` — Unrelated third account denied accepting partner's invite token and received `403`/`404` when probing founder's memory/media endpoints. | PASS |
| **E2E-07** Invitation Lifecycle | Live Backend | `tests/live/phase01.live.spec.ts` — Exercised send -> cancel (token denied), send -> reject (token declined), send -> expire via disposable helper (expired token denied), resend (fresh token issued & accepted). | PASS |
| **E2E-08** Profile Settings | Live Backend | `tests/live/phase01.live.spec.ts` — Updated display name, IANA time zone (`Africa/Cairo`), and email notification preference via `PUT /account`; verified persisted state after navigation reload. | PASS |
| **E2E-09** Couple Settings | Live Backend | `tests/live/phase01.live.spec.ts` — Founder and partner both accessed `/app/settings/space`, saved edits, and observed partner updates on `/app/home`. | PASS |
| **E2E-10** Concurrent Updates | Live Backend + Deterministic | `tests/live/phase01.live.spec.ts` + `tests/e2e/phase01.spec.ts` — Concurrent edits from founder and partner triggered HTTP `409`, preserved partner draft in memory, displayed server vs draft field diff, and succeeded on explicit retry against latest version. | PASS |
| **E2E-11** Two-Factor Authentication | Live Backend + Deterministic | `tests/live/phase01.live.spec.ts` + `tests/e2e/phase01.spec.ts` — Started TOTP setup (`POST /account/setup`), rendered offline local SVG QR (0 external requests), enabled with computed TOTP (`POST /account/enable`), received 10 recovery codes, verified neutral denial without 2FA, signed in via `/auth/2fa` with TOTP and with single-use recovery code, disabled TOTP via `POST /account/recover-factor`. | PASS |
| **E2E-12** Session Management | Live Backend + Deterministic | `tests/live/phase01.live.spec.ts` + `tests/e2e/cooperation.spec.ts` — Listed active device sessions and security history, cooperated across two browser tabs, executed `POST /account/sessions/revoke-all`, verified immediate redirect to `/auth/login` and cross-tab `reauth-required` state. | PASS |
| **E2E-13** Password Recovery | Live Backend | `tests/live/phase01.live.spec.ts` — Requested reset via `/auth/reset`, retrieved offline outbox reset code, confirmed new password, signed in with recovered password, and exercised authenticated password change (`POST /account/password`). | PASS |
| **E2E-14** Dashboard | Live Backend | `tests/live/phase01.live.spec.ts` — Verified real empty memories/books states on a newly created space and real populated couple overview, memories, and books on the seeded fixture space. | PASS |
| **E2E-15** Localization | Live Backend + Deterministic | `tests/live/phase01.live.spec.ts` + `tests/e2e/phase01.spec.ts` — Verified English (`ltr`) and Arabic (`rtl`) switching live on workspace and across all 12 production screens with zero untranslated strings. | PASS |
| **E2E-16** Responsive & Accessibility | Deterministic (`@axe` + viewports + keyboard) | `tests/e2e/phase01.spec.ts` + `scripts/screenshots-phase01.mjs` + `scripts/zoom.mjs` — Verified `320px`, `375px`, `390px`, `768px`, `1024px`, `1440px`, 200% zoom, keyboard-only Tab/Enter navigation, and zero WCAG 2.2 AA axe violations. | PASS |
| **E2E-17** Failure Recovery | Deterministic Fault Injection | `tests/e2e/phase01.spec.ts` — Verified `400` field error mapping, `429` `Retry-After` display, neutral `401` denial, `403` immediate private view teardown, `503` partial dashboard section resilience, and aborted network failure handling. | PASS |

---

## 3. Defects Uncovered & Fixed During Verification

1. **WCAG 2.2 AA contrast on tinted status badges (`@axe`)**: Status badges on `/app/home`, security status pills on `/app/settings/security`, `.version-pill` on `/app/settings/space`, and `.phase-note` text originally placed `--muted`/`--warning`/`--success` on `--surface-alt` (`#f1ebe4`), dropping slightly below 4.5:1. Updated pills to bordered `--surface` (`#ffffff`) and `--text` (`#302923`) tokens; `@axe` now passes with 0 violations.
2. **429 `Retry-After` shadowed on auth forms**: `applyFieldErrors()` returned `[error.title]` (`"Too many requests"`), shadowing `authApiMessage()`'s formatted retry countdown. Fixed across all 5 auth pages so throttled errors always present the localized `Retry-After` guidance.
3. **`InviteLandingPage` param reuse across SPA navigations**: Reading `route.snapshot.paramMap` once failed to refresh the token when navigating directly between two `/invite/:token` URLs. Replaced with reactive `route.paramMap` subscription (`takeUntilDestroyed`).
4. **`WorkspaceLayout` unmount during in-place `session.revalidate()`**: Discovered during live backend `E2E-08` — calling `session.revalidate()` after profile/space saves transiently set `membership` to `unknown`, flipping `WorkspaceLayout.access()` to `hidden` and unmounting `<router-outlet />`. Updated `WorkspaceLayout.access()` to keep the validated shell mounted while `membership.kind === 'unknown'` with an active token and valid snapshots, while preserving immediate fail-closed teardown on denial, logout, expiry, or error.
5. **Local SQL Express `RESOURCE_SEMAPHORE` during concurrent ClamAV + book seeding**: Diagnosed via `sys.dm_exec_requests` on local 8 GB workstation when ClamAV (~980 MB RAM) ran alongside cached SQL Express plans; clearing SQL Express caches (`DBCC FREESYSTEMCACHE('ALL'); DBCC FREEPROCCACHE;`) resolved the local workstation memory-grant wait cleanly without modifying any backend code.
6. **Backend anonymous `/api/v1/auth` 30 req/min fixed-window rate limiter**: Verified live when back-to-back live tests exceeded 30 anonymous auth requests in 55 seconds (UI displayed the localized 429 rate-limit alert as designed). `tests/live/phase01.live.spec.ts` now respects the 60-second window boundary before Test 3.

---

## 4. Visual Evidence & Cleanup Verification

- **40 representative screenshots** saved under `docs/ui-ux/screenshots/phase01-*.png` and indexed in [docs/ui-ux/screenshots/phase01-manifest.csv](../ui-ux/screenshots/phase01-manifest.csv) covering Registration, Verification, Login, Invitation Landing, Onboarding, Pending Founder Invitation Management, Active Workspace Dashboard, Profile Settings, Security Settings, and Couple Space Settings in both `en` and `ar` at `1440×900` and `390×844` (`0px` overflow on all 40 captures).
- Visually inspected EN/AR desktop and mobile captures: confirmed warm editorial palette, crisp typography, clean RTL layout mirroring, high-contrast status indicators, and zero leaked credentials, recovery codes, or usable invitation tokens.
- **Post-run environment hygiene**:
  - Backend repository (`../OurChapter`): `git status --short --branch` clean at `17991c3192276b26a006a90cf02048cd43e83631` (zero tracked or untracked changes).
  - SQL Express: verified zero leftover `OC_Frontend_*` databases after harness teardown.
  - Background daemons (`clamd.exe`, preview server): stopped cleanly.
- **Unverified / explicitly deferred items**:
  - Real physical device / assistive screen-reader (NVDA/VoiceOver) manual audits and production IIS/TLS/CSP hosting verification remain release-readiness prerequisites outside this phase.
  - Operations verified via deterministic/unit tests rather than separate live backend runs (8 of 44 canonical operations): `POST /auth/verify/request`, `POST /account/email/request`, `POST /account/email/confirm`, `POST /media/uploads/{id}/retry`, `POST /account/disable`, `POST /account/codes`, `DELETE /account/sessions/{id}`, and `POST /account/sessions/revoke-others`.
