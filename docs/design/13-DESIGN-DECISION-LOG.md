# OurChapter Design Decision Log & Conflicts Ledger

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Authoritative, traceable registry of design decisions (§19) and active cross-document conflicts (§20).

---

## 1. Decision Governance Rules

Every significant design decision **MUST** be recorded here using the standard schema:

- **Decision ID** (`DD-###`, `DD-R##`, `DD-P##`, `DD-PR##`)
- **Title**
- **Date** (exact ISO date — **NEVER** fabricated)
- **Status** (`Proposed` | `Approved` | `Pending` | `Rejected` | `Superseded`)
- **Context**
- **Decision**
- **Rationale**
- **Alternatives Considered** (when applicable)
- **Scope**
- **Impact**
- **Approval Source** (exact task brief, PO decision record, or `Pending Product Owner Review` — **NEVER** fabricated)
- **Related References**
- **Superseded Decision** (when applicable)

### Immutability & Honesty Rules

1. **No Silent Rewrites:** Agents **MUST NOT** silently alter or delete historical decisions. When a decision changes after approval, add a new decision record and update the prior record's status to `Superseded` with a link to the replacement ID.
2. **Strict Status Discipline:** Unspecified fonts, final color palettes, animation libraries, numerical quality thresholds, and page-specific designs **MUST NOT** be marked `Approved` without explicit Product Owner authorization.
3. **Living Baseline:** This log starts with the explicit baseline approved in the `OC-DESIGN-001` task brief and cleanly separates `Pending` and `Proposed` items requiring Product Owner sign-off.

---

## 2. Approved Baseline Decisions (Established in `OC-DESIGN-001` Brief)

> *Note: Individual foundational directions below were explicitly mandated in the `OC-DESIGN-001` task specification; final approval of the complete delivered constitution document set remains tracked under `DD-P06` until Product Owner review.*

### DD-001 — Official Design Identity & Creative Direction
- **Date:** 2026-12-31
- **Status:** `Approved` *(mandated baseline in `OC-DESIGN-001`; full constitution package pending PO sign-off under `DD-P06`)*
- **Context:** OurChapter lacked a unified creative identity and emotional design constitution prior to upcoming frontend experience redesigns.
- **Decision:** Adopt **OurChapter — Living Memories Experience** as the official philosophy name, **Nostalgic Dreamscape** as the creative direction, and *Modern Nostalgia × Emotional Storytelling × Creative Innovation × Cinematic Motion × Living Interfaces* as the experience positioning.
- **Rationale:** Anchors every future screen in a memorable, intimate, photo-first couples experience rather than generic SaaS templates.
- **Alternatives Considered:** Retaining the Phase 0–05 "Modern Editorial" direction verbatim; adopting a conventional dashboard template.
- **Scope:** Global (`OurChapter-Frontend` user-facing experiences, proportionally adapted for utility/admin surfaces).
- **Impact:** Governs all future Mode A and Mode B design work once `DD-P06` is approved.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§3).
- **Related References:** [01-DESIGN-MANIFESTO.md](./01-DESIGN-MANIFESTO.md), [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md), `DD-R01`.
- **Superseded Decision:** None yet *(will supersede `docs/adr/editorial-ui.md` visual direction once future visual tokens `DD-P01` and typography `DD-P02` are approved).*

### DD-002 — Core Manifesto & Fundamental Living Interface Principle
- **Date:** 2026-12-31
- **Status:** `Approved` *(mandated baseline in `OC-DESIGN-001`)*
- **Context:** Needed an unmistakable north star preventing future implementations from treating memories as static database entries.
- **Decision:** Establish the Arabic manifesto (*«مش مجرد ذكريات محفوظة، دي ذكريات لسه عايشة»*) and Fundamental Design Principle (*«عايزين الصفحة تبقى حية بكل عناصرها: الكلام، الصور، الإضاءة، الورق، الظلال، والحركة. وكل عنصر ليه دور في بناء ارتباط المستخدم بذكرياته»*) as mandatory foundational requirements.
- **Rationale:** Aligns words, photography, lighting, materials, shadows, depth, and motion toward meaningful emotional attachment.
- **Alternatives Considered:** Treating emotional polish as optional post-MVP decoration.
- **Scope:** Global design foundation.
- **Impact:** Every Mode A major experience must explicitly specify its living elements and signature experience.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§3).
- **Related References:** [01-DESIGN-MANIFESTO.md](./01-DESIGN-MANIFESTO.md), [03-CREATIVE-INNOVATION.md](./03-CREATIVE-INNOVATION.md).
- **Superseded Decision:** N/A.

### DD-003 — Product Identity & Experience Scope Boundaries
- **Date:** 2026-12-31
- **Status:** `Approved` *(mandated baseline in `OC-DESIGN-001`)*
- **Context:** Creative redesigns risk drifting into social-network, messaging, or generic cloud-storage idioms incompatible with OurChapter's private two-person architecture.
- **Decision:** Confirm OurChapter as a private, photo-first, collaborative memory platform for couples; explicitly prohibit transforming it into a social network, messaging platform, relationship advice platform, generic photo storage app, generic admin dashboard, or manipulative engagement platform.
- **Rationale:** Protects product focus, privacy trust, and existing backend/business scope.
- **Alternatives Considered:** None.
- **Scope:** Global product and experience design.
- **Impact:** Constrains all future Mode A concepts; creative proposals cannot invent unauthorized product features.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§4).
- **Related References:** [01-DESIGN-MANIFESTO.md](./01-DESIGN-MANIFESTO.md), [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md), [docs/ui-ux/screen-inventory.md](../ui-ux/screen-inventory.md).
- **Superseded Decision:** N/A.

### DD-004 — Permanent 17-Step Workflow & 3-Mode Proportional Execution
- **Date:** 2026-12-31
- **Status:** `Approved` *(mandated baseline in `OC-DESIGN-001`)*
- **Context:** Future AI Agents and contributors need a repeatable process that guarantees design rigor without slowing down minor maintenance fixes.
- **Decision:** Mandate the 17-step workflow (`Step 01`–`Step 17`), bounded self-critique loop, browser visual validation protocol, and upfront selection among `Mode A` (Major Experience Design), `Mode B` (Targeted UI Improvement), and `Mode C` (Maintenance & Bug Fix).
- **Rationale:** Balances creative rigor on major redesigns with speed and proportionality on targeted improvements and bug fixes.
- **Alternatives Considered:** Single rigid heavyweight workflow for all changes; informal ad-hoc design process.
- **Scope:** All future frontend UI/UX tasks.
- **Impact:** Every frontend task starts by declaring its execution mode and applying matching quality gates.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§9–§12).
- **Related References:** [10-MANDATORY-DESIGN-WORKFLOW.md](./10-MANDATORY-DESIGN-WORKFLOW.md), [14-AGENT-OPERATING-PROTOCOL.md](./14-AGENT-OPERATING-PROTOCOL.md).
- **Superseded Decision:** N/A.

### DD-005 — Weighted Evaluation Model & Non-Negotiable Hard Quality Gates
- **Date:** 2026-12-31
- **Status:** `Approved` *(mandated baseline in `OC-DESIGN-001`)*
- **Context:** Needed consistent review criteria balancing creative ambition with non-negotiable engineering, privacy, security, and accessibility standards.
- **Decision:** Adopt the 6-dimension weighted evaluation model (`Creative Innovation 25%`, `Emotional Connection 25%`, `Motion & Interaction 15%`, `Usability 15%`, `Visual Quality 10%`, `Performance 10%`) strictly subordinate to 12 Non-Negotiable Hard Quality Gates (`HQG-01`..`HQG-12`) and the 4-dimension Permanent Definition of Done.
- **Rationale:** Ensures high visual/creative polish can never mask broken business rules, privacy/security gaps, or accessibility failures.
- **Alternatives Considered:** Unweighted subjective reviews; automated pass/fail numeric score thresholds (rejected without PO approval — see `DD-P07`).
- **Scope:** All UI/UX design reviews and delivery acceptance checks.
- **Impact:** Governs `DESIGN-REVIEW-TEMPLATE.md` and `IMPLEMENTATION-REPORT-TEMPLATE.md`.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§13, §22).
- **Related References:** [11-DESIGN-QUALITY-GATES.md](./11-DESIGN-QUALITY-GATES.md).
- **Superseded Decision:** N/A.

### DD-006 — Accessibility Target: WCAG 2.2 AA Hard Quality Gate
- **Date:** 2026-12-31
- **Status:** `Approved` *(mandated baseline in `OC-DESIGN-001`, consistent with existing Playwright `@axe` baseline)*
- **Context:** Expressive living typography, lighting, and motion could easily regress accessibility if not bound by an explicit floor.
- **Decision:** Confirm **WCAG 2.2 AA** (plus Arabic shaping protection, reduced motion parity, keyboard operability, focus return, 200% zoom, and `>= 44×44 px` touch target guidance) as a non-negotiable Hard Quality Gate.
- **Rationale:** Ensures every couple can relive memories regardless of ability, input method, or motion sensitivity.
- **Alternatives Considered:** Treating accessibility as post-redesign polish.
- **Scope:** All frontend surfaces.
- **Impact:** Mandatory design, implementation, automated `@axe`, and manual browser validation gate.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§8.11, §13).
- **Related References:** [09-RESPONSIVE-AND-ACCESSIBILITY.md](./09-RESPONSIVE-AND-ACCESSIBILITY.md), [11-DESIGN-QUALITY-GATES.md](./11-DESIGN-QUALITY-GATES.md).
- **Superseded Decision:** N/A.

### DD-007 — Authentication Experience Concept: The Opening Chapter (The Living Book)
- **Date:** 2026-12-31
- **Status:** `Approved` *(conceptual direction and rendered browser implementation approved by Product Owner on 2026-12-31)*
- **Context:** Authentication is the first practical Mode A expression of the Living Memories Experience constitution.
- **Decision:** Adopt *The Opening Chapter* (*The Living Book*) across `/auth/*` (`LivingBookShell`, curved Canvas 2D `PageCurlCanvas`, bespoke silver-foil SVG objects, original synthetic photography under `public/assets/auth/`, Mobile Pocket Journal adaptation, and destination-aware *Enter Your World* / Admin transitions) plus shared `MotionPreferencesService`, `LivingText`, and centralized `ToastService` / `ToastHost`.
- **Rationale:** Establishes a tangible, emotionally resonant benchmark while keeping forms 100% semantic HTML, preserving all existing auth contracts/security (`ADR 003`), and avoiding heavy third-party animation dependencies.
- **Alternatives Considered:** Polaroid desk layout; full WebGL/Three.js form rendering (rejected for accessibility and bundle constraints).
- **Scope:** `/auth/*` routes, `src/app/shared/motion/`, `src/app/shared/typography/`, `src/app/shared/ui/feedback.ts` & `toast-host.ts`.
- **Impact:** Leaves `/onboarding`, `/invite`, `/app/*`, and `/admin/*` visually untouched.
- **Approval Source:** Product Owner `OC-DESIGN-002` Task Specification & explicit execution authorization (`2026-12-31`).
- **Related References:** [01-AUTHENTICATION-EXPERIENCE.md](./experiences/01-AUTHENTICATION-EXPERIENCE.md).
- **Superseded Decision:** Supersedes the Phase 01 plain single-column `AuthLayout` card presentation for `/auth/*` only.

