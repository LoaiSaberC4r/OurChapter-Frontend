# OC-FE-MASTER-002 · Frontend Integration Phase 01 Execution Report

**Branch:** `codex/oc-fe-master-002`
**Baseline frontend commit:** `968ac33f190dec4ec0415b8aeb4c52d5c2b559ed` (`main`)
**Read-only backend reference:** `17991c3192276b26a006a90cf02048cd43e83631` (`master`, verified clean before and after)
**Verification record:** [docs/verification/OC-FE-MASTER-002.md](../verification/OC-FE-MASTER-002.md)
**API integration matrix:** [docs/api/phase-01-integration-matrix.md](../api/phase-01-integration-matrix.md)
**Backend integration issues:** [docs/api/backend-integration-issues.md](../api/backend-integration-issues.md)

---

## 1. Scope

Phase 01 delivers the first production-oriented business slice of the OurChapter frontend (**Identity, Couple Space, Personalization & Workspace**):

- **FE-001** Registration (`/auth/register`)
- **FE-002** Email Verification (`/auth/verify`)
- **FE-003** Login & Session Lifecycle (`/auth/login`)
- **FE-004** Two-Factor Authentication (`/auth/2fa`)
- **FE-005** Password Recovery (`/auth/reset`)
- **FE-006** Couple Space Onboarding (`/onboarding`)
- **FE-007** Partner Invitation Management (Workspace Dashboard, Couple Space Settings & Post-Onboarding)
- **FE-008** Invitation Acceptance & Rejection (`/invite/:token`)
- **FE-009** Workspace Dashboard (`/app/home`)
- **FE-010** Profile Settings (`/app/settings/profile`)
- **FE-011** Security Settings (`/app/settings/security`)
- **FE-012** Couple Space Settings (`/app/settings/space`)

Supporting production Public, Auth, Workspace, and Settings layouts, complete English and Arabic localization with RTL/LTR mirroring, WCAG 2.2 AA accessibility hardening, unit/integration/real-backend E2E verification, and representative visual evidence are included. Backend repositories remain strictly read-only.

## 2. Repository Baselines

| Repository | Branch | Baseline Commit SHA | Integrity Check |
|---|---|---|---|
| Frontend (`OurChapter-Frontend`) | `codex/oc-fe-master-002` (branched from `main`) | `968ac33f190dec4ec0415b8aeb4c52d5c2b559ed` | Authorized read/write |
| Backend (`OurChapter`) | `master` | `17991c3192276b26a006a90cf02048cd43e83631` | Strictly read-only; verified clean before & after |

### Sources of Truth & Unavailable Originals

- Inspected backend `docs/api/Frontend-Integration.md`, `docs/api/Operations.md`, `docs/api/openapi-v1.json`, `docs/api/README.md`, `docs/business/Decisions.md`, `docs/development/Implementation-Progress.md`, `docs/development/Requirement-Traceability.md`, `docs/development/OC-MASTER-004.md`, plus actual C# implementation and integration tests (`AccountFlow.cs`, `MembershipFlow.cs`, `MembershipRaces.cs`, `ExplorerFlow.cs`).
- Contract comparison (`node scripts/contracts.mjs --compare ../OurChapter/docs/api/openapi-v1.json`) confirmed **zero semantic drift**: 203 REST operations across 178 paths and 115 schemas match the committed frontend snapshot identically, so no generated file regeneration was required.
- External planning files `00-Project-Index.md` through `10-Project-Glossary.md` were absent from local paths; verified backend decisions, traceability matrix, OpenAPI definitions, and C# source governed all supported behavior without inventing unsupported requirements.

## 3. Architectural Changes & Implementation Decisions

The existing strict standalone Angular architecture (`core`, `domains`, `shared`, `layouts`, `features`, `generated`) was preserved and extended without introducing any new state-management library or runtime npm dependencies:

