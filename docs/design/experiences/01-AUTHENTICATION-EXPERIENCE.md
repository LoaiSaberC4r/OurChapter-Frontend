# Authentication Experience Specification — The Opening Chapter (The Living Book)

- **Experience Name:** **The Opening Chapter**
- **Central Concept:** **The Living Book**
- **Screen Inventory IDs:** `S03` (`/auth/register`), `S04` (`/auth/verify`), `S05` (`/auth/login`, `/auth/2fa`), `S06` (`/auth/reset`)
- **Surface Tier:** `Tier 1 — Signature Emotional Surface`
- **Task ID:** `OC-DESIGN-002`
- **Execution Mode:** `Mode A — Major Experience Design`
- **Status:** `Approved & Implemented` *(visually approved by Product Owner on 2026-12-31; `DD-007`, `DD-009`, `DD-010`)*
- **Date:** `2026-12-31`

> *Global constitutional principles are defined in [01-DESIGN-MANIFESTO.md](../01-DESIGN-MANIFESTO.md) and are not duplicated here. This document records Authentication-specific architecture, capability audits, creative decisions, POC validations, and verification boundaries.*

---

## 1. Scope & Authoritative References

- **In Scope:**
  - Dedicated `/auth/*` Living Book container (`LivingBookShell`), cylindrical curved page-curl canvas (`PageCurlCanvas`), bespoke SVG book artworks (`BookArtwork`), and emotional storytelling spread (`BookEmotionalPage`).
  - All five supported authentication screens (`/auth/login`, `/auth/register`, `/auth/reset` two-step Forgot + Reset, `/auth/verify`, `/auth/2fa`).
  - Minimum reusable shared foundations: `MotionPreferencesService`, `LivingText`, and `ToastService` / `ToastHost` mounted at root `App`.
  - Arabic-first anonymous default language (`preferred()` in `src/app/core/i18n/i18n.ts` and updated [docs/adr/004-localization.md](../../adr/004-localization.md)).
  - Original synthetic demonstration photography (`public/assets/auth/*.webp`) and self-hosted handwritten font pairings (`@fontsource/aref-ruqaa`, `@fontsource/caveat`, plus already-installed `@fontsource/amiri`).
- **Explicitly Out of Scope:**
  - Redesigning `/`, `/onboarding`, `/invite/:token`, `/app/*`, or `/admin/*` (`AuthLayout` remains preserved for `/onboarding` and `/invite/:token`).
  - Global application-wide palette replacement (`DD-P01` remains scoped to Authentication until PO approves global tokens).
  - Backend changes, OpenAPI contract modifications, authentication/authorization logic edits, or autoplay audio.
- **Authoritative References:**
  - [00-DESIGN-INDEX.md](../00-DESIGN-INDEX.md), [01-DESIGN-MANIFESTO.md](../01-DESIGN-MANIFESTO.md), [10-MANDATORY-DESIGN-WORKFLOW.md](../10-MANDATORY-DESIGN-WORKFLOW.md), [11-DESIGN-QUALITY-GATES.md](../11-DESIGN-QUALITY-GATES.md), [13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md)
  - [docs/ui-ux/screen-inventory.md](../../ui-ux/screen-inventory.md), [docs/ui-ux/interaction-states.md](../../ui-ux/interaction-states.md)
  - [docs/security/session-and-data-lifecycle.md](../../security/session-and-data-lifecycle.md) (ADR 003), [docs/architecture.md](../../architecture.md), [docs/adr/001-stack-and-boundaries.md](../../adr/001-stack-and-boundaries.md), [docs/adr/004-localization.md](../../adr/004-localization.md)

---

## 2. Current-State Authentication Capability Matrix (Phase 01 Audit)