### DD-008 — Arabic First Anonymous Default Language (`CONFLICT-01` Resolution)
- **Date:** 2026-12-31
- **Status:** `Approved`
- **Context:** `OC-DESIGN-001` (§6.11) and `OC-DESIGN-002` (§27) mandate Arabic (`ar`, RTL) as the default application language when no user preference is saved, whereas historical `ADR 004` fell back to English (`en`).
- **Decision:** Update `preferred()` in `src/app/core/i18n/i18n.ts` and [docs/adr/004-localization.md](../adr/004-localization.md) so anonymous users without a saved `oc.locale` default to `'ar'` (`dir="rtl"`), while preserving explicit `oc.locale` selections and authenticated server account locale.
- **Rationale:** Makes Arabic genuinely first-class from the very first page load without breaking explicit English users or server-configured profiles.
- **Alternatives Considered:** Retaining English fallback (rejected as contradicting `OC-DESIGN-002` §27).
- **Scope:** `src/app/core/i18n/i18n.ts`, `docs/adr/004-localization.md`, and affected default-locale unit/E2E assertions.
- **Impact:** First visit without `oc.locale` starts in Arabic RTL; language toggle and account profile preferences work identically.
- **Approval Source:** Product Owner `OC-DESIGN-002` Task Specification (§27) & execution authorization (`2026-12-31`).
- **Related References:** [docs/adr/004-localization.md](../adr/004-localization.md), `CONFLICT-01`, `DD-P04`.
- **Superseded Decision:** Supersedes `DD-P04` and the English fallback clause of `ADR 004`.

### DD-009 — Global Nostalgic Dreamscape Color System (`DD-P01` Resolution)
- **Date:** 2026-12-31
- **Status:** `Approved`
- **Context:** Following visual review of `OC-DESIGN-002` (*The Opening Chapter*), the Product Owner reviewed and approved promoting the Midnight Indigo / Deep Indigo / Royal Violet / Dream Lavender / Pure Paper palette from Authentication-scoped candidate tokens (`DD-PR03`) to the approved global Nostalgic Dreamscape visual palette direction.
- **Decision:** Adopt the validated Nostalgic Dreamscape palette as OurChapter's approved global color direction: Midnight Indigo (`#292449` / deep backdrop `#141129`–`#0C0A1B`), Deep Indigo (`#4338CA` primary, `8.04:1` on white), Royal Violet (`#7C3AED`), Dream Lavender (`#A5B4FC`), Silver Mist (`#E0E7FF`), Pure Paper surfaces (`#FFFFFF` / `#F4F2FC`), Primary Ink (`#111827`), Muted Ink (`#52525B`), and WCAG 2.2 AA semantic status tones (`#19704B` success, `#B42318` danger, `#925B08` warning). Roll out tokens progressively across newly redesigned surfaces (starting with `OC-DESIGN-002` Auth and `OC-DESIGN-003` Public Landing/Shell) without silently altering unreviewed legacy workspace/admin screens out of scope.
- **Rationale:** Delivers Modern Nostalgia with high photographic compatibility and verified WCAG 2.2 AA contrast while permanently moving away from the rejected brown-and-beige palette (`DD-R01`).
- **Alternatives Considered:** Keeping legacy Phase 0–05 brown/beige tokens (`#725448` / `#FAF7F2`, rejected under `DD-R01`); initiating a separate palette exploration before Landing Page work.
- **Scope:** Global visual identity direction (`docs/design/`, newly designed Mode A surfaces, and future global `src/styles/tokens.scss` migration).
- **Impact:** Resolves `DD-P01` and establishes visual continuity across Public Landing (`OC-DESIGN-003`), Authentication (`OC-DESIGN-002`), and all upcoming Mode A redesigns.
- **Approval Source:** Product Owner explicit approval on `2026-12-31` after reviewing rendered `/auth/login`.
- **Related References:** [04-VISUAL-DESIGN-SYSTEM.md](./04-VISUAL-DESIGN-SYSTEM.md), [01-AUTHENTICATION-EXPERIENCE.md](./experiences/01-AUTHENTICATION-EXPERIENCE.md), `DD-R01`, `DD-PR03`, `DD-P01`, `CONFLICT-02`.
- **Superseded Decision:** Supersedes `DD-P01`; scheduled to supersede legacy Phase 0–05 palette in `docs/ui-ux/design-system.md` and `docs/adr/editorial-ui.md` as surfaces migrate.

### DD-010 — Global Typography Pairing & Self-Hosted Font Stack (`DD-P02` Resolution)
- **Date:** 2026-12-31
- **Status:** `Superseded` *(Arabic display/body families superseded by `DD-011` on `2027-01-01` after Product Owner typography review)*
- **Context:** Following review of `OC-DESIGN-002`, the Product Owner approved promoting the validated bilingual self-hosted font stack (`DD-PR03`) as OurChapter's global typography pairing.
- **Decision:** Adopt the self-hosted bilingual font stack across all 11 governed typography roles in [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md): `Inter Variable` + `Noto Sans Arabic Variable` (`--body` functional UI/forms/buttons/validation), `Lora Variable` + `Noto Naskh Arabic Variable` + `Amiri` (`--display` / `--editorial` cinematic headings & storytelling), and `Aref Ruqaa` + `Caveat` (`--handwritten` strictly selective emotional quotes & memory captions — never for functional form labels or errors). All fonts remain 100% self-hosted via Fontsource with preserved licenses in `public/licenses/` per `ADR 003` CSP (`font-src 'self'`).
- **Rationale:** Preserves flawless Arabic connected shaping and generous vertical rhythm while balancing operational clarity with intimate keepsake voice inside `angular.json` budgets.
- **Alternatives Considered:** External font CDNs (prohibited by `ADR 003`); restricting handwritten accents solely to Authentication.
- **Scope:** Global typography baseline (`src/styles/typography.scss`, `docs/design/`).
- **Impact:** Resolves `DD-P02` and enables consistent living typography across Public Landing (`OC-DESIGN-003`) and all future Mode A experiences.
- **Approval Source:** Product Owner explicit approval on `2026-12-31`.
- **Related References:** [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md), [src/styles/typography.scss](../../src/styles/typography.scss), `DD-PR03`, `DD-P02`.
- **Superseded Decision:** Supersedes `DD-P02`.

### DD-011 — Upgraded Creative Arabic Typography Pairing: «أناقة شاعرية حالمة» (`El Messiri` + `Tajawal` + `Aref Ruqaa`)
- **Date:** 2027-01-01
- **Status:** `Approved` *(font selection approved by Product Owner on `2027-01-01`; npm package installation & global `src/styles/typography.scss` rollout scheduled with `OC-DESIGN-003` implementation)*
- **Context:** During visual review of both `/auth/login` (`OC-DESIGN-002`) and the live `OC-DESIGN-003` UX prototype, the Product Owner identified that `Noto Sans Arabic` felt overly stiff and utilitarian for OurChapter's creative nostalgic identity, and evaluated 6 curated self-hosted `OFL-1.1` Arabic pairings in a live Typography Tasting Room.
- **Decision:** Adopt **«أناقة شاعرية حالمة»** as OurChapter's approved global bilingual typography pairing across all 11 roles in [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md):
  - **Cinematic Headings & Editorial (`--display`, `--editorial`):** `Lora Variable` (English) + **`El Messiri Variable`** (`@fontsource-variable/el-messiri`, Arabic) + `Amiri` fallback.
  - **Functional UI, Body, Forms & Buttons (`--body`):** `Inter Variable` (English) + **`Tajawal`** (`@fontsource/tajawal` weights `400`, `500`, `700`, Arabic) with `Noto Sans Arabic Variable` fallback.
  - **Selective Handwritten Emotional Accents (`--handwritten`):** `Aref Ruqaa` (Arabic) + `Caveat` (English) — strictly selective, never for form labels or validation messages.
  All fonts remain 100% self-hosted via Fontsource (`OFL-1.1`) with preserved license notices in `public/licenses/` per `ADR 003` CSP (`font-src 'self'`).
- **Rationale:** Combines `El Messiri`'s poetic semi-calligraphic modern-nostalgic elegance with `Tajawal`'s warm, smooth, highly legible human proportions — fixing the dry visual tone on both Authentication (`/auth/*`) and Public Landing (`/`), while adding only `~46 KB` of lazy `.woff2` font files (`0 B` added to initial JS bundle).
- **Alternatives Considered:** Retaining `Noto Sans Arabic` + `Noto Naskh Arabic` (`DD-010`, rejected by PO as too rigid); `Zain` + `Alexandria`; `El Messiri` + `Zain`; `Alexandria` + `Readex Pro`; `Marhey` + `Tajawal`; `Cairo` + `IBM Plex Sans Arabic`.
- **Scope:** Global `src/styles/typography.scss`, `package.json` (`@fontsource-variable/el-messiri`, `@fontsource/tajawal`), `public/licenses/`, immediately uplifting both `OC-DESIGN-002` (`/auth/*`) and `OC-DESIGN-003` (`/`).
- **Impact:** Upgrades Arabic visual warmth and typographic craftsmanship across the entire application while preserving WCAG 2.2 AA legibility, intact Arabic ligatures, and `angular.json` budgets.
- **Approval Source:** Product Owner explicit selection (*«أناقة شاعرية حالمة»*) on `2027-01-01`.
- **Related References:** [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md), [src/styles/typography.scss](../../src/styles/typography.scss), [01-AUTHENTICATION-EXPERIENCE.md](./experiences/01-AUTHENTICATION-EXPERIENCE.md), [02-LANDING-EXPERIENCE.md](./experiences/02-LANDING-EXPERIENCE.md), `DD-010`.
- **Superseded Decision:** Supersedes `DD-010` Arabic display & body font families.

