# OC-FE-MASTER-013 · Admin Portal, Permission-Based Navigation & Seeded Catalog Integration

- **Frontend branch**: `feature/oc-fe-master-013-admin-portal` (branched from `main` at `0057fb3`)
- **Backend reference (read-only)**: `OurChapter` PR #14 (`OC-MASTER-012`, merged `7e8380cd97fb1688eb56a3a29040b5f6033af481` / head `74305fc67e0e8dcea239ce9fa0d4e002f2532383`). Zero modifications were made to the backend repository.
- **OpenAPI contract comparison**: `node scripts/contracts.mjs --compare e:\OurChapter\docs\api\openapi-v1.json` confirmed **zero semantic changes** (`222` reviewed REST operations, `141` schemas). No manual edits were made to `src/app/generated/*`.

## Implemented scope

1. **Permission architecture & navigation resolution**:
   - Added [`AdminPermissionsService`](../../src/app/core/auth/permissions.ts) supporting all 14 backend grants (`accounts.manage`, `couples.read`, `platform.read`, `settings.manage`, `audit.read`, `support.manage`, `catalog.manage`, `jobs.retry`, `jobs.manage`, `storage.manage`, `backup.manage`, `permissions.manage`, `security.read`, `search.manage`), Signals (`state`, `permissions`, `isAdmin`, `access`, `discoverySource`), request deduplication, epoch/user staleness checks, automatic re-bound `Lifecycle` cleanup on logout/account switch, `HANDLE_DENIAL + NO_RETRY`, and zero write-only probing.
   - Added [`NavigationResolver`](../../src/app/core/auth/navigation-resolver.ts) used consistently across `/auth/login`, `/auth/2fa`, guest-route redirects, and return URL validation, plus `adminRouteCanMatch` in [`guards.ts`](../../src/app/core/auth/guards.ts) to prevent loading admin lazy chunks for unauthenticated/invalid paths while handling 403 denials locally at `/admin/access-denied` without logging out ordinary sessions.
   - Added dual-context workspace switchers in [`AdminLayout`](../../src/app/layouts/admin-shell/admin-layout.ts) and [`WorkspaceLayout`](../../src/app/layouts/workspace-shell/workspace-layout.ts) without loading administrative data on normal workspace startup.
2. **Dedicated Admin Shell & 23 lazy-loaded administrative routes** (`/admin/*`):
   - `AdminLayout` with 5 permission-filtered sidebar groups (hiding empty groups), collapsible desktop sidebar, responsive mobile drawer, breadcrumbs, bilingual switcher, account menu, and sign-out.
   - Modules: Dashboard, System Health, Accounts, Administrative Permissions (preserving immutable `permissions.manage` & server `version` with 409 reload), Couple Spaces (metadata-only), Global Catalog overview, Default Categories (static PNG validator mirroring `CatalogArtwork.cs`, artwork preservation, explicit `rightsConfirmed`, 409 reload, last-published warning), Book Templates (structured editor blocking private refs), Book Themes, Space Themes, Fonts (`sans-serif`/`serif`/`monospace`), Studio Assets (`frame`/`sticker`/`decoration`/`background`), Platform Settings (`generation`/`import`/`bulk` via `/api/v1/admin/settings`), Background Jobs (separate `jobs.manage` and `jobs.retry`), Storage, Backups, Security, Support Tickets, Audit Logs (read-only), Search Maintenance (`search.manage`), and local Access Denied.
3. **Existing Couple Workspace & Seeded Catalog compatibility**:
   - Mapped all 20 seeded category icons in [`category-icon.component.ts`](../../src/app/features/categories/category-icon.component.ts) and [`categories-models.ts`](../../src/app/domains/categories/categories-models.ts) while preserving unfamiliar backend icon identifiers during edits.
   - Verified inline seeded PNG artwork rendering across user Categories, Memory Composer, and Memory List filters.
   - Separated `space-theme` from book `theme` in [`couple-api.ts`](../../src/app/domains/couple/couple-api.ts) (`publishedSpaceThemes`), updated Book Wizard (`wizard.ts`) swatch fallback (`accent ?? text`) and strict `theme`/`template` filtering, and wired Book Studio (`studio.ts`) dynamic published fonts (`sans-serif`/`serif`/`monospace`).
4. **Complete EN (LTR) & AR (RTL) localization**:
   - Added `public/i18n/{en,ar}/admin.json`, `admin-catalog.json`, `admin-operations.json` and updated `auth.json`, `categories.json`, and `workspace.json`.

## Executed verification results (Node `24.24.0`, npm `11.21.3`)

| Check / Suite | Command | Outcome |
|---|---|---|
| Toolchain pin | `npm run check:toolchain` | Passed (Node `24.24.0`, npm `11.21.3`) |
| OpenAPI contract snapshot | `npm run contracts:check` | Passed (`222` ops, `141` schemas) |
| Formatting | `npm run format:check` | Passed |
| Lint | `npm run lint` (`--max-warnings 0`) | Passed (0 errors, 0 warnings) |
| Architecture boundaries | `npm run check:architecture` | Passed |
| Localization & template hygiene | `npm run check:i18n` | Passed (EN/AR parity, 0 hardcoded template text) |
| Script self-tests | `npm run test:checks` | Passed (`14/14`) |
| Unit tests (Vitest) | `npm run test:unit` | Passed (`24/24` files, `130/130` tests — includes `permissions.spec.ts`, `admin-models.spec.ts`, updated `session.spec.ts`, `couple-api.spec.ts`, `categories-api.spec.ts`) |
| Production build & bundle budget | `npm run build:prod` | Passed (`358.45 kB` initial raw / `96.11 kB` est. transfer, `109,698 B` gzip; well below 750 kB warning / 1 MB error budgets; 0 warnings) |
| Production bundle smoke | `npm run test:production` | Passed (`/admin`, `/admin/dashboard`, `/admin/catalog/categories`, `/admin/accounts`, `/admin/settings` redirect cleanly to `/auth/login`; `/admin/nonexistent` recovers neutrally to `/unavailable`; 0 unexpected requests) |
| E2E & accessibility (`ET-01`..`ET-07` + full regression) | `npm run test:e2e` | Passed (`60/60`: `54` Chromium including `6/6` `admin.spec.ts` & `13/13` `@axe` WCAG 2.2 AA checks + `3` Firefox `@smoke` + `3` WebKit `@smoke`) |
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

## Unverified / remaining backend & environment boundaries

1. **Live backend integration (`npm run test:live`)**: Not executed against a live SQL Express / IIS backend instance in this frontend-only task. All contract assertions were verified deterministically against the reviewed PR #14 OpenAPI snapshot and backend source (`OurChapter` PR #14), and live SuperAdmin seed login, real database catalog mutations, and live IIS SPA refresh remain to be verified in the integrated staging environment.
2. **Backend dependency — `GET /api/v1/me/permissions`** (impacts **AC-05** for partial administrators): Not present in PR #14. Automatic post-login routing works for the bootstrap SuperAdmin and any admin holding `permissions.manage` via `GET /api/v1/admin/accounts/{profileId}/permissions`. Partial administrators without `permissions.manage` must use the explicit "Open Admin Portal after sign-in" option or navigate directly to `/admin/*`, and write-only grants (`jobs.retry`, `search.manage`) cannot be discovered for partial admins lacking `permissions.manage` because write endpoints are never probed.
3. **Public feature-visibility contract**: Ordinary user sessions never call `/api/v1/admin/settings` and handle backend feature-disabled responses gracefully; proactive hiding of disabled features before submission would require a future public capability endpoint.