| Capability | Classification | Code Location & Preservation Rule |
| --- | --- | --- |
| Login (`email`, `password`, optional `remember`, `device`, `preferAdmin`, direct 2FA handoff) | **Existing and supported** | `src/app/features/auth/login.page.ts`, `SessionCoordinator.login()` — 100% preserved including all `data-testid`s and tab order (`login-email` → `Tab` → `login-password`). |
| Registration (`email`, `password`, `confirmPassword`, `language`) | **Existing and supported** | `src/app/features/auth/register.page.ts`, `AccountDomain.register()` — 100% preserved; `language` defaults to active `I18n.locale()` (`ar`). |
| Registration display name (`حكاية [الاسم]`) | **Not currently supported** | Backend `POST /api/v1/auth/register` accepts `{ email, password, language }` only. No unauthorized name field was added; poetic copy remains chapter-focused without inventing fields. |
| Forgot Password & Reset Password | **Existing and supported (unified route)** | Both steps live inside `/auth/reset` (`step: 'request' | 'confirm'` in `reset.page.ts`). Preserved on `/auth/reset` while giving `request` the *A Letter to You* envelope/wax-seal identity and `confirm` the *The Key to Your Story* silver-key identity separated by a real curved page curl. |
| Email Verification (`/auth/verify`, single-use code + resend) | **Existing and supported** | `src/app/features/auth/verify.page.ts` — 100% preserved with neutral anti-enumeration notices and *The Personal Seal* stamp choreography after server confirmation. |
| Two-Factor Authentication (`/auth/2fa`, TOTP + single-use Recovery Codes) | **Existing and supported** | `src/app/features/auth/two-factor.page.ts` — 100% preserved with `oc-segments` mode switcher, ephemeral credential handoff cleared on exit, and *The Guardian of Your Memories* lock choreography. |
| Invitation handoff (`/invite/:token`, `/invite#token=...`) | **Existing and supported** | `SessionCoordinator.pendingInvite()` & `NavigationResolver` — preserved (`hasInvite()` info banner on Login/Register/2FA); `/invite` stays on untouched `AuthLayout`. |
| Password visibility & validation (`12–128` chars, mismatch, email <=256, device <=160) | **Existing and supported** | `Field` (`shared/forms/fields.ts`) and `auth-helpers.ts` — 100% preserved. |
| Authentication & guest route guards, ephemeral sessions, cross-tab cooperation | **Existing and supported** | `core/auth/guards.ts`, `session.ts`, `cooperation.ts`, `lifecycle.ts` — untouched; zero credentials or presentation state written to `localStorage`/`sessionStorage`. |
| SuperAdmin & partial-admin automatic recognition + post-auth routing | **Existing and supported** | `AdminPermissionsService` (`GET /api/v1/me/permissions`) & `NavigationResolver` — untouched; `/admin/*` destinations receive a crisp, dignified transition without romantic memory theatrics. |
| Onboarding & QR scan return routing | **Existing and supported** | `NavigationResolver` (`unpaired` → `/onboarding`, `/qr/:id` replaceUrl) — untouched. |
| Centralized Global Toast notifications | **Existing but incomplete → Upgraded** | Existing `NoticeQueue`/`NoticeView` in `shared/ui/feedback.ts` had no root toast host; upgraded cleanly with `ToastService` + `ToastHost` mounted in `App` while keeping `NoticeQueue`/`NoticeView`/`StateView` backward-compatible. |
| Anonymous default language (`Arabic First`) | **Previously English fallback → Updated (`DD-P04`)** | `preferred()` in `core/i18n/i18n.ts` updated to default to `'ar'` when `oc.locale` is absent while preserving explicit saved preferences and server account locale. |

---

## 3. Creative Concept Exploration & Experience Map

### Alternative Concepts Evaluated

| Concept | Core Idea | Emotional Fit | Originality | Repeat-Use Comfort | Feasibility & A11y | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Concept A — The Living Book (Selected)** | Open hardcover physical memory book as the interface itself: emotional page + semantic HTML form page + curved page curls | Exceptional — directly embodies *OurChapter* | High — unmistakably book-native | Fast, immediate controls; awakening plays once per session | High — native CSS 3D + high-DPI Canvas curl + semantic HTML forms | **Approved (`OC-DESIGN-002`)** |
| **Concept B — Archival Polaroid Desk** | Scattered photographic prints arranged around a centered translucent glass card | Good nostalgia, weaker metaphor continuity | Moderate — close to split/card layouts | High | High | Rejected — violates *book is the interface itself* |
| **Concept C — Full-Screen 3D WebGL Book** | Render book & form entirely inside Three.js / WebGL | Visually rich | High | Heavy GPU/battery cost on phones | Fails a11y & bundle budget (`§24` forbids forms in Canvas/WebGL) | Rejected |

### Complete 9-Surface Experience Map