### DD-012 — Public Landing Experience: The Living Sanctuary Prologue (`OC-DESIGN-003`) & Auth Living Motion Polish
- **Date:** 2027-01-01
- **Status:** `Approved` *(conceptual direction, scroll-driven choreography, and interactive sections approved by Product Owner on `2027-01-01`; rendered Angular implementation ready for PO live browser review)*
- **Context:** The legacy Phase 00 brown/beige landing page (`/`) clashed visually with *The Opening Chapter* (`/auth/*`) and lacked living interactive storytelling connecting visitors to real OurChapter experiences; additionally, the Product Owner requested richer living ambient motion inside `/auth/*`.
- **Decision:** Implement **Concept A — The Living Sanctuary Prologue (*غرفة الذكريات المضيئة*)** across `PublicShell`, `S01 /` (`LandingPage` + 4 modular interactive sections: Living Timeline, Interactive Memory Book Creator & Curved Page-Turn Reader, Wax-Seal Time Capsule, and Private Sanctuary + Bridge to `/auth/*`), and dignified neutral `S02 /unavailable`. Extract pure Canvas 2D cylindrical `PageCurlOverlay` into `src/app/shared/motion/page-curl.ts` for reuse across Landing and Auth, and enrich `/auth/*` (`LivingBookShell` / `_auth-book.scss`) with subtle pointer-reactive paper candlelight sheen, gentle continuous photo-print breathing & hover elevation, breathing outer page corner, button hover shimmer, and expanded twinkling silver/warm-gold motes.
- **Rationale:** Creates seamless emotional and visual continuity from `/` into `/auth/*`, respects `ADR 003` (zero anonymous API calls, zero new storage keys), keeps Landing lazy-loaded (`0 B` added to initial JS bundle), and passes WCAG 2.2 AA and `prefers-reduced-motion` gates.
- **Alternatives Considered:** Concept B (*Interactive Keepsake Desk*, rejected for mobile/zoom clutter); Concept C (*Closed Book Cover Prologue*, rejected for insufficient sensory immersion).
- **Scope:** `src/app/shared/motion/page-curl.ts`, `src/app/features/auth/{page-curl.ts,living-book-shell.ts}`, `src/styles/{typography.scss,_auth-book.scss}`, `src/app/layouts/public-shell/*`, `public/i18n/{ar,en}/common.json`, `public/licenses/{el-messiri,tajawal}.txt`, `tests/e2e/public.spec.ts`.
- **Impact:** Upgrades Public entry and Authentication experiences cohesively while leaving `/onboarding`, `/invite`, `/app/*`, and `/admin/*` behavior untouched (benefiting automatically from improved Arabic typography `DD-011`).
- **Approval Source:** Product Owner iterative review & explicit execution approval on `2027-01-01`.
- **Related References:** [02-LANDING-EXPERIENCE.md](./experiences/02-LANDING-EXPERIENCE.md), [01-AUTHENTICATION-EXPERIENCE.md](./experiences/01-AUTHENTICATION-EXPERIENCE.md), `DD-009`, `DD-011`.
- **Superseded Decision:** Supersedes Phase 00 static brown/beige `LandingPage`, `PublicShell`, and `UnavailablePage` presentation.

### DD-013 — Onboarding & Partner Invitation Experience: Authoring & Binding Your First Living Book & The Partner's Sealed Key (`OC-DESIGN-004`)
- **Date:** 2027-01-01
- **Status:** `Approved`
- **Context:** After `/auth/*`, unpaired accounts and invited partners previously landed in legacy Phase 01 plain form cards inside `AuthLayout`, creating visual/emotional disconnect and lacking living emotional attachment.
- **Decision:** Transform `AuthLayout` (preserving legacy `AuthShell` for `src/dev/proof/`), `S07 /onboarding`, `S08 /invite/:token`, and `PartnerInvitationPanel` into **Authoring & Binding Your First Living Book & The Partner's Sealed Key**:
  - Open 2-Page Living Book with real Canvas 2D `PageCurlOverlay` turns across the 4 chapters, Arabic-safe `LivingText` ink sweeps, Living Quill dedication mirror, Dawn Photo-Developing & 4-Corner archival mounting, Self-Drawing SVG Timeline Thread with honest felt-time reflection & swaying center silk ribbon, 3D Velvet-Bound Cover close ceremony + slide-out Wax-Sealed `PartnerInvitationPanel` (`variant="atelier"`), and Mobile Living Pocket Book flip bar.
  - Closed Ribboned Keepsake Book & Wax-Sealed Envelope on `/invite` respecting strict `ADR 003` URL scrubbing and zero pre-auth disclosure.
  - Replace empty accent swatch default `#725448` (`DD-R01`) with approved Deep Indigo `#4338CA`.
- **Rationale:** Delivers a distinct, emotionally gripping creative innovation beyond `/auth/*` while preserving 100% of API/security/accessibility contracts with zero new dependencies.
- **Alternatives Considered:** Detached form card + floating side cover box (superseded after PO discussion); single-column stepper card (rejected); 4 full-viewport theatrical scenes (rejected).
- **Scope:** `src/app/layouts/auth-shell/*`, `src/app/features/onboarding/*`, `src/app/features/invitations/*`, `public/i18n/{ar,en}/{onboarding,auth,workspace}.json`, `tests/e2e/phase01.spec.ts`.
- **Impact:** Completes living continuity across `/`, `/auth/*`, `/onboarding`, and `/invite` with `0 B` added to initial main bundle beyond shared lazy chunks.
- **Approval Source:** Product Owner collaborative design review & explicit execution approval on `2027-01-01`.
- **Related References:** [03-ONBOARDING-AND-INVITE-EXPERIENCE.md](./experiences/03-ONBOARDING-AND-INVITE-EXPERIENCE.md), `DD-009`, `DD-011`, `DD-R01`.
- **Superseded Decision:** Supersedes Phase 01 flat `AuthLayout`, `OnboardingPage`, and `InviteLandingPage` presentation.