1. **Core HTTP & Session Hardening (`src/app/core/`)**:
   - Added explicit opt-in `HANDLE_DENIAL` `HttpContextToken` in `core/http/api-context.ts` and `authInterceptor` (`core/auth/interceptor.ts`). All default resource reads/writes remain strictly fail-closed (403/404 and expired 401 revoke/clear private state immediately), while opt-in domain credential/invitation forms can handle `401` (`code === 'auth.denied'`) and domain `403`/`404` inline without tearing down the active session (JWT expiry `http.401` still calls `session.expire()` unconditionally).
   - Extended `SessionCoordinator` (`core/auth/session.ts`) to store authoritative validated snapshots (`account`, `security`, `space`, `localeInfo`, `sessionId`), expose an explicit 9-state `bootstrapState` signal (`initializing`, `anonymous`, `membership-unresolved`, `unpaired`, `pending-founder`, `active-member`, `access-unavailable`, `session-expired`, `recoverable-failure`), and manage strictly ephemeral in-memory handoff state (`banner`, `loginHandoff`, `pendingInvite`, `pendingEmail`, `clearForReauth`). All snapshots and ephemeral credentials are cleared atomically on logout, expiry, denial, or error.
   - Extended route guards (`core/auth/guards.ts`) with `'guest' | 'auth' | 'unpaired' | 'member'` modes, safe `returnUrl` preservation (rejecting open redirects and auth/invite/dev paths), anti-duplicate-onboarding cross-redirects (`/onboarding` <-> `/app/home`), and `unsavedChangesGuard` (`HasUnsavedChanges`).
   - Added `fallbackErrorKey()` in `core/http/api-error.ts` and registered production i18n namespaces (`auth`, `onboarding`, `workspace`, `settings`) in `core/i18n/i18n.ts` and `scripts/i18n.mjs`.
2. **Domain Facades (`src/app/domains/`)**:
   - `domains/account`: `AccountDomain` wrapping registration, verification, reset, profile, preferences (`mergePreferences` preserving `muted` channels), email change, password change, TOTP enrollment/enable/disable/codes/recover-factor, sessions, and security history.
   - `domains/couple`: `CoupleDomain` wrapping `GET /catalog`, `GET/POST/PUT /space`, `POST/DELETE /invitations`, `accept`, `reject`, plus pure helpers (`diffSpaceChanges`, `publishedSpaceThemes`, `hasPublishedDefaultCategories`, `catalogLabel`).
   - `domains/workspace`: `WorkspaceDomain` wrapping bounded dashboard reads (`GET /journey`, `GET /journey/{mode}`, `GET /memories`, `GET /books`).
   - `domains/media`: `MediaDomain` and reusable `PhotoUploadController` wrapping `Uploads` (`staged` for onboarding, `shared` for couple settings) and `ProtectedMedia` with automatic blob URL cleanup.
3. **Zero-Dependency Shared Utilities & Design System Extensions (`src/app/shared/`, `src/app/layouts/`)**:
   - `shared/utils/validators.ts`: strict email (`<=256`, rejects control chars before trim), password (`12–128`), confirmation match, trimmed text, hex color `#RRGGBB`, leap-day-safe civil date `YYYY-MM-DD`, code normalization, and default device label.
   - `shared/utils/timezones.ts`: `Intl.supportedValuesOf('timeZone')` with curated fallback.
   - `shared/utils/totp-qr.ts`: offline ISO/IEC 18004 QR Code SVG encoder (Byte mode, ECC Level M, Versions 1–10) + `otpauth://` URI builder so TOTP enrollment keys never leave the user's device.
   - `shared/ui/stepper.ts` & `shared/ui/photo-uploader.ts`: reusable editorial wizard stepper and photo upload widget.
   - `layouts/`: extended `NavigationFrame` with couple photo avatar, active/pending status badge, account menu, sign-out controls, and `accountProjection` for unpaired users visiting Profile/Security settings; added routed `AuthLayout` and `WorkspaceLayout`.
   - **Live E2E lifecycle fix (`WorkspaceLayout`)**: Real-backend E2E caught that `WorkspaceLayout.access()` temporarily flipped to `hidden` during in-place `session.revalidate()` (e.g., after saving profile/space), unmounting `<router-outlet />` and clearing confirmation notices. `WorkspaceLayout` now retains the validated shell projection solely while `membership.kind === 'unknown'` with an active token and valid snapshots, while still tearing down immediately on denial, logout, expiry, or error.
4. **Dependencies**:
   - **Zero** new runtime or dev dependencies added (`package.json` and both lockfiles unchanged).

## 4. Completed Functionality

| ID | Screen | Route | Primary Files | Status |
|---|---|---|---|---|
| FE-001 | Registration | `/auth/register` | `src/app/features/auth/register.page.ts` | Complete |
| FE-002 | Email Verification | `/auth/verify` | `src/app/features/auth/verify.page.ts` | Complete |
| FE-003 | Login | `/auth/login` | `src/app/features/auth/login.page.ts` | Complete |
| FE-004 | Two-Factor Authentication | `/auth/2fa` | `src/app/features/auth/two-factor.page.ts` | Complete |
| FE-005 | Password Recovery | `/auth/reset` | `src/app/features/auth/reset.page.ts` | Complete |
| FE-006 | Couple Space Onboarding | `/onboarding` | `src/app/features/onboarding/onboarding.page.ts` | Complete |
| FE-007 | Partner Invitation Management | Workspace & Space Settings | `src/app/features/invitations/partner-invitation-panel.ts` | Complete with documented backend limitation (`BII-001` / `UX-G01`) |
| FE-008 | Invitation Landing | `/invite/:token` | `src/app/features/invitations/invite-landing.page.ts` | Complete |
| FE-009 | Workspace Dashboard | `/app/home` | `src/app/features/workspace/dashboard.page.ts` | Complete with documented backend limitation (`BII-003`) |
| FE-010 | Profile Settings | `/app/settings/profile` | `src/app/features/settings/profile-settings.page.ts` | Complete |
| FE-011 | Security Settings | `/app/settings/security` | `src/app/features/settings/security-settings.page.ts` | Complete |
| FE-012 | Couple Space Settings | `/app/settings/space` | `src/app/features/settings/space-settings.page.ts` | Complete |