| Experience | Route / Trigger | Creative Identity | Hero Physical Metaphor & Post-Confirmation Signature |
| --- | --- | --- | --- |
| Initial Entrance | First entry to `/auth/*` | **The Awakening** | Non-blocking Midnight Indigo linen cover swing + silk ribbon pendulum settle + directional paper light sweep + choreographed page arrival (instant skip & reduced-motion bypass). |
| Login | `/auth/login` | **The Living Book** | Overlapping matte fine-art photographic prints (`memory-sunset.webp`, `memory-morning.webp`) + Arabic handwritten ink poetry + integrated login form + collapsible device/admin details + lifted interactive page corner. |
| Registration | `/auth/register` | **A New Chapter** | Clean unwritten archival frames + bespoke silver Fountain Pen glide & violet ink flourish + success seal confirmation. |
| Forgot Password | `/auth/reset` (`step='request'`) | **A Letter to You** | Archival paper envelope sealed with embossed Royal Violet wax seal; on server 200/202 confirmation, wax seal releases and folded letter rises while preserving neutral anti-enumeration copy. |
| Reset Password | `/auth/reset` (`step='confirm'`) | **The Key to Your Story** | Engraved silver skeleton key medallion; on confirmed password reset, key rotates smoothly and atmosphere warms before returning to Login. |
| Email Verification | `/auth/verify` | **The Personal Seal** | Sculpted silver stamp poised above a dashed seal target; on confirmed verification, stamp presses onto paper leaving an embossed violet seal mark. |
| Two-Factor Authentication | `/auth/2fa` | **The Guardian of Your Memories** | Brushed-silver & midnight-indigo guardian padlock with TOTP / Recovery tabs; on verified 2FA, shackle lifts cleanly. |
| Successful Authentication | Post-`NavigationResolver` | **Enter Your World** | Warm luminous book zoom & welcome veil (`~260ms`, bypassed under reduced motion) for couple/onboarding destinations; calm direct transition for `/admin/*`. |
| Mobile & Tablet | `< 1024px` / `< 640px` | **A Story in Your Hands** | Intentional single-page Pocket Journal with inline-start bound spine, compact Midnight Indigo chapter whisper header, full-width `>= 44px` touch controls, and virtual-keyboard-safe scrolling. |

---

## 4. Physical Book Design, Art Direction, Typography & Media

- **Physical Book Geometry (`src/styles/_auth-book.scss`):** Midnight Indigo woven linen hardcover (`#292449` → `#181432`) with silver corner brackets, visible multi-layered left/right/bottom page stack edges, deep central spine seam & curved gutter shadows adapting to RTL/LTR, Royal Violet silk ribbon bookmark (`#7C3AED`), warm directional paper light sweep, and interactive bottom-outer lifted page corner.
- **Candidate Authentication Palette (Scoped strictly under `.oc-book-stage` — NOT approved globally yet per `DD-P01`):**
  - Midnight Indigo `#292449`, Deep Indigo `#4338CA` (`8.04:1` on white), Royal Violet `#7C3AED`, Dream Lavender `#A5B4FC`, Silver Mist `#E0E7FF`, Pure Paper `#FFFFFF` / `#FCFBFF`, Primary Text `#111827` (`17.7:1`), Muted Text `#52525B` (`7.5:1`), Success `#19704B`, Danger `#B42318`, Warning `#925B08`.
- **Living Typography (`src/styles/typography.scss` & `src/app/shared/typography/living-text.ts`):**
  - Functional UI: existing `Inter Variable` + `Noto Sans Arabic Variable` (zero decorative delay on labels, validation, or errors).
  - Editorial headings & stories: `Lora Variable` + `Amiri` + `Noto Naskh Arabic Variable`.
  - Selective handwritten quotes & photo captions: self-hosted `@fontsource/aref-ruqaa` (`37.9 KB` `.woff2`) + `@fontsource/caveat` (`48.0 KB` `.woff2`), licenses preserved in `public/licenses/`.
  - `OcLivingText` keeps the full string in one unbroken DOM text node and animates strictly with directional `clip-path` (`inset(0 0 0 100%)` → `0` in RTL; `inset(0 100% 0 0)` → `0` in LTR) so connected Arabic letters, ligatures, and screen-reader announcements never break.
