# OC-FE-MASTER-013 & OC-MASTER-014 · Admin Portal, Authoritative Permissions & Feature Availability

- **Frontend branch**: `feature/oc-fe-master-013-admin-portal` (PR [#10](https://github.com/LoaiSaberC4r/OurChapter-Frontend/pull/10), branched from `main` at `0057fb3`)
- **Backend counterpart**: `OurChapter` PR [#15](https://github.com/LoaiSaberC4r/OurChapter/pull/15) (`feature/oc-master-014-permissions-feature-availability`, commit `c67a76f50811c0ed310f5b64cf2396becaa1a8cd`, built on merged PR #14 / `7e8380cd97fb1688eb56a3a29040b5f6033af481`).
- **OpenAPI contract synchronization**: Synchronized via `npm run contracts:generate` and verified via `npm run contracts:check` and `node scripts/contracts.mjs --compare E:\OurChapter\docs\api\openapi-v1.json` (**224** reviewed REST operations, **143** schemas, zero drift). No manual edits were made to `src/app/generated/*`.

## Implemented scope

1. **Authoritative current-user permission discovery & navigation (`OC-MASTER-014`)**:
   - Refactored [`AdminPermissionsService`](../../src/app/core/auth/permissions.ts) to consume `GET /api/v1/me/permissions` (`CurrentUserPermissions`: `{ isAdmin, permissions }`) with `HANDLE_DENIAL + NO_RETRY`, explicit states (`unknown`, `loading`, `ready`, `denied`, `error`), request deduplication across concurrent guards/resolvers/layouts, epoch/account staleness protection, `refresh()`/`invalidate()`/`clear()`, and automatic `Lifecycle` teardown on logout/account switch.
   - Removed all administrative permission probing (`ADMIN_READ_PROBES`, read-probe fan-out, and self-discovery via `GET /api/v1/admin/accounts/{id}/permissions`). Ordinary authenticated users make zero `/api/v1/admin/*` requests during login or navigation.
   - [`NavigationResolver`](../../src/app/core/auth/navigation-resolver.ts), [`guards.ts`](../../src/app/core/auth/guards.ts), [`admin-entry.page.ts`](../../src/app/features/admin/admin-entry.page.ts), [`access-denied.page.ts`](../../src/app/features/admin/access-denied.page.ts), and [`admin-layout.ts`](../../src/app/layouts/admin-shell/admin-layout.ts) automatically recognize dedicated SuperAdmins, partial administrators, and write-only administrators (`search.manage`, `jobs.retry`) on ordinary login, 2FA, deep-link return URLs, and supported session restoration without requiring Couple Space membership or an explicit portal toggle.
   - Administrators holding only action-level permissions with no standalone module route (`jobs.retry` only) land on an authorized administrative landing state at `/admin` explaining their grants without granting extra access or redirecting to onboarding.
   - Temporary permission discovery errors stay in a recoverable unavailable state with Retry instead of misrouting unpaired administrators to `/onboarding`. Local `403` denials on `/admin/*` invalidate stale permissions via [`interceptor.ts`](../../src/app/core/auth/interceptor.ts) without terminating valid sessions.
2. **Permission editor race-condition safeguards (`OC-MASTER-014`)**:
   - Hardened [`AdminPermissionsPage`](../../src/app/features/admin/permissions/admin-permissions.page.ts) to cancel superseded account-permission fetches, track monotonic load sequences and target owner IDs, clear stale permissions/versions/messages immediately when switching accounts, disable switching while saving, block mismatched manual UUID saves, freeze target/payload/version inside the confirmation dialog snapshot, preserve immutable `permissions.manage` and caller-unheld grants, and reload authoritative state on HTTP 409 conflict.
3. **Effective platform feature availability & Platform Settings (`OC-MASTER-014`)**:
   - Added [`FeatureAvailabilityService`](../../src/app/core/features/feature-availability.ts) consuming `GET /api/v1/me/features` (`CurrentUserFeatures`: `{ generation, import, bulk }`) with Angular Signals, shared in-flight requests, bounded 60 s refresh TTL, cross-account staleness protection, `Lifecycle` teardown, and recoverable error states that disable affected mutations without assuming enabled or forcing logout.
   - Integrated `generation` availability in Books Library (`library.ts`), Book Wizard (`wizard.ts`/`wizard.html`), and Book Studio regeneration (`studio.ts`/`studio.html`) while keeping existing books, manual Studio editing, Copy a book, and exports available.
   - Integrated `bulk` availability in [`BulkPanel`](../../src/app/features/memories/bulk.ts) (used by Memories and Recently Deleted recovery) while keeping browsing, individual item actions, selection clearing, and job status/history available.
   - Extended [`Commands`](../../src/app/core/operations/commands.ts) and [`api-error.ts`](../../src/app/core/http/api-error.ts) to map HTTP `409 feature.disabled` separately from concurrency `conflict`, block confirmed-disabled `generation`/`import`/`bulk` commands locally, and trigger `FeatureAvailabilityService.refresh()` whenever the backend rejects a mutation with `feature.disabled`.
   - Updated [`AdminSettingsPage`](../../src/app/features/admin/settings/admin-settings.page.ts) to display configured `enabled` state, `published` state, and authoritative runtime effective availability from `GET /api/v1/me/features`, warn administrators before unpublishing a disabled setting (EN & AR), flag duplicate setting records per key, and refresh both admin settings and effective feature availability after mutations.
4. **Dedicated Admin Shell, 23 lazy-loaded administrative routes & Seeded Catalog compatibility (`OC-FE-MASTER-013`)**:
   - Retained `AdminLayout` with 5 permission-filtered sidebar groups, all 23 lazy-loaded `/admin/*` modules, all 20 seeded category icon mappings with inline PNG artwork rendering, strict `space-theme` vs book `theme` separation, dynamic Studio generic fonts, and complete EN (LTR) / AR (RTL) localization.

## Executed verification results (Node `24.24.0`, npm `11.21.3`)

| Check / Suite | Command | Outcome |
|---|---|---|
| Clean install | `npm ci` | Passed |
| Toolchain pin | `npm run check:toolchain` | Passed (Node `24.24.0`, npm `11.21.3`) |
| OpenAPI contract snapshot | `npm run contracts:check` | Passed (`224` ops, `143` schemas, 0 drift vs `OurChapter` PR #15) |
| Formatting | `npm run format:check` | Passed |
| Lint | `npm run lint` (`--max-warnings 0`) | Passed (0 errors, 0 warnings) |
| Architecture boundaries | `npm run check:architecture` | Passed |
| Localization & template hygiene | `npm run check:i18n` | Passed (EN/AR parity, 0 hardcoded template text) |
| Script self-tests | `npm run test:checks` | Passed (`14/14`) |
| Unit tests (Vitest) | `npm run test:unit` | Passed (`26/26` files, `141/141` tests — includes `permissions.spec.ts`, `session.spec.ts`, `feature-availability.spec.ts`, `admin-permissions.page.spec.ts`, `bulk.spec.ts`, `admin-models.spec.ts`) |
| Production build & bundle budget | `npm run build:prod` | Passed (`356.28 kB` initial raw / `95.64 kB` est. transfer, `109,297 B` gzip; well below 750 kB warning / 1 MB error budgets; 0 warnings) |
| Production bundle smoke | `npm run test:production` | Passed (`/admin`, `/admin/dashboard`, `/admin/catalog/categories`, `/admin/accounts`, `/admin/settings` -> `/auth/login`; `/admin/nonexistent` -> `/unavailable`; 0 unexpected requests) |
| Full E2E & accessibility (`ET-01`..`ET-08` + full regression) | `npm run test:e2e` | Passed (`61/61`: `55` Chromium including `7/7` `admin.spec.ts` & `13/13` `@axe` WCAG 2.2 AA checks + `3` Firefox `@smoke` + `3` WebKit `@smoke`) |
| Isolated live backend + frontend integration | Published `OurChapter.Api.dll` + disposable SQL Express DB + production bundle (`12` scenarios) | Passed (`12/12`: SuperAdmin login/permissions/dashboard, automatic partial-admin login with zero probes, ordinary unpaired -> `/onboarding`, ordinary member -> `/app/home`, SuperAdmin disable `generation` -> `/api/v1/me/features` `generation=false` -> ordinary user Book Wizard disables Quick Book while keeping manual Studio, restore setting -> normal Quick Book restored; disposable DB dropped cleanly) |
| Generator dependency audit | `npm audit --prefix scripts/generator` | Passed (`0` vulnerabilities) |
| Root dependency audit | `npm audit` | `1` pre-existing moderate advisory in transitive dev dependency `minimatch` (`11.0.0–11.0.24`, GHSA-p9q2-3w37-w9wr); untouched because `package.json` / `package-lock.json` were not modified and dependency upgrades are out of scope |

## Synthetic screenshots verified

All screenshots use synthetic data only (no real credentials or private media) and were visually inspected:

- [`01-admin-dashboard-en.png`](../ui-ux/screenshots/admin/01-admin-dashboard-en.png) — Admin Dashboard (EN LTR, 1440×900)
- [`02-default-categories-en.png`](../ui-ux/screenshots/admin/02-default-categories-en.png) — Default Categories (EN LTR, 1440×900)
- [`03-catalog-editor-en.png`](../ui-ux/screenshots/admin/03-catalog-editor-en.png) — Catalog Category Editor modal (EN LTR, 1440×900)
- [`04-admin-permissions-en.png`](../ui-ux/screenshots/admin/04-admin-permissions-en.png) — Administrative Permissions editor (EN LTR, 1440×900)
- [`05-arabic-rtl-dashboard.png`](../ui-ux/screenshots/admin/05-arabic-rtl-dashboard.png) — Arabic RTL Admin Dashboard (AR RTL, 1440×900)
- [`06-mobile-navigation.png`](../ui-ux/screenshots/admin/06-mobile-navigation.png) — Responsive mobile navigation drawer (390×844)

## Remaining limitations & deployment order

1. **User-facing Import UI (`/app/imports`)**: No dedicated user-facing archive-import screen exists in the frontend workspace yet (new business modules are out of scope for `OC-MASTER-014`). `FeatureAvailabilityService` reads the effective `import` flag from `GET /api/v1/me/features` and `Commands` blocks confirmed-disabled `POST /api/v1/imports/{id}/confirm` while keeping ordinary media uploads (`POST /api/v1/media/uploads`) unaffected.
2. **Backend administrative list read boundaries (unchanged)**: `GET /api/v1/admin/catalog` returns up to 500 entries without server-side pagination, and `GET /api/v1/admin/accounts` uses offset pagination without server-side search parameters. Admin UI filters explicitly state they operate on loaded rows only.
3. **IIS deployment & production runtime**: Production IIS deployment and `C:\Sites\OurChapter\Publish` were explicitly excluded from this task. After reviewing and merging both PRs, deploy **Backend PR #15 first** and **Frontend PR #10 second** because the updated frontend consumes `GET /api/v1/me/permissions` and `GET /api/v1/me/features`.