## 5. Security Decisions & Verification

- Preserved the ADR 003 memory-only token lifecycle: zero credentials, tokens, recovery codes, or invitation proofs are stored in `localStorage`, `sessionStorage`, cookies, query strings, logs, or screenshots (only `oc.locale` is stored in `localStorage`).
- Neutral 401 login denial messaging avoids enumerating bad passwords, unverified accounts, locked/suspended states, or 2FA status (`BII-002`).
- Ephemeral `/auth/login` -> `/auth/2fa` credential handoff and `/invite/:token` auth-return handoff are memory-only and cleared on completion, cancel, navigation, or teardown.
- TOTP QR codes render completely offline via pure-TS SVG path generation (verified 0 external network requests in E2E).
- One-time recovery codes from `enable`/`codes` are displayed once with Copy/Download actions before calling `session.clearForReauth(...)` and redirecting to `/auth/login` (`BII-005`).
- Couple Space Settings uses optimistic `version` concurrency; on `409`, unsaved edits are preserved in memory, the latest server state is fetched, a field-by-field diff is rendered, and the user explicitly chooses to retry or discard.

## 6. Bundle Impact vs Phase 0 Baseline

| Metric | Phase 0 Baseline (`OC-FE-MASTER-001`) | Phase 01 (`OC-FE-MASTER-002`) | Delta | Notes |
|---|---:|---:|---:|---|
| Initial raw bytes (JS + CSS) | 278,198 B | 316,814 B | +38,616 B | Shared core guards, session snapshots, and auth/workspace shell wiring |
| Initial gzip bytes | 87,154 B | 98,162 B | +11,008 B | Well inside production budget; all 12 screens lazy-loaded |
| Total browser output | 686,312 B (32 files) | 1,236,987 B (71 files) | +550,675 B | 12 lazy feature bundles + 8 EN/AR i18n JSON dictionaries |

## 7. Test Results Summary

Full command ledger and evidence are in [docs/verification/OC-FE-MASTER-002.md](../verification/OC-FE-MASTER-002.md):

- `npm run verify`: **PASS** (`check:toolchain`, `contracts:check`, `format:check`, `lint`, `check:architecture`, `check:i18n`, `14/14` check tests, `76/76` unit tests across 15 files, `build:prod` + budget, `test:production` smoke, `33/33` deterministic Playwright E2E across Chromium/Firefox/WebKit).
- `npm run test:accessibility`: **PASS** (`7/7` `@axe` WCAG 2.2 AA suites across EN and AR, 0 violations).
- `npm run screenshots:zoom`: **PASS** (`18/18` native 200% zoom reflow checks, 0px overflow).
- `node scripts/screenshots-phase01.mjs`: **PASS** (`40/40` Phase 01 EN/AR desktop/mobile visual captures, 0px overflow).
- `npm audit` & `npm audit --prefix scripts/generator`: **PASS** (`0` vulnerabilities in both).
- `./scripts/live.ps1` (real backend + SQL Express + ClamAV 1.5.5 + FFmpeg + offline outbox): **PASS** (`9/9` live E2E suites covering `E2E-01`..`E2E-15` plus baseline `auth`, `studio.live`, and `transport`).

## 8. Known Limitations & Remaining Out-of-Scope Work

- Confirmed backend boundaries documented in [docs/api/backend-integration-issues.md](../api/backend-integration-issues.md): `BII-001` (no `GET /invitations` read endpoint), `BII-002` (generic 401 login denial without pre-auth 2FA challenge), `BII-003` (`GET /books` omits cover asset ID), `BII-004` (`PUT /account` requires full `Preferences` payload with non-blank `displayName`), `BII-005` (server revokes active sessions on security changes).
- Out-of-scope modules (Memories CRUD, Categories, Media Library, Explorer/Search, Comments/Reactions/Favorites, Books CRUD/Quick Book/Studio/Reader/PDF/QR, Time Capsules, Notifications Center, Account Deletion, Recently Deleted, Export/Import, Admin Portal, Deployment) remain intentionally deferred to subsequent phases.