- **Fine-Art Photography & Bespoke Artwork:**
  - `public/assets/auth/memory-sunset.webp` (`40.9 KB`), `memory-morning.webp` (`36.3 KB`), `memory-lanterns.webp` (`65.5 KB`) — original synthetic demonstration photographs (zero real faces, zero private user media, zero external CDNs, license notice in `public/licenses/ourchapter-auth-art.txt`).
  - `src/app/features/auth/book-artwork.ts` — cohesive silver-foil/indigo/violet inline SVG physical objects (`crest`, `fountain-pen`, `envelope`, `silver-key`, `personal-seal`, `guardian-lock`).

---

## 5. Technical POCs & Architectural Validation (Phase 04)

| POC ID | Objective | Approaches Evaluated | Selected Approach | Performance, Accessibility & Dependency Outcome |
| --- | --- | --- | --- | --- |
| **POC-01** | Realistic Book Opening (*The Awakening*) | (A) Three.js mesh; (B) Blocking fullscreen cover modal; (C) Non-blocking CSS 3D hinged linen cover swing + silk ribbon physics + paper light sweep | **(C) Native CSS 3D + GPU transforms** | Zero new animation libraries; `pointer-events: none` on swinging flap guarantees immediate `<h1>` visibility and instant form input access; skipped in `prefers-reduced-motion: reduce` and repeat visits in-session (`AuthBookStateService`, zero `localStorage` additions). |
| **POC-02** | Realistic Page Curl (RTL & LTR) | (A) Basic CSS `rotateY` (rejected by §12); (B) WebGL shader; (C) High-DPI Canvas 2D cylindrical curved paper-bend overlay synced over semantic HTML spread | **(C) `PageCurlCanvas` (Canvas 2D bezier cylindrical bend)** | Renders parabolic curved matte underside, subtle translucent paper lines, specular fold highlight, sweeping cast shadow, and spine pinch. Respects RTL (`Left → Right` forward) & LTR (`Right → Left` forward). Interruptible on rapid clicks; clean `DestroyRef` `RAF` teardown; instant swap under reduced motion. Zero extra npm deps. |
| **POC-03** | Arabic Living Typography | (A) Per-character `<span>` splitting (rejected — breaks Arabic joining); (B) SVG stroke masks on dynamic copy; (C) Single-text-node directional `clip-path` ink reveal + `Aref Ruqaa` / `Caveat` `.woff2` | **(C) `OcLivingText` directional `clip-path`** | 100% preserved Arabic letter joining, ligatures (`لا`), diacritics, and unbroken screen-reader output. Tiny lazy font footprint (`~86 KB` `.woff2` non-code assets; `0 B` added to JS initial bundle). |
| **POC-04** | Lighting & Material Realism | (A) Heavy animated `backdrop-filter` blurs; (B) Layered CSS gradients, subtle radial pointer light, woven linen repeating-linear-gradient, multi-shadow paper stack | **(B) Layered CSS gradients & compositor shadows** | Crisp matte paper grain & tactile depth without costly animated full-screen blur repaints; ambient motes pause automatically when tab hidden (`visibilitychange`) or reduced motion active. |
| **POC-05** | Shared-Element / Post-Auth Transition (*Enter Your World*) | (A) Cross-route DOM reparenting; (B) Lightweight destination-aware book bloom + `ToastService` handoff | **(B) Destination-aware transition (`member` vs `admin`)** | 100% compatible with Angular standalone lazy routes and `NavigationResolver`; `/admin/*` skips personal memory transition cleanly; zero private data fetched pre-auth. |
| **POC-06** | Mobile & Tablet Performance (*A Story in Your Hands*) | (A) CSS `transform: scale()` shrinking desktop book; (B) Intentional `< 1024px` / `< 640px` Pocket Journal layout | **(B) Dedicated Pocket Journal responsive layout** | Single-column flow, inline-start bound spine, compact chapter whisper banner, ribbon hidden `< 640px`, faster `480ms` mobile curl, `0px` horizontal overflow at `320px`/`375px`, `>= 44px` touch targets, virtual-keyboard safe. |

---

## 6. Feedback, States, Security & Verification Summary