### DD-014 — Personal Profile & Account Security Experience: Living Celestial Timepiece & Concentric Vault Lock (`OC-DESIGN-005`)
- **Date:** 2027-01-01
- **Status:** `Approved`
- **Context:** Profile (`S27`) and Account Security (`S28`) form the final two surfaces of the Account & Onboarding flow and required genuinely distinct, non-repetitive living innovations honoring OurChapter's Nostalgic Dreamscape without compromising operational clarity or security trust.
- **Decision:** Implement **The Living Celestial Timepiece** (`CelestialTimepiece` on `/app/settings/profile` — live SVG sky dome shifting dawn/day/dusk/night and orbital sun/moon position from the user's selected IANA timezone, live clock, author signature, lit mail star, and post-save sheen) and **The Living Concentric Vault Lock** (`SecurityVaultLock` on `/app/settings/security` — 3 concentric SVG rings bound live to real active device orbs with hover/focus sync, 2FA lock state, security signals core, Quick-Jump Vault Rail, luminous local QR frame, and Golden Vault Plate for one-time recovery codes), plus upgraded `SettingsNav`.
- **Rationale:** Gives each account surface a memorable, functional living metaphor tied 100% to real server/account data with zero new dependencies, zero external QR requests, and `0` `@axe` WCAG 2.2 AA violations.
- **Alternatives Considered:** Static signature card + static shield banner (rejected after PO requested distinct per-task innovation).
- **Scope:** `src/app/features/settings/{settings-nav.ts,celestial-timepiece.*,profile-settings.page.*,security-vault-lock.*,security-settings.page.*}`, `public/i18n/{ar,en}/settings.json`, `tests/e2e/phase01.spec.ts`.
- **Impact:** Completes the full Phase 01 Account, Onboarding, Invite, Profile, and Security flow cohesively without disturbing legacy Workspace/Space settings scope.
- **Approval Source:** Product Owner collaborative design review & explicit execution approval on `2027-01-01`.
- **Related References:** [04-PROFILE-AND-SECURITY-EXPERIENCE.md](./experiences/04-PROFILE-AND-SECURITY-EXPERIENCE.md), `DD-009`, `DD-011`.
- **Superseded Decision:** Supersedes Phase 01 plain `ProfileSettingsPage`, `SecuritySettingsPage`, and `SettingsNav` presentation.

### DD-015 — Workspace Sanctuary Shell & Living Memory Sanctuary Home Experience (`OC-DESIGN-006`)
- **Date:** 2027-01-01
- **Status:** `Approved`
- **Context:** Authenticated couple screens (`/app/home`, `/app/settings/profile`, `/app/settings/security`) previously sat inside the legacy Phase 0–05 brown/beige `NavigationFrame` sidebar/header, and `S09 /app/home` rendered as a flat SaaS dashboard dominated by 7 uniform KPI boxes, redundant shortcut pills, identical card grids, and an obsolete Phase 01 `phase-note` banner.
- **Decision:** Upgrade `WorkspaceShell` (`NavigationFrame` for non-admin workspaces + `NotificationBell`) into the **Velvet Midnight Indigo Sanctuary Shell** (with Lucide route icons, luminous active indicator, couple portrait chip, frosted glass top bar, mobile floating dock, and animated unread bell while leaving `[admin]="true"` isolated), transform `S09 /app/home` into **The Living Memory Sanctuary** (`SanctuaryHero` with time-of-day atmosphere, couple-color halo, candlelight sheen, Dual-Orbit Couple Crest, self-drawing Milestone Thread; Living Signals Strip with animated Wax-Seal Capsule Beacon; `LivingMemoryWall` interactive spotlight gallery; `JourneyConstellation` self-drawing SVG arc with star-to-stat coupling and On This Day Time-Echoes; `CategoryFolios`; and `TactileBookshelf` 3D standing volumes), and remove the obsolete `phase-note` banner.
- **Rationale:** Gives `/app/home` a unique, deeply alive daily sanctuary identity grounded 100% in real couple data while unifying the authenticated Workspace shell with `OC-DESIGN-002`–`005`, adding `0` new dependencies and `0 B` to the initial main bundle.
- **Alternatives Considered:** Concept B (*Editorial Chronicle Broadsheet*, rejected as too static); Concept C (*Twilight Memory Desk*, rejected for daily eye fatigue and narrow-viewport reflow risks); keeping legacy brown/beige `NavigationFrame` (rejected as causing visual jarring across `/app/*`).
- **Scope:** `src/app/layouts/{access.ts,identity.ts,navigation-frame.*,notification-bell.ts,workspace-shell/workspace-layout.ts}`, `src/app/features/workspace/*`, `public/i18n/{ar,en}/workspace.json`, `tests/e2e/phase01.spec.ts`.
- **Impact:** Unifies authenticated Workspace navigation and completes `S09 /app/home` with full `ADR 003`, WCAG 2.2 AA, reduced-motion, and E2E selector compatibility without altering Admin Portal or backend contracts.
- **Approval Source:** Product Owner collaborative concept & living-motion review and explicit execution authorization on `2027-01-01`.
- **Related References:** [05-WORKSPACE-HOME-EXPERIENCE.md](./experiences/05-WORKSPACE-HOME-EXPERIENCE.md), `DD-009`, `DD-011`, `DD-R01`.
- **Superseded Decision:** Supersedes Phase 01 plain `DashboardPage` and legacy brown/beige Workspace `NavigationFrame` presentation.

### DD-016 — Full-Twilight Sanctuary Upgrade (`S09 /app/home`), Living Space Settings Atelier (`S29 /app/settings/space`) & Velvet Canopy Header v2 (`OC-DESIGN-007`)
- **Date:** 2027-01-01
- **Status:** `Approved` *(Product Owner reviewed visual concept previews of Full-Twilight Home, Living Space Settings Atelier, and Velvet Canopy Header v2 and explicitly authorized full implementation on `2027-01-01`)*
- **Context:** Following PR #15 (`OC-DESIGN-006`), the Product Owner reviewed `/app/home` and `/app/settings/space` and noted that (1) large white page areas and plain white cards made both pages feel static/primitive rather than emotionally immersive and alive, (2) the workspace top header felt primitive with raw uppercase email fallback (`LOAISABER5932@GMAIL.COM`) and lacked expressive identity icons, and (3) every content block needed a bespoke animated identity icon plus richer bi-directional (`↓` / `↑`) scroll choreography.
- **Decision:** Introduce route-scoped opt-in Full-Twilight Midnight Indigo canvas & **Velvet Canopy Header v2** (with Couple Portrait Medallion + Chapter Trail, quick `✦ Create memory` link, unified Glass Instrument Dock, compact lowercase handle/monogram trigger + Velvet Identity Popover with tinted glass icon wells and full lowercase email, and live Scroll Comet Filament) for `/app/home` and `/app/settings/space` while preserving light-surface contrast for un-refactored routes; upgrade `S09 /app/home` to full smoked-glass Twilight with photo-reactive Ambilight, bespoke animated SVG identity emblems on every block, and bi-directional scroll choreography; redesign `S29 /app/settings/space` as **The Living Sanctuary Atelier** (Ambilight Portrait Stage, Luminous Milestone Constellation Ribbon, Illuminated Manuscript with typing-reactive Fountain Nib emblem, Twilight Light Prism & 3D Color Orbs emitting a Color Aurora Wave, dark-glass `409 Conflict` diff card, Wax-Seal Save Bar, and removing the legacy `#725448` brown fallback); and fix the `phase01.spec.ts` `oc-notice` success selector race.
- **Rationale:** Delivers deep emotional immersion, tactile liveness, and unique brand craft across both core daily couple spaces while respecting `ADR 003`, `angular.json` budgets (`0 B` initial bundle growth, `0` new deps), WCAG 2.2 AA contrast on all routes, and `prefers-reduced-motion: reduce`.
- **Alternatives Considered:** Keeping white cards on light canvas (rejected by PO as primitive/static); v1 5-pill twilight header displaying raw email string in the top bar (refined per PO feedback into Canopy Header v2); forcing dark canvas globally across legacy light-styled pages (rejected to prevent WCAG contrast regressions on un-refactored routes).
- **Scope:** `src/app/layouts/{access.ts,identity.ts,navigation-frame.*,notification-bell.ts,workspace-shell/*}`, `src/app/shared/{forms/fields.ts,ui/menu.ts}`, `src/app/features/workspace/*`, `src/app/features/settings/*`, `public/i18n/{ar,en}/{workspace,settings}.json`, `tests/e2e/phase01.spec.ts`.
- **Impact:** Completes Phase 01 Mode A coverage (`S29 /app/settings/space`), elevates `S09 /app/home` and `WorkspaceShell` Header to full Twilight liveness, and resolves the sole CI flake from PR #15.
- **Approval Source:** Product Owner visual preview review and explicit implementation authorization on `2027-01-01`.
- **Related References:** [06-SPACE-SETTINGS-EXPERIENCE.md](./experiences/06-SPACE-SETTINGS-EXPERIENCE.md), [05-WORKSPACE-HOME-EXPERIENCE.md](./experiences/05-WORKSPACE-HOME-EXPERIENCE.md), `DD-009`, `DD-011`, `DD-015`, `DD-R01`, `DD-P03`.
- **Superseded Decision:** Supersedes Phase 01 plain `SpaceSettingsPage` and extends `DD-015` Workspace Header & Home surface direction.

### DD-017 — Permanent Constitutional Rule: Slow Calligraphic Text Writing & Bi-Directional Enter/Exit Scroll Choreography
- **Date:** 2027-01-01
- **Status:** `Approved` *(Explicitly mandated by Product Owner during live review of `OC-DESIGN-007` as a permanent rule across all redesigned Mode A experiences and future pages)*
- **Context:** Live review of `/app/home` and `PartnerInvitationPanel` revealed that fast text transitions (`760ms`) and un-gated off-screen animations left below-the-fold sections feeling static on arrival, and scrolling sections away lacked graceful departure motion.
- **Decision:** Codify as a permanent OurChapter design law (implemented across `LivingText`, `ScrollAwaken`, global `utilities.scss`, `.agents/rules/ourchapter-ui-experience-guardrails.md`, `05-MOTION-DESIGN-SYSTEM.md`, `06-LIVING-TYPOGRAPHY.md`, and applied across Landing `/`, Auth `/auth/*`, Onboarding `/onboarding`, Profile `/app/settings/profile`, Security `/app/settings/security`, Home `/app/home`, Space Settings `/app/settings/space`, and `PartnerInvitationPanel`):
  1. Expressive headings, whispers, and narrative descriptions unfold slowly (`1250ms–1850ms`) using Arabic-safe `<oc-living-text>` calligraphic ink-brush writing (with moving golden pen-tip spark) or masked blur-to-focus curtain reveals so users genuinely enjoy watching words appear.
  2. Below-the-fold sections wait via `[ocScrollAwaken]` until scrolled into view and re-awaken smoothly on both scroll down (`↓`) and scroll up (`↑`).
  3. Sections leaving the viewport exit with professional receding depth motion (`is-departing-top` / `is-departing-bottom`) without dropping resting opacity below `1` (WCAG 2.2 AA safe) and with complete `prefers-reduced-motion: reduce` parity.
  4. Normalize invited partner email presentation in `PartnerInvitationPanel` to lowercase inside `<bdi dir="ltr">`.
- **Rationale:** Establishes OurChapter's signature emotional bond ("watching your story being written live") consistently across the entire redesigned product journey.
- **Alternatives Considered:** Fast 300–500ms fades (rejected by PO as too fast to feel emotionally written); per-character Arabic DOM splitting (prohibited by Arabic shaping constitution); opacity-0 scroll hiding (rejected to preserve `@axe` WCAG 2.2 AA contrast at every frame).
- **Scope:** `src/app/shared/typography/living-text.ts`, `src/app/shared/motion/scroll-awaken.ts`, `src/styles/utilities.scss`, `.agents/rules/ourchapter-ui-experience-guardrails.md`, `docs/design/{05,06,13}`, and all redesigned Mode A surfaces (`Landing`, `Auth`, `Onboarding`, `Invitations`, `Profile`, `Security`, `Home`, `Space Settings`).
- **Impact:** Unifies slow calligraphic text writing and Enter + Exit scroll choreography globally as a permanent workspace standard with `0` new dependencies.
- **Approval Source:** Product Owner explicit direction on `2027-01-01` ("عايز الموشن ميبقاش سريع يبقى ال user مستمتع وهو بيتكتب كده... الجزء اللى هيختفى برضه هيختفى ب Motion احترافى... طبقها فى كله وخليه قاعدة من ضمن قواعدنا").
- **Related References:** [05-MOTION-DESIGN-SYSTEM.md](./05-MOTION-DESIGN-SYSTEM.md), [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md), `DD-015`, `DD-016`, `DD-P03`.
- **Superseded Decision:** Extends `DD-015` and `DD-016` motion architecture into a permanent global rule.

### DD-018 — Phase 02 Full-Twilight Living Trio: Memories Gallery (`S10`), Illuminated Archive Categories (`S13`), & Luminous Darkroom Media (`S14`) (`OC-DESIGN-008`)
- **Date:** 2027-01-01
- **Status:** `Approved` *(Product Owner explicitly authorized end-to-end Mode A implementation across `/app/memories`, `/app/categories`, and `/app/media` on a new Pull Request from `main` on `2027-01-01`)*
- **Context:** Following PR #16 (`OC-DESIGN-007` + `DD-017`), the three primary Phase 02 workspace hubs (`/app/memories`, `/app/categories`, `/app/media`) remained on legacy Phase 02/03 stark white panels and raw controls without bespoke animated emblems, distinct per-page emotional metaphors, or slow calligraphic Enter/Exit scroll choreography.
- **Decision:** Extend route-scoped Full-Twilight canvas (`WorkspaceLayout.twilight`) strictly to exact paths `/app/memories`, `/app/categories`, and `/app/media` (leaving un-refactored sub-routes like `/app/memories/new` and `/app/memories/:id` cleanly light), harmonize twilight interactive chip/button contrast in `src/styles/themes.scss` without altering light pages, and craft three distinct living experiences under `DD-016` + `DD-017`:
  1. **`S10 /app/memories` (*The Living Memory Gallery & Luminous Chronicle*):** `MemoryEmblem` (6 bespoke animated SVGs), `MemoryGalleryCard` (photo-reactive Ambilight glow, glass specular sweep, floating pills, twilight social reactions), glowing 4-lens visual view switcher synced to `memories-view`, Luminous Vertical Timeline constellation thread, velvet `AutomaticReader`, and smoked-glass `ExploreFilters`, `BulkPanel`, `TagsManagerComponent`, and `MemoryRecoveryPanelComponent`.
  2. **`S13 /app/categories` (*The Illuminated Archive & Living Folios*):** `ArchiveEmblem` (4 bespoke animated SVGs), `CategoryFolioCard` (sculpted color-lit top folio tab, live custom-color ambient aura, auto-contrasting glowing icon medallion, magnetic drag/button reorder handles), Live Miniature Folio Preview inside `CategoryFormDialogComponent`, and smoked-glass `CategoryDeleteDialogComponent` & `CategoryRecoveryPanelComponent`.
  3. **`S14 /app/media` (*The Luminous Darkroom & Keepsake Vault*):** `DarkroomEmblem` (5 bespoke animated SVGs), darkroom contact-sheet grid with scrim-backed badges, floating luminous selection tray, rising light-beam `UploadCenterComponent`, live acoustic soundwave `VoiceRecorderComponent`, and smoked-glass viewer/details/grouping/delete/recovery studios.
- **Rationale:** Gives every Phase 02 daily workspace surface its own memorable emotional craft and animated symbolic identity while keeping `0` new dependencies, `0 B` initial bundle bloat, 100% API/privacy/test-selector parity, and `0` `@axe` WCAG 2.2 AA violations.
- **Alternatives Considered:** Applying one generic dark-grid skin to all three pages (rejected — violates per-page creative distinction mandate); enabling `.twilight` via `.startsWith('/app/memories')` (rejected — would break light contrast on un-refactored `/app/memories/new` and `/app/memories/:id`).
- **Scope:** `src/app/layouts/{workspace-shell/workspace-layout.ts,navigation-frame.scss}`, `src/styles/themes.scss`, `src/app/shared/ui/modal.ts`, `src/app/features/memories/*`, `src/app/features/categories/*`, `src/app/features/media/*`, `public/i18n/{ar,en}/{memories,categories,media}.json`, `tests/e2e/{phase03,media}.spec.ts`, `docs/design/experiences/07-MEMORIES-CATEGORIES-MEDIA-EXPERIENCE.md`.
- **Impact:** Upgrades the entire core Phase 02 couple workspace trio to Full-Twilight living craftsmanship with zero regressions on Phase 01, Studio/Books, or Admin surfaces.
- **Approval Source:** Product Owner explicit end-to-end authorization on `2027-01-01` ("الذكريات / الفئات / مكتبة الوسائط... عايزك تعمل 3 صفح بنفس الطريقة اللى اتفقنا عليها... خلصهم واعمل Pull request جديد").
- **Related References:** [07-MEMORIES-CATEGORIES-MEDIA-EXPERIENCE.md](./experiences/07-MEMORIES-CATEGORIES-MEDIA-EXPERIENCE.md), `DD-009`, `DD-011`, `DD-016`, `DD-017`, `DD-P03`.
- **Superseded Decision:** Supersedes legacy Phase 02/03 flat white presentation of `MemoriesListPage`, `CategoriesPage`, and `MediaLibraryPage`.

### DD-019 — Seven-Page Full-Twilight Sanctuary Wave: Library (`S15`), Journey (`S23`), Notifications (`S24`), Time Capsules (`S22`), Recovery (`S25`), & Full-Twilight Profile/Security (`S27`/`S28`) (`OC-DESIGN-009`)
- **Date:** 2027-01-01
- **Status:** `Approved` *(Product Owner explicitly authorized end-to-end redesign, distinct per-page creative metaphors and bespoke animated SVG icons, bi-directional scroll choreography, implementation, and new Pull Request on `2027-01-01`)*
- **Context:** After PR #17 (`OC-DESIGN-008`), five primary workspace navigation hubs (`/app/books`, `/app/journey`, `/app/notifications`, `/app/capsules`, `/app/recovery`) remained on legacy Phase 04/05 light/brown templates, while `/app/settings/profile` and `/app/settings/security` stayed on pre-`DD-016` light cards without full `DD-017` coverage or block emblems, and the mobile navigation drawer opened light over Twilight pages.
- **Decision:** Extend route-scoped Full-Twilight (`WorkspaceLayout.twilight`) to `/app/books` (now seated inside the full Velvet Sanctuary Sidebar while `/app/books/*` sub-routes keep `topBarOnly`), `/app/journey`, `/app/notifications`, `/app/capsules*`, `/app/recovery`, `/app/settings/profile`, and `/app/settings/security`; add Full-Twilight mobile drawer theming (`.twilight-drawer`) and Twilight switch/select polish (`themes.scss`); and craft seven distinct living experiences with dedicated bespoke animated SVG emblem systems (`LibraryEmblem`, `JourneyEmblem`, `NotificationsEmblem`, `CapsulesEmblem`, `RecoveryEmblem`, `ProfileEmblem`, `SecurityEmblem`), slow calligraphic `<oc-living-text>`, bi-directional `[ocScrollAwaken]` Enter/Exit choreography (`DD-017`), and `ToastService` confirmations.
- **Rationale:** Completes Full-Twilight visual, emotional, and motion continuity across all 12 primary workspace navigation tabs while preserving 100% of API/security/privacy/accessibility contracts, zero new dependencies, and zero regressions on un-refactored sub-routes.
- **Alternatives Considered:** Reusing one uniform Twilight grid across all 7 pages (rejected — violates per-page creative identity mandate); leaving Profile/Security light (rejected — caused jarring light/dark flash inside `SettingsNav`).
- **Scope:** `src/app/layouts/{workspace-shell/workspace-layout.ts,navigation-frame.ts,navigation-frame.scss}`, `src/styles/{themes.scss,_books.scss}`, `src/app/features/books/{library.*,library-emblem.ts}`, `src/app/features/journey/{journey.*,journey-emblem.ts,notifications.*,notification-settings.ts,notifications-emblem.ts,capsules.*,capsules-emblem.ts}`, `src/app/features/memories/{recovery.*,recovery-emblem.ts}`, `src/app/features/settings/{profile-settings.page.*,profile-emblem.ts,security-settings.page.*,security-emblem.ts}`, `public/i18n/{ar,en}/{books,memories,settings}.json`, `tests/e2e/{phase01,phase03}.spec.ts`, `docs/design/{00-DESIGN-INDEX.md,13-DESIGN-DECISION-LOG.md,experiences/*}`.
- **Impact:** Unifies all 12 primary couple workspace screens under Nostalgic Dreamscape Full-Twilight with zero bundle bloat or external libraries.
- **Approval Source:** Product Owner explicit authorization on `2027-01-01` ("redesign this pages... each page has it's own creativirt thinking and it's own icone... motion througn scrol up and down... implement this pages and push the changes into a new pull request").
- **Related References:** [08-LIBRARY-JOURNEY-INBOX-CAPSULES-RECOVERY-SETTINGS-EXPERIENCE.md](./experiences/08-LIBRARY-JOURNEY-INBOX-CAPSULES-RECOVERY-SETTINGS-EXPERIENCE.md), `DD-009`, `DD-011`, `DD-014`, `DD-016`, `DD-017`, `DD-018`.
- **Superseded Decision:** Supersedes legacy Phase 04/05 presentation of `Library`, `JourneyPage`, `NotificationsPage`, `CapsulesPage`, `RecoveryPage`, and extends `DD-014` (`ProfileSettingsPage` & `SecuritySettingsPage`) to Full-Twilight with complete `DD-017` block emblems.

### DD-020 — Complete Couple Sanctuary Unification: Memory Composer/Detail (`S11`/`S12`), Linked Book, Books Ecosystem (`S15b`–`S19`, `S26`), & QR Scan (`S21`) (`OC-DESIGN-010`)
- **Date:** 2027-01-01
- **Status:** `Approved` *(Product Owner explicitly authorized completing all remaining couple pages on the same Pull Request #18 on `2027-01-01`: "كمل يلا كله كامل على نفس pr")*
- **Context:** After `OC-DESIGN-009` (`DD-019`), all 12 primary navigation tabs ran in Full-Twilight, while secondary couple workflows (`/app/memories/new`, `/app/memories/:id`, `/app/journey/linked-book/:id`, `/app/books/*`, and `/qr/:id`) remained on legacy Phase 02–05 light/warm-brown themes.
- **Decision:** Unify `WorkspaceLayout.twilight = computed(() => true)` across 100% of `/app/*` couple routes (keeping `/admin/*` strictly untouched in `AdminLayout`), upgrade global `.bookspace` tokens in `src/styles/_books.scss` from legacy brown (`#794b36`) to approved Nostalgic Dreamscape Midnight Indigo + Deep Indigo (`#4f46e5`) while preserving `--bk-paper: #fff5e3` for physical book canvas fidelity (`ADR 009`), and deliver bespoke animated SVG emblem systems (`MemoryCraftEmblem`, `BookWorldEmblem`), slow calligraphic `<oc-living-text>`, and `[ocScrollAwaken]` choreography across `S11`, `S12` + `Discussion`, `LinkedBookPage`, `S15b` Details, `S16` Wizard, `S17` Studio (`QrDesigner`, `Scene`), `S18` Reader (`Player`), `S19` Export, `S21` QR Scan, and `S26` Versions.
- **Rationale:** Eliminates every remaining light/brown flash across the entire couple journey while preserving 100% of `ADR 003`, `ADR 008`, `ADR 009`, WCAG 2.2 AA, RTL/LTR parity, and bundle/style budgets.
- **Alternatives Considered:** Leaving Studio/Reader/Export in legacy brown-sepia (rejected — contradicted `DD-R01` and Product Owner's explicit instruction to finish all remaining pages on PR #18).
- **Scope:** `src/app/layouts/workspace-shell/workspace-layout.ts`, `src/styles/_books.scss`, `src/app/features/memories/{memory-craft-emblem.ts,memory-composer.page.*,memory-detail.page.*,discussion.ts}`, `src/app/features/journey/linked-book.page.ts`, `src/app/features/books/{book-world-emblem.ts,details.ts,wizard.*,versions.ts,print.ts,reader.ts,studio.*,scene.ts,qr.ts,player.ts,scan.routes.ts}`, `public/i18n/{ar,en}/{memories,books}.json`, `tests/e2e/{phase03,phase05}.spec.ts`, `docs/design/{00-DESIGN-INDEX.md,13-DESIGN-DECISION-LOG.md,experiences/*}`.
- **Impact:** 100% of authenticated couple-facing surfaces now share a cohesive, expressive Full-Twilight Nostalgic Dreamscape identity with zero new npm dependencies.
- **Approval Source:** Product Owner explicit authorization on `2027-01-01` ("كمل يلا كله كامل على نفس pr").
- **Related References:** [09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md](./experiences/09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md), `DD-009`, `DD-011`, `DD-016`, `DD-017`, `DD-018`, `DD-019`, `DD-R01`.
- **Superseded Decision:** Supersedes legacy brown `.bookspace` chrome (`#794b36`/`#faf7f2`) and legacy Phase 02–05 light presentation of `S11`, `S12`, Linked Book, `S15b`–`S19`, `S21`, and `S26`.

### DD-021 — Living Flippable Memory Books, Uncropped Photography, Canva-Simple Studio Handles & Visual Font Picker, Universal Touch Swipe, & Proactive In-Memory Session Refresh (`OC-DESIGN-011`)
- **Date:** 2027-01-02
- **Status:** `Approved` *(Product Owner reviewed live screens, discussed each defect, approved the 6-part UX plan + universal mobile book swipe, and explicitly authorized execution on PR #18 on `2027-01-02`: "يلا ابدا التنفيذ على نفس ال pr")*
- **Context:** Live review of `OC-DESIGN-010` uncovered six high-impact user experience defects: (1) gallery & detail photos appeared cropped/soft (`small` variant + `object-fit: cover`), (2) `MemoryGalleryCard`, `MemoryDetailPage`, and `MemoryComposerPage` felt like flat vertical dark boxes rather than emotional flippable books, (3) mobile touch users lacked natural horizontal swipe page-turning across books, (4) Book Studio (`S17`) suffered Chromium Grid/Flex label overlap in `.tools`, cramped dual panels on `1280–1366px` laptops, missing direct mouse/touch resize & rotate handles, italic Arabic clipping, and a plain text dropdown showing only 2 fonts instead of a visual font picker, and (5) `SessionCoordinator` let the 10-minute access token lapse silently in memory so the first mutation after ~10 minutes idle forced re-login.
- **Decision:** Execute six cohesive upgrades strictly within `ADR 003` and `ADR 009`:
  1. **Proactive In-Memory Session Refresh (`SessionCoordinator`):** Track `expiresAt` strictly in RAM (zero browser storage, zero blind mutation replay), schedule silent refresh ~90s before access expiry (clamped safely to 32-bit timers), and refresh on tab visibility return when within lead window.
  2. **Universal RTL/LTR Book Touch Swipe (`[ocBookSwipe]`):** Add a shared horizontal touch-swipe directive across `MemoryDetailPage`, `MemoryComposerPage`, `AutomaticReader`, `LinkedBookPage`, and `LivingBookShell` (alongside Previous/Next buttons).
  3. **Velvet Keepsake Book Folio Memory Card (`S10`):** Upgrade gallery previews to `'preview'`, render photos 100% uncropped (`object-fit: contain`) over blurred photo-reactive Ambilight, add hardcover velvet spine/page-edge/silk-ribbon craft, and quiet compact social controls.
  4. **Warm-Paper Flippable Living Book Memory Detail (`S12`):** Open 2-page Warm Illuminated Ivory Paper book inside Twilight with `<oc-page-curl-overlay>`, real inner spine gutter margins (`padding-inline-end`/`padding-inline-start`), centered editorial chapter masthead + lined story sheet aligned to baseline rules, outer folio numbers, breathing corner page-turn, silk chapter tabs, `[ocBookSwipe]`, 100% uncropped mounted photos with filmstrip switcher, vintage keepsake tickets for links, and ruled-paper margin notes.
  5. **4-Page Flippable Living Authoring Book (`S11`):** Transform the 6-box vertical form into 4 flippable warm-paper spreads with inner spine gutter margins, Live Velvet Cover Preview, completion-checked silk tabs, `'preview'` uncropped photo album, readiness seal, and auto-flip to missing required page on submit.
  6. **Canva-Simple Book Studio (`S17`) & Unified Twilight Pop-Up Dialog System (`DialogService` / `<oc-dialog-host>`):** Fix `.bookspace label` / `.tools` Chromium overlap (`display: grid` on labels + flex column `.tools`), switch `wide` breakpoint to `>= 1440px` for single-panel laptop focus + larger paper scale (`0.0058`), add 8 on-canvas resize handles + top `↻` rotate handle + live measurement pill + proportional text corner scaling + double-click text edit, add a Microsoft Word-style visual font picker across all 3 backend-allowed families (`serif` → Amiri/Lora, `sans-serif` → Tajawal/Inter, `monospace`) with italic Arabic padding fix (`0.45cqw`), add a contextual quick action toolbar above the canvas, collapse advanced effects and rounded numeric coordinates into `<details class="studio-accordion">`, and replace all 21 raw browser `window.prompt()` / `window.confirm()` dialogs across Books, Memories, Journey, Capsules, Notifications, and Recovery with an accessible, `ADR 003`-safe Twilight modal host (`oc-dialog-host`) cleared automatically on `Lifecycle` teardown.
- **Rationale:** Transforms OurChapter's daily memory and book surfaces from technical forms into deeply tactile, intuitive keepsakes while respecting `ADR 003`, `ADR 009`, backend `Canvas.cs` font allow-list (`read-only`), WCAG 2.2 AA, and zero new npm dependencies.
- **Alternatives Considered:** Keeping `object-fit: cover` (rejected — destroys portrait/full-scene memories); sending unvalidated font names to backend `Canvas.cs` (rejected — backend is read-only and strictly validates `sans-serif | serif | monospace`, disclosed honestly to PO); storing refresh tokens in `localStorage` (prohibited by `ADR 003`).
- **Scope:** `src/app/core/auth/session.{ts,spec.ts}`, `src/app/shared/motion/book-swipe.ts`, `src/app/features/auth/living-book-shell.ts`, `src/app/features/journey/linked-book.page.ts`, `src/app/features/memories/{memories-list.page.ts,memory-gallery-card.*,discussion.ts,reader.ts,memory-detail.page.*,memory-composer.page.*}`, `src/styles/_books.scss`, `src/app/features/books/{scene.ts,studio.*}`, `public/i18n/{ar,en}/{memories,books}.json`, `tests/e2e/{phase03,phase05}.spec.ts`.
- **Impact:** Resolves all six Product Owner live-review UX & emotional-craft defects on PR #18 with zero backend edits and zero new dependencies.
- **Approval Source:** Product Owner explicit discussion & execution authorization on `2027-01-02` ("يلا ابدا التنفيذ على نفس ال pr").
- **Related References:** [09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md](./experiences/09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md), `DD-017`, `DD-018`, `DD-020`, `ADR 003`, `ADR 009`.
- **Superseded Decision:** Refines `DD-018` (`MemoryGalleryCard`) and `DD-020` (`S11`, `S12`, `S17` Studio).

### DD-022 — Book Finalize Entry Point, Hardened PDF Export & Full Page-by-Page UX Audit Polish (`OC-DESIGN-012`)
- **Date:** 2027-01-02
- **Status:** `Approved` *(Product Owner explicitly authorized adding direct Book Details Review & Finalize UX, verifying PDF export end-to-end, auditing every page for UX friction, and opening a new Pull Request on `2027-01-02`)*
- **Context:** After merging PR #18, live inspection of `/app/books/:id` showed couples had no direct button or status cue explaining how to review and finalize a draft book, and a systematic page-by-page UX audit uncovered concrete friction across PDF export (`print.ts`), export notifications (`notifications.page.ts`), Library empty state (`library.ts`), Version comparison (`versions.ts`), Capsules composition (`capsules.page.ts`), and Recovery empty bulk bar (`bulk.ts`).
- **Decision:** Implement targeted Mode B UX and reliability refinements on a new PR from `main`:
  1. **Book Details (`S15b`) → Studio (`S17`) Direct Review & Finalize:** Add a clear `books.reviewAndFinalize` action button on draft Book Details (opening Studio directly on the 3-check Review panel via `{ openReview: true }`), a Draft/Finalized helper cue, directional back pill, and finalize/reopen toast confirmations.
  2. **Hardened Book PDF Export (`S19 /app/books/:id/export`):** Support parameterized `application/pdf; charset=...` and `%PDF-` magic header validation for proxy/IIS compatibility, append `<a download>` to `document.body` with sanitized book-title filename (`<Title>.pdf`), add `downloading` busy state + backend print `warning` display + draft/empty-pages hints, and restrict `revoked` state transition strictly to HTTP `404`/`410`.
  3. **Export Notifications (`S24`), Library (`S15`), Versions (`S26`), Wizard (`S16`), Capsules (`S22`), & Bulk (`S25`):** Enable direct authorized PDF/ZIP download when opening `export` notifications, disable *Mark all read* when nothing is unread, show a welcoming Create Book CTA on truly empty libraries, add a `count / 2` comparison guidance prompt on Versions, add a Book Details link on Wizard completion, remove the redundant self-link and add future-only `[min]` date constraint + column subheadings on Capsules, and hide the inactive bulk actions bar when no items are selectable.
- **Rationale:** Removes real user confusion and production edge-case failures across the full end-to-end couple workflow with zero backend changes and zero new dependencies.
- **Alternatives Considered:** Moving finalization completely outside Studio (rejected — Studio hosts the authoritative 3-check quality verification & canvas context before locking an edition).
- **Scope:** `src/app/features/books/{details.ts,studio.ts,print.ts,print.spec.ts,library.ts,versions.ts,wizard.html}`, `src/app/features/journey/{capsules.page.ts,notifications.page.ts}`, `src/app/features/memories/{bulk.ts,memory-detail.page.scss,memory-composer.page.scss}`, `public/i18n/{ar,en}/books.json`, `tests/e2e/phase05.spec.ts`.
- **Impact:** Completes clear draft-to-edition and PDF export discovery, resolves export-notification dead-end, and smooths rough UX edges across the entire couple journey.
- **Approval Source:** Product Owner explicit direction on `2027-01-02` ("ضيفها فى pr جديدة خالص وظبط ال ux بتاعها بعديها امسك صفحة صفحة اعمل عليها test... اتاكد ان pdf بيحصله اصدار... يلا نفذ").
- **Related References:** [09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md](./experiences/09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md), `DD-020`, `DD-021`, `ADR 003`, `ADR 009`.
- **Superseded Decision:** Refines `DD-019`, `DD-020`, and `DD-021` UX ergonomics.

---

## 3. Rejected Decisions

### DD-R01 — Generic Brown-and-Beige / Vintage Sepia Palette Direction
- **Date:** 2026-12-31
- **Status:** `Rejected` *(for all future Nostalgic Dreamscape redesigns; existing runtime `src/styles/tokens.scss` remains active pre-redesign baseline until `DD-P01` is approved)*
- **Context:** Nostalgia is frequently misinterpreted as sepia filters, brown-and-beige palettes, and faux-antique clichés.
- **Decision:** Explicitly reject the generic brown-and-beige aesthetic and sepia/vintage visual clichés for OurChapter's future visual identity.
- **Rationale:** OurChapter targets **Modern Nostalgia** — contemporary clarity, refined emotional depth, and clean compatibility with real-world photography.
- **Alternatives Considered:** Extending the existing Phase 0–05 warm brown/paper palette (`#725448` / `#FAF7F2`) into future redesigns.
- **Scope:** All future color system proposals and page redesigns.
- **Impact:** Future visual token work (`DD-P01`) must explore refined contemporary nostalgic palettes. Existing `src/styles/tokens.scss` is **not** modified in `OC-DESIGN-001`.
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§6.4, §8.2).
- **Related References:** [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md), [04-VISUAL-DESIGN-SYSTEM.md](./04-VISUAL-DESIGN-SYSTEM.md), `CONFLICT-02`, `DD-P01`.
- **Superseded Decision:** N/A.

### DD-R02 — Manipulative Retention Mechanics
- **Date:** 2026-12-31
- **Status:** `Rejected`
- **Context:** Consumer apps commonly employ streaks, urgency nudges, and guilt prompts to drive short-term DAU.
- **Decision:** Permanently reject streaks, artificial urgency, guilt-based copy, forced engagement animations, dark patterns, and unsolicited notifications.
- **Rationale:** Contradicts OurChapter's mission as an authentic, calm emotional sanctuary for couples.
- **Alternatives Considered:** Soft gamification badges (rejected as outside approved scope and misaligned with emotional trust).
- **Scope:** Global product & UI design.
- **Impact:** Enforced as anti-pattern `AP-25` in [12-DESIGN-ANTI-PATTERNS.md](./12-DESIGN-ANTI-PATTERNS.md).
- **Approval Source:** Product Owner `OC-DESIGN-001` Task Specification (§4, §6.10).
- **Related References:** [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md), [12-DESIGN-ANTI-PATTERNS.md](./12-DESIGN-ANTI-PATTERNS.md).
- **Superseded Decision:** N/A.

### DD-R03 — Legacy Deprecated Antigravity Workflow Files (`.agents/workflows/*.md`)
- **Date:** 2026-12-31
- **Status:** `Rejected` *(technical platform verification during `OC-DESIGN-001`)*
- **Context:** Task `OC-DESIGN-001` (§16) requires establishing persistent Antigravity reusable workflows using verified currently supported mechanisms without introducing deprecated or unsupported config formats.
- **Decision:** Reject legacy single-file `.agents/workflows/*.md` workflows in favor of Antigravity's verified modern **Workspace Skills** mechanism (`.agents/skills/<name>/SKILL.md`).
- **Rationale:** Verified directly against Antigravity's built-in `migrate-workflows` and `agy-customizations` specifications: `.agents/workflows/*.md` is officially deprecated, whereas `.agents/skills/<name>/SKILL.md` provides slash-command invocation (`/<name>`), progressive semantic discovery, and multi-file capabilities.
- **Alternatives Considered:** Creating deprecated `.agents/workflows/*.md` files (rejected to avoid immediate technical deprecation); omitting reusable workflows (rejected as violating §16).
- **Scope:** Persistent Antigravity workspace configuration.
- **Impact:** All 7 reusable design workflows live under `.agents/skills/oc-*/SKILL.md` (see `DD-PR01`).
- **Approval Source:** Verified platform capability during `OC-DESIGN-001` (subject to PO confirmation under `DD-PR01`).
- **Related References:** [14-AGENT-OPERATING-PROTOCOL.md](./14-AGENT-OPERATING-PROTOCOL.md), `CONFLICT-06`, `DD-PR01`.
- **Superseded Decision:** N/A.

---

## 4. Proposed Decisions (Delivered in `OC-DESIGN-001` for Product Owner Review)

### DD-PR01 — Persistent Antigravity Rules & Workspace Skills Architecture
- **Date:** 2026-12-31
- **Status:** `Proposed` *(implemented in `OC-DESIGN-001`, awaiting PO review)*
- **Context:** Documentation alone is insufficient to guarantee future AI Agents load and follow the Design Constitution.
- **Decision:** Configure a three-layer persistent setup:
  1. Updated root [AGENTS.md](../../AGENTS.md) preserving all existing engineering rules intact while adding concise design constitution entry pointers (verified live-loaded in Antigravity + cross-agent compatible).
  2. Two concise workspace rules under `.agents/rules/`: `ourchapter-design-governance.md` (`trigger: always_on`) and `ourchapter-ui-experience-guardrails.md` (`trigger: model_decision`).
  3. Seven reusable Workspace Skills under `.agents/skills/`: `oc-major-experience-design`, `oc-targeted-ui-improvement`, `oc-maintenance-bug-fix`, `oc-design-review`, `oc-visual-validation`, `oc-experience-implementation`, and `oc-design-decision-log`.
- **Rationale:** Matches Antigravity's verified customization discovery paths, stays well below per-file (`24 KB`) and aggregate (`20,000` token) rules budgets, and uses progressive disclosure without duplicating `docs/design/` prose.
- **Alternatives Considered:** Putting the entire design constitution inside `AGENTS.md` (rejected — bloats context and risks hitting the 24 KB cap); using deprecated `.agents/workflows/*.md` (rejected — `DD-R03`).
- **Scope:** Repository root & `.agents/`.
- **Impact:** Gives future Antigravity sessions concise automatic rules plus `/oc-*` slash-command and semantically discoverable workflows.
- **Approval Source:** Pending Product Owner Review.
- **Related References:** [14-AGENT-OPERATING-PROTOCOL.md](./14-AGENT-OPERATING-PROTOCOL.md), [AGENTS.md](../../AGENTS.md).
- **Superseded Decision:** N/A.

### DD-PR02 — Coexistence of `docs/design/` Constitution with Existing `docs/ui-ux/` Baseline
- **Date:** 2026-12-31
- **Status:** `Proposed` *(implemented in `OC-DESIGN-001`, awaiting PO review)*
- **Context:** The repository already contains `docs/ui-ux/` (`design-system.md`, `interaction-states.md`, `screen-inventory.md`, screenshots) and `docs/adr/editorial-ui.md` documenting implemented Phase 0–05 behavior.
- **Decision:** Place the new global Design Constitution under `docs/design/` (matching §17 exactly) without deleting or overwriting `docs/ui-ux/` or `docs/adr/editorial-ui.md`. Keep `screen-inventory.md` and `interaction-states.md` authoritative for functional/API/state contracts (Tier 4), while designating `docs/ui-ux/design-system.md` and `docs/adr/editorial-ui.md` as Current Implemented Baseline (Tier 9, scheduled for superseding after `DD-P01` and `DD-P02`).
- **Rationale:** Preserves accurate documentation of current runtime code, avoids breaking existing verification links, and eliminates ambiguity via the Source-of-Truth Hierarchy in [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md).
- **Alternatives Considered:** Overwriting `docs/ui-ux/design-system.md` (rejected — violates §5 non-deletion rule and would misrepresent current code).
- **Scope:** Repository documentation organization.
- **Impact:** Clear separation between governing future design standards and existing implemented contracts.
- **Approval Source:** Pending Product Owner Review.
- **Related References:** [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md), `CONFLICT-02`.
- **Superseded Decision:** N/A.

### DD-PR03 — Authentication Candidate Visual Tokens & Self-Hosted Handwritten Fonts
- **Date:** 2026-12-31
- **Status:** `Approved` *(visually approved on 2026-12-31 and promoted to global direction via `DD-009` and `DD-010`)*
- **Context:** `OC-DESIGN-002` (§20–§21) proposes Midnight Indigo (`#292449`), Deep Indigo (`#4338CA`), Royal Violet (`#7C3AED`), and soft white paper (`#FFFFFF`) alongside handwritten fonts (`Aref Ruqaa` for Arabic, `Caveat` for English, plus existing `Amiri`) for The Opening Chapter.
- **Decision:** Scope the candidate color tokens strictly to `.oc-book-stage` (`src/styles/_auth-book.scss`) and install self-hosted `@fontsource/aref-ruqaa@6.0.0` + `@fontsource/caveat@6.0.2` (SIL OFL licenses archived in `public/licenses/`) for selective handwritten emotional copy without altering global `tokens.scss` or unrelated pages.
- **Rationale:** Achieves museum-grade Living Book craftsmanship and WCAG 2.2 AA contrast while respecting `DD-P01`/`DD-P02` boundaries until PO reviews the rendered browser experience.
- **Alternatives Considered:** Global restyling of `tokens.scss` (rejected as out of scope for `OC-DESIGN-002`); external Google Fonts CDN (prohibited by `ADR 003` CSP).
- **Scope:** Authentication experience (`.oc-book-stage`) and shared `--handwritten` / `--editorial` font stacks.
- **Impact:** Adds `~86 KB` lazy `.woff2` font assets; zero global regressions.
- **Approval Source:** Pending Product Owner Visual Review (`OC-DESIGN-002`).
- **Related References:** [01-AUTHENTICATION-EXPERIENCE.md](./experiences/01-AUTHENTICATION-EXPERIENCE.md), `DD-P01`, `DD-P02`.
- **Superseded Decision:** N/A.

---

## 5. Pending Decisions (Explicitly Deferred — NOT Approved in `OC-DESIGN-001`)

### DD-P01 — Final Emotional Color System & Palette Tokens
- **Date:** 2026-12-31
- **Status:** `Superseded` *(resolved and superseded by `DD-009` on 2026-12-31)*
- **Context:** `OC-DESIGN-001` (§8.2, §23) explicitly prohibits establishing final color tokens during this governance task.
- **Decision:** Deferred to a dedicated future visual identity/token task subject to Product Owner approval.
- **Rationale:** Requires multi-concept palette exploration, photography compatibility testing, and WCAG 2.2 AA contrast verification in light/dark contexts.
- **Alternatives Considered:** N/A (out of scope).
- **Scope:** Future `src/styles/tokens.scss`, `src/styles/themes.scss`, and superseding `docs/ui-ux/design-system.md` color table.
- **Impact:** Current runtime tokens remain unchanged until `DD-P01` is approved.
- **Approval Source:** Pending Product Owner Decision.
- **Related References:** [04-VISUAL-DESIGN-SYSTEM.md](./04-VISUAL-DESIGN-SYSTEM.md), `DD-R01`, `CONFLICT-02`.
- **Superseded Decision:** Will supersede Phase 0–05 palette in `docs/ui-ux/design-system.md` once approved.

### DD-P02 — Final Typography Pairing & Font Families
- **Date:** 2026-12-31
- **Status:** `Superseded` *(resolved and superseded by `DD-010` on 2026-12-31)*
- **Context:** `OC-DESIGN-001` (§8.3, §23) explicitly prohibits approving final font families or installing font packages during this task.
- **Decision:** Deferred to a dedicated future typography selection task covering all 11 typography roles in Arabic and English, with self-hosted license verification (`ADR 003` CSP `font-src 'self'`).
- **Rationale:** Ensures Arabic & Latin font pairing is validated together in browser across shaping, diacritics, weights, and bundle budgets.
- **Alternatives Considered:** N/A (out of scope).
- **Scope:** Future `src/styles/typography.scss`, self-hosted font packages, and superseding `docs/ui-ux/design-system.md` type choices.
- **Impact:** Existing bundled Fontsource fonts remain the active baseline until `DD-P02` is approved.
- **Approval Source:** Pending Product Owner Decision.
- **Related References:** [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md), `CONFLICT-04`.
- **Superseded Decision:** Will supersede Phase 0–05 font choices once approved.

### DD-P03 — Motion Engine Approach & Any Animation Library Selection
- **Date:** 2026-12-31
- **Status:** `Pending`
- **Context:** `OC-DESIGN-001` (§8.4, §23) prohibits approving or installing animation libraries or implementing a motion engine.
- **Decision:** Deferred; future motion work defaults to native CSS + Web Animations API + Angular primitives unless a targeted POC proves a specific external library is warranted within `angular.json` bundle budgets and `ADR 003` CSP rules.
- **Rationale:** Prevents premature dependencies and bundle bloat.
- **Alternatives Considered:** N/A (out of scope).
- **Scope:** Future shared motion primitives and Mode A signature motion.
- **Impact:** Zero new dependencies added in `OC-DESIGN-001`.
- **Approval Source:** Pending Product Owner Decision.
- **Related References:** [05-MOTION-DESIGN-SYSTEM.md](./05-MOTION-DESIGN-SYSTEM.md), `CONFLICT-04`.
- **Superseded Decision:** N/A.

### DD-P04 — Runtime Anonymous Default Language Resolution (`CONFLICT-01`)
- **Date:** 2026-12-31
- **Status:** `Superseded` *(resolved and superseded by `DD-008` in `OC-DESIGN-002`)*
- **Context:** `OC-DESIGN-001` (§6.11) states *"Arabic is the default application language. English is the secondary supported language."* However, existing [docs/adr/004-localization.md](../adr/004-localization.md) and [src/app/core/i18n/i18n.ts](../../src/app/core/i18n/i18n.ts) currently default anonymous users without a saved `oc.locale` to browser language with **English (`en`) fallback**.
- **Decision:** Pending explicit Product Owner decision on whether a future implementation task should supersede `ADR 004` to make anonymous default fallback `'ar'` (and whether browser `Accept-Language` / `navigator.language` should still override or if Arabic should be unconditional when `oc.locale` is unset).
- **Rationale:** Changing runtime locale fallback alters existing behavioral/E2E contracts and cannot be silently resolved during a documentation-only task.
- **Alternatives Considered:** (A) Fallback to `'ar'` when `oc.locale` is unset and browser isn't `'en'`; (B) Unconditional `'ar'` default unless user explicitly selects `'en'` or authenticated account profile specifies `'en'`; (C) Keep browser-language detection with `'ar'` fallback instead of `'en'`.
- **Scope:** `docs/adr/004-localization.md`, `src/app/core/i18n/i18n.ts`, and affected E2E tests in a future code task.
- **Impact:** Design work treats Arabic as first-class immediately; runtime code remains unchanged during `OC-DESIGN-001`.
- **Approval Source:** Pending Product Owner Clarification.
- **Related References:** [09-RESPONSIVE-AND-ACCESSIBILITY.md](./09-RESPONSIVE-AND-ACCESSIBILITY.md), [docs/adr/004-localization.md](../adr/004-localization.md), `CONFLICT-01`.
- **Superseded Decision:** Would supersede the fallback clause of `docs/adr/004-localization.md` if approved.

### DD-P05 — Browser Persistence Boundary for Optional Future Sound Preferences (`CONFLICT-03`)
- **Date:** 2026-12-31
- **Status:** `Pending` *(only triggered if an optional sound feature is later proposed)*
- **Context:** `ADR 003` ([docs/security/session-and-data-lifecycle.md](../security/session-and-data-lifecycle.md)) mandates that `oc.locale` is the sole persistent client-side user preference.
- **Decision:** No new audio feature or browser storage key is authorized in `OC-DESIGN-001`. Any future sound preference persistence requires explicit Product Owner + security review (in-memory session only vs. server `Preferences` vs. amending `ADR 003`).
- **Rationale:** Preserves `ADR 003` storage minimization boundary.
- **Alternatives Considered:** N/A (deferred).
- **Scope:** Future sound capability if ever approved.
- **Impact:** Zero storage changes in `OC-DESIGN-001`.
- **Approval Source:** Pending Product Owner Decision (if ever proposed).
- **Related References:** [08-FEEDBACK-AND-INTERACTIONS.md](./08-FEEDBACK-AND-INTERACTIONS.md), `CONFLICT-03`.
- **Superseded Decision:** N/A.

### DD-P06 — Final Product Owner Sign-Off on `OC-DESIGN-001` Constitution Package
- **Date:** 2026-12-31
- **Status:** `Approved` *(PR #11 merged into `main` at `1baa25d` and PO authorized proceeding to `OC-DESIGN-002`)*
- **Context:** Task `OC-DESIGN-001` (§26) requires delivering the complete Design Constitution, workflow, governance, templates, and persistent Agent configuration and waiting for Product Owner review before marking the constitution finally approved or starting Authentication Redesign.
- **Decision:** Hold all `docs/design/` documents at `Draft — Ready for Product Owner Review` until explicit PO sign-off.
- **Rationale:** Prevents premature self-approval and honors the P0 blocker gate before page-level redesigns begin.
- **Alternatives Considered:** None.
- **Scope:** Complete `OC-DESIGN-001` deliverable set.
- **Impact:** Blocks Authentication Experience Redesign and all subsequent Mode A page specs until reviewed and approved.
- **Approval Source:** Pending Product Owner Review.
- **Related References:** [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md).
- **Superseded Decision:** N/A.

### DD-P07 — Optional Numerical Acceptance Thresholds for Weighted Quality Reviews
- **Date:** 2026-12-31
- **Status:** `Pending`
- **Context:** `OC-DESIGN-001` (§13) explicitly forbids inventing an automatic numerical pass/fail score cutoff without Product Owner approval.
- **Decision:** Do not enforce an automatic numeric threshold; use evidence-backed qualitative review across the 6 weighted dimensions plus mandatory Hard Quality Gates and explicit PO approval.
- **Rationale:** Prevents gaming subjective scores or bypassing PO judgment.
- **Alternatives Considered:** Inventing an arbitrary percentage cutoff (prohibited by §13).
- **Scope:** Design review governance.
- **Impact:** Product Owner may later add or decline numeric benchmarks if desired.
- **Approval Source:** Pending Product Owner Decision (optional).
- **Related References:** [11-DESIGN-QUALITY-GATES.md](./11-DESIGN-QUALITY-GATES.md).
- **Superseded Decision:** N/A.

---

## 6. Superseded Decisions

| Superseded ID / Historical Record | Replaced By | Date | Notes |
| --- | --- | --- | --- |
| `DD-P04` & English anonymous fallback clause of [docs/adr/004-localization.md](../adr/004-localization.md) | `DD-008` | 2026-12-31 | Anonymous default language switched to Arabic (`ar`, RTL). |
| `DD-P01` (Deferred Color Tokens) | `DD-009` | 2026-12-31 | Midnight Indigo / Deep Indigo / Royal Violet / Pure Paper palette approved globally; phased rollout replaces legacy Phase 0–05 brown/beige baseline (`docs/ui-ux/design-system.md`, `docs/adr/editorial-ui.md`) per authorized surface. |
| `DD-P02` (Deferred Typography Pairing) | `DD-010` → `DD-011` | 2027-01-01 | Upgraded to self-hosted `El Messiri Variable` (Arabic headings/editorial) + `Tajawal` (Arabic body/UI) + `Aref Ruqaa` (handwritten) paired with `Lora Variable` + `Inter Variable` + `Caveat`. |
| `DD-010` (`Noto Sans Arabic` / `Noto Naskh Arabic` primary Arabic roles) | `DD-011` | 2027-01-01 | Replaced by poetic `El Messiri Variable` + warm `Tajawal` after Product Owner review of `/auth/login` and live Typography Tasting Room. |

---

## 7. Active Conflicts & Tensions Ledger (Identified During `OC-DESIGN-001` Discovery)

Per §5 and §20, no business, security, or architectural contradiction has been silently overridden:

| Conflict ID | Conflicting Sources | Concrete Impact | Safe Current Posture (`OC-DESIGN-001`) | Decision Needed |
| --- | --- | --- | --- | --- |
| **CONFLICT-01** | `OC-DESIGN-001` §6.11 (*Arabic is the default application language*) vs. [docs/adr/004-localization.md](../adr/004-localization.md) & [src/app/core/i18n/i18n.ts](../../src/app/core/i18n/i18n.ts) (anonymous fallback to `'en'`) | Anonymous first-time visitors on non-Arabic browsers previously landed in English | **Resolved via `DD-008`** (`preferred()` defaults to `'ar'`, `ADR 004` updated) | Closed |
| **CONFLICT-02** | `OC-DESIGN-001` §6.4/§8.2 (rejects generic brown-and-beige aesthetic) vs. [docs/ui-ux/design-system.md](../ui-ux/design-system.md), [docs/adr/editorial-ui.md](../adr/editorial-ui.md) & [src/styles/tokens.scss](../../src/styles/tokens.scss) (active brown/paper palette `#725448`/`#FAF7F2`) | Legacy un-redesigned workspace/admin screens still reference Phase 0–05 `tokens.scss` while new Mode A surfaces use the approved Nostalgic Dreamscape palette | **Direction resolved via `DD-009` & `DD-010`**; roll out progressively per authorized surface (`OC-DESIGN-002` Auth, `OC-DESIGN-003` Public Landing/Shell) until global `tokens.scss` migration is scheduled | Phased rollout tracked |
| **CONFLICT-03** | `OC-DESIGN-001` §8.12 (respect user sound preferences if ever added) vs. [docs/security/session-and-data-lifecycle.md](../security/session-and-data-lifecycle.md) (`ADR 003`: `oc.locale` is the sole persistent browser preference) | Storing new UI preferences in `localStorage` would violate `ADR 003` | Subordinate sound philosophy to `ADR 003`; authorize zero new audio features or storage keys | PO + security review (`DD-P05`) only if sound is ever scoped |
| **CONFLICT-04** | `OC-DESIGN-001` §8.3–§8.6 (cinematic motion, living typography, atmosphere) vs. [docs/adr/001-stack-and-boundaries.md](../adr/001-stack-and-boundaries.md) & [angular.json](../../angular.json) (`750 kB`/`1 MB` initial & `10 kB`/`18 kB` component style budgets; self-hosted CSP `font-src 'self'`) | Heavy motion libraries, extra font weights, or verbose component SCSS could fail CI budgets or CSP | Embed `angular.json` budgets, CSP self-hosting, and POC gate directly into `04`, `05`, `06`, `10`, `11` | Ongoing enforcement in Step 10 & `DD-P02`/`DD-P03` |
| **CONFLICT-05** | `OC-DESIGN-001` §14/§25 (essential, proportional tests; no app tests for docs-only tasks) vs. root [AGENTS.md](../../AGENTS.md) baseline (`npm ci`, `npm run verify`, audits, live tests before changing behavior) | Risk of ambiguity on when full `npm run verify` applies vs. docs-only or proportional new test authoring | Preserved all existing `AGENTS.md` engineering rules verbatim; clarified that docs-only tasks run doc verification while behavior changes keep `npm run verify` + essential (non-bloated) new tests | PO confirmation during `OC-DESIGN-001` review |
| **CONFLICT-06** | `OC-DESIGN-001` §16 (reusable Antigravity workflows) vs. Antigravity platform deprecation of legacy `.agents/workflows/*.md` in favor of `.agents/skills/<name>/SKILL.md` | Creating deprecated `.agents/workflows/*.md` would introduce obsolete config | Implemented all 7 reusable workflows as verified modern Workspace Skills under `.agents/skills/oc-*/SKILL.md` (`DD-R03`, `DD-PR01`) | PO confirmation during `OC-DESIGN-001` review |