- **Global Feedback (`ToastService` + `ToastHost`):** Centralized root toast system supporting `success` (self-drawing SVG checkmark), `error`, `warning`, `info`, `loading`, `progress` (determinate bar), `retry`/`undo` action buttons, deduplication by `key` without suppressing unrelated messages, hover/focus timer pause, and `aria-live` (`polite` / `assertive`). Inline `<oc-notice>` & field validation remain in place for persistent form/field errors.
- **Security & Privacy (`ADR 003`):** Zero credentials/tokens in `AuthBookStateService`, logs, URLs, or storage; zero new `localStorage`/`sessionStorage` keys beyond `oc.locale`; neutral `401` login and anti-enumeration recovery/verification wording preserved verbatim; zero private media requested prior to authorization.
- **Acceptance Criteria (`AC-01`–`AC-30`):** Validated via real browser inspection (Desktop, Laptop, Tablet, Mobile; Arabic RTL & English LTR; Reduced Motion & Keyboard), `@axe` WCAG 2.2 AA scans, unit tests, production bundle/smoke checks, and E2E regression tests (see `OC-DESIGN-002` Final Delivery Report for exact observed results).
- **Pending Product Owner Decisions:**
  - Final visual approval of `OC-DESIGN-002` implementation (screenshots & live experience review).
  - Promotion of candidate Midnight Indigo / Royal Violet tokens (`DD-P01`) and handwritten/editorial font stack (`DD-P02`) from Authentication-scoped to global application tokens in a future task.

---

## 7. Verification Ledger & Honest Boundaries

| Check / Gate | Status | Observed Evidence |
| --- | --- | --- |
| `contracts:check` | **Verified** | 224 reviewed REST operations, 143 schemas unchanged (`src/app/generated/` untouched). |
| `format:check` & `lint` (`--max-warnings 0`) | **Verified** | Prettier clean; ESLint 0 errors, 0 warnings. |
| `check:architecture`, `check:i18n`, `test:checks` | **Verified** | Architecture rules passed; both locales & all templates passed; `14/14` script tests passed. |
| `test:unit` (Vitest) | **Verified** | `27/27` test files, `145/145` unit tests passed (including `i18n.spec.ts`, `feedback.spec.ts`, `auth-book.state.spec.ts`). |
| `build:prod` & `scripts/budget.mjs` | **Verified** | `713,891 B` initial raw (`134,244 B` gzip), `1,226,211 B` non-code assets, 0 warnings. |
| `test:production` (`production-smoke.mjs`) | **Verified** | Arabic-first default (`rtl`), locale switch (`rtl` → `ltr` → `rtl`), auth routes, neutral dev/admin recovery, zero unexpected requests. |
| Playwright E2E + `@axe` WCAG 2.2 AA (`test:e2e`) | **Verified** | All `62/62` E2E tests across Chromium, Firefox, and WebKit passed (`60/62` on initial full run, then fixed `en /auth/register` `target-size` clearance above `.oc-page-corner` and Arabic studio button labels in `studio.spec.ts`; re-verified `11/11` in `phase01.spec.ts` + `studio.spec.ts` with 0 `@axe` violations in both `ar` and `en`). |
| Browser Visual Validation (10 synthetic screenshots) | **Verified** | Inspected desktop (`1440×900`), tablet (`768×1024`), mobile (`390×844`), and `320px` reflow across Arabic RTL & English LTR, Login, Register, Forgot/Reset, Verify, 2FA, Error Toast, and Reduced Motion; verified all 6 self-hosted fonts loaded, `0px` horizontal overflow, and zero console/network errors. |
| `npm audit` & `npm audit --prefix scripts/generator` | **Verified (disclosed)** | Generator: `0` vulnerabilities. Root: `1` pre-existing moderate transitive dev advisory (`minimatch` 11.0.0–11.0.24, `GHSA-p9q2-3w37-w9wr`); zero advisories from `@fontsource/aref-ruqaa` or `@fontsource/caveat`. |
| `check:toolchain` | **Not verified locally** | Local machine runs `Node v22.22.3` / `npm 10.9.8` vs pinned `Node 24.24.0` / `npm 11.21.3`; exact pins in `package.json` / `package-lock.json` (`lockfileVersion: 3`) verified intact for CI. |
| `test:live` (live backend suite) | **Not run** | Frontend-only task (`Backend Changes: Not Allowed`); no live backend instance started. |
| Real physical mobile GPU / WebKit device touch testing | **Not verified** | Validated in desktop Chromium/Firefox/WebKit and Chromium mobile/tablet emulation (`390×844`, `768×1024`, `320px`), not on physical iOS/Android hardware. |
