# Experience Design Specification — Workspace Sanctuary Shell & Living Memory Sanctuary Home (`OC-DESIGN-006`)

- **Document Status:** `Approved & Implemented` *(Product Owner approved on `2027-01-01`; `DD-015`; evolved to Full-Twilight Living Sanctuary & Animated Block Emblems under `OC-DESIGN-007` / `DD-016`)*
- **Execution Mode:** `Mode A — Major Experience Design`
- **Authority Tier:** Tier 7 (Page / Journey Experience Specification under [00-DESIGN-INDEX.md](../00-DESIGN-INDEX.md))

---

## 1. Experience Name

- **Experience Name:** **The Living Memory Sanctuary & Velvet Sanctuary Shell** (*البيت الحيّ للذكريات وإطار الملاذ الداخلي*)
- **Screen Inventory IDs:** `S09` (`/app/home` — Workspace Home) and authenticated `WorkspaceShell` (`NavigationFrame` for non-admin workspaces + `NotificationBell`)
- **Surface Tier:** `Tier 1 — Signature Emotional Surface` (`S09 /app/home`) · `Tier 2 — Harmonized Living Navigation Frame` (`WorkspaceShell`)
- **Task / Ticket ID:** `OC-DESIGN-006`
- **Author & Date:** Antigravity Design & Engineering Agent (approved by Product Owner), `2027-01-01`

---

## 2. Scope

- **In Scope:**
  - Upgrade authenticated Workspace navigation frame (`src/app/layouts/navigation-frame.*`, `workspace-layout.ts`, `access.ts`, `notification-bell.ts`) to approved **Nostalgic Dreamscape** tokens (`DD-009`) and `DD-011` typography with Midnight Indigo velvet desktop sidebar, route icons, active glowing indicator, translucent top bar, mobile floating dock bottom bar, and living pendulum notification bell — strictly scoped to non-admin workspaces (`[admin]="false"`).
  - Full Mode A transformation of `S09 /app/home` (`src/app/features/workspace/`) into **The Living Memory Sanctuary** composed of modular lazy-loaded living experiences:
    1. `SanctuaryHero` (`couple-overview`) — Time-of-day atmospheric sky mood (`dawn`/`day`/`dusk`/`night`), couple-color radial halo, pointer candlelight sheen, drifting motes, `OcLivingText` ink greeting & title, interactive archival keepsake portrait frame with 3D pointer tilt & corner clasps, animated Dual-Orbit Couple Crest SVG, expandable story, self-drawing Milestone Thread SVG with pulsing Next Milestone beacon, and immediate primary action dock.
    2. Living Signals Strip — `PartnerInvitationPanel` (`variant="atelier"`) when `!space.active`, animated **Wax-Seal Time Capsule Beacon** when `available()`, calm Recovery Approval banner when `requested()`, and iconified Discovery Dock rail.
    3. `LivingMemoryWall` (`memories-section`) — Interactive Featured Living Spotlight Print (cross-dissolve focus pull + `OcLivingText` ink title replay + RTL/LTR prev/next controls) paired with tactile Archival Print cards.
    4. `JourneyConstellation` (`journey-section`) — Self-drawing SVG Story Arc with interactive star nodes coupled to animated ease-out count-up metrics (omitting `days` honestly when absent) + **On This Day Time-Echo Chamber** with honest years-ago seals.
    5. `CategoryFolios` (`categories-section`) — Tactile archival folder cards tinted by `cat.color` with sheet peek-lift interaction.
    6. `TactileBookshelf` (`books-section`) — 3D standing memory book volumes with RTL/LTR-aware spine crease, page-edge highlight, physical `rotateY` tilt-open, and metallic Draft/Finalized seal.
  - Removal of obsolete Phase 01 `phase-note` placeholder banner ("Upcoming modules") now that Books Studio and Time Capsules are live.
  - Simultaneous Arabic and English i18n additions in `public/i18n/{ar,en}/workspace.json` with 100% key, parameter, and Arabic CLDR plural parity.
- **Explicitly Out of Scope:**
  - `AdminLayout` / `/admin/*` (`[admin]="true"` remains isolated in its neutral utility lane).
  - Redesigning `S29 /app/settings/space`, `S10–S26`, global `src/styles/tokens.scss`, backend APIs, generated contracts (`src/app/generated/`), or installing any new npm dependency (`0` new packages).

---

## 3. Business References

- **Screen & State Contracts:** [docs/ui-ux/screen-inventory.md](../../ui-ux/screen-inventory.md) (`S09 /app/home`, `FE-007`, `FE-009`), [docs/ui-ux/interaction-states.md](../../ui-ux/interaction-states.md) (`UX-T14`, `S07–09 · UX-T01`).
- **API & Transport Contracts:** `GET /api/v1/space`, `GET /api/v1/journey`, `GET /api/v1/journey/today`, `GET /api/v1/memories`, `GET /api/v1/categories`, `GET /api/v1/categories/default-image`, `GET /api/v1/books` (`coverMediaId` per `BII-003`), `GET /api/v1/capsules`, `GET /api/v1/deleted`, `GET /api/v1/notifications`, `GET /api/v1/notifications/unread`, `GET /api/v1/invitations`, SignalR `LiveResource`.
- **Security & Architecture References:** [docs/security/session-and-data-lifecycle.md](../../security/session-and-data-lifecycle.md) (`ADR 003`), [docs/architecture.md](../../architecture.md), [docs/adr/001-stack-and-boundaries.md](../../adr/001-stack-and-boundaries.md), [docs/adr/004-localization.md](../../adr/004-localization.md).
- **Related Design Decisions:** `DD-001`–`DD-015`, `DD-R01`, `DD-R02`, `DD-P03` in [13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md).

---

## 4. Current-State Analysis

- **Current Implementation Files:**
  - [src/app/features/workspace/dashboard.page.ts](../../../src/app/features/workspace/dashboard.page.ts) (935-line single component)
  - [src/app/layouts/workspace-shell/workspace-layout.ts](../../../src/app/layouts/workspace-shell/workspace-layout.ts), [navigation-frame.ts](../../../src/app/layouts/navigation-frame.ts), [navigation-frame.scss](../../../src/app/layouts/navigation-frame.scss), [notification-bell.ts](../../../src/app/layouts/notification-bell.ts)
  - [public/i18n/ar/workspace.json](../../../public/i18n/ar/workspace.json) & [public/i18n/en/workspace.json](../../../public/i18n/en/workspace.json)
- **Preserved Capabilities & E2E Anchors:**
  - All `data-testid`s: `dashboard-refresh`, `couple-overview`, `membership-badge`, `dashboard-create-memory`, `dashboard-browse-memories`, `dashboard-manage-categories`, `dashboard-open-media`, `journey-section`, `memories-section`, `categories-section`, `books-section`, `sidebar-signout`, `workspace-account-menu`, `language`, and DOM selector `oc-navigation-frame > .frame > aside` (`phase05.spec.ts`).
  - Independent partial-failure resilience per section (e.g., `journey-section` shows `[role="alert"]` while `memories-section` & `books-section` still render), immediate private clearing on `403` revocation, `Lifecycle`-registered object URL revocation, `localPreview` blob guard, and zero fabricated duration when `stats.days == null`.
- **Identified Experience Gaps:**
  - Legacy brown/beige sidebar & header wrapping refactored `Profile`/`Security` and `Home`.
  - Flat SaaS dashboard layout dominated by 7 uniform `<oc-stat>` rectangles, 8 redundant pill links, tiny 48px avatar, identical un-differentiated card grids, zero living atmosphere or motion, and an outdated `phase-note` banner.
- **Technical Constraints:**
  - Initial bundle currently `720.21 kB` vs `750 kB` warn budget; all `OC-DESIGN-006` components remain lazy-loaded (`0 B` added to initial main bundle), and every component `.scss` stays `< 10 kB`.

---

## 5. Emotional Objective

- **Intended User Feeling:** **Belonging, warmth, living presence, and effortless daily comfort** (*الانتماء والدفء والإحساس بحياة الذكريات داخل بيت الزوجين*) — making the couple feel they are stepping into a living private sanctuary shaped by their real portrait, story, color, time of day, and shared milestones.
- **Why It Serves the Functional Goal:** Elevates their real photographs, unlocked time capsules, "On This Day" echoes, and memory books above administrative chrome while keeping **`+ Create memory`** and every core destination reachable in `< 1s` on Visit #1 and Visit #100.
- **Emotional Boundaries:** Zero manipulative streaks/guilt; neutral dignified handling on section errors, offline recovery, or revoked authorization (`ADR 003`); solemn clarity on partner purge approval requests; zero preview of sealed Time Capsule contents (`S22`).

---

## 6. Creative Concept

- **Central Unifying Idea:** **The Living Memory Sanctuary (*البيت الحيّ للذكريات*)** — a living twilight-and-paper home hearth that breathes with time-of-day lighting, couple-accent luminescence, real interactive photography, celestial journey storytelling, and tactile physical keepsakes inside a deep Midnight Indigo Velvet Workspace Shell.
- **Distinctness From Prior Experiences:** Distinct from *The Opening Chapter* (`/auth/*`), *The Living Sanctuary Prologue* (`/`), *Authoring & Binding Your First Book* (`/onboarding`), and *Celestial Timepiece / Concentric Vault Lock* (`/app/settings/profile|security`), tailored specifically to a high-frequency daily sanctuary home.

---

## 7. Alternative Concepts

| Concept | Core Idea | Emotional Fit | Originality | Usability & Repeat Use | Feasibility & A11y | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Concept A (Approved): The Living Memory Sanctuary & Velvet Shell** | Time-of-day couple-tinted twilight hearth hero + Dual-Orbit Couple Crest + Self-Drawing Milestone Thread + Interactive Living Spotlight Memory Wall + Interactive Journey Constellation + Wax-Seal Capsule Beacon + 3D Velvet Bookshelf + Archival Category Folios + Velvet Midnight Workspace Shell on Pure Paper canvas. | Exceptional — deeply alive, intimate, and emotionally memorable. | High — bespoke living interactions bound 100% to real couple data. | Excellent — `0ms` primary actions, bright Pure Paper daily reading surfaces, zero blocking intros. | `0` new deps, `0 B` initial bundle impact, `< 10 kB` modular SCSS, WCAG 2.2 AA. | **Approved by PO (`2027-01-01`, `DD-015`)** |
| **Concept B: The Editorial Chronicle Broadsheet** | Sunlit static magazine broadsheet layout with vertical ink timeline. | Moderate — refined but emotionally static. | Moderate. | High scanning speed. | Easy. | Rejected — lacked living sensory motion & twilight continuity. |
| **Concept C: The Twilight Memory Desk** | Full-viewport dark desk with tilted scattered photo cards and parallax. | Strong initial spectacle, fatiguing daily. | High. | Lower daily comfort; narrow-phone & `200%` zoom risk. | Higher contrast/reflow complexity. | Rejected — failed repeated-use comfort (`Principle 3`). |

---

## 8. Page Personality

- **Warm, Alive, Personal & Unhurried:** Twilight Midnight Indigo velvet framing holds bright, crisp Pure Paper archival displays where the couple's own photography and color glow naturally without noisy SaaS chrome.

---

## 9. Signature Experience

- Arriving at `/app/home` opens a time-aware twilight hearth tinted subtly with the couple's own color → their framed portrait breathes beside the animated Dual-Orbit Couple Crest and self-drawing Milestone Thread → live signals (unlocked Time Capsule wax seal or pending invite) pulse calmly → scrolling smoothly awakens the Interactive Living Memory Spotlight Wall, the self-drawing Journey Constellation + On This Day Echoes, Archival Category Folios, and the 3D Velvet Bookshelf.

---

## 10. Signature Interaction

1. **Interactive Living Memory Spotlight (`LivingMemoryWall`):** Hovering, focusing, or stepping with explicit RTL/LTR buttons shifts the featured archival spotlight across recent memories with soft cross-dissolve focus-pull and Arabic-safe `OcLivingText` ink caption replay, while clicking any print opens `/app/memories/:id` directly.
2. **Constellation Star-to-Stat Coupling (`JourneyConstellation`):** Hovering or focusing any Journey metric illuminates and ripples its exact star node on the curving SVG Story Arc above.
3. **Tactile 3D Book Volumes & Archival Folios (`TactileBookshelf`, `CategoryFolios`):** Standing memory books tilt gently open (`rotateY`) with light sheen; category folio sheets peek upward on focus/hover.
4. **Full Keyboard/Touch/Pointer Parity (`AP-22`):** Every spotlight switch, card open, milestone link, and navigation drawer works seamlessly with keyboard and touch (`>= 44×44 px`).

---

## 11. Signature Motion

- **Categories ([05-MOTION-DESIGN-SYSTEM.md](../05-MOTION-DESIGN-SYSTEM.md)):** Ambient light motes & pointer candlelight sheen (hero only), signature Dual-Orbit Couple Crest & self-drawing SVG Milestone Thread / Constellation Arc (`stroke-dashoffset`), photography focus-pull reveal, contextual count-up (`580ms` ease-out), 3D physical book tilt, bi-directional IntersectionObserver scroll choreography, post-refresh sanctuary shimmer sweep, and pendulum unread bell chime.
- **Direction-Aware (RTL/LTR):** Sidebar border/active jewel, book spine crease (`inset-inline-start`), 3D book tilt polarity, milestone thread flow, `OcLivingText` ink sweep axis, and prev/next spotlight arrows all mirror authentically. Photographs never mirror.
- **Interruptibility & Repeat Use:** Zero blocking intros; primary CTA interactive at `0ms`; all transitions cleanly interruptible.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Disables motes, candlelight tilt, SVG stroke drawing, count-up animation, 3D book tilt, bell chime, shimmer sweeps, and scroll offsets — rendering all content immediately visible and fully legible.

---

## 12. Living Elements

- **Words / Typography:** `OcLivingText` Arabic-safe ink sweeps (`El Messiri`, `Aref Ruqaa`), crisp `Tajawal` / `Inter` functional actions, `<bdi>` isolation on all user text.
- **Photography:** Respectful `4:3` / `16:10` / `4:5` archival frames, zero destructive filters, immediate `Lifecycle` blob revocation.
- **Lighting & Atmosphere:** Time-of-day twilight gradient + subtle validated `space.color` ambient aura + directional candlelight sheen.
- **Materials, Shadows & Depth:** Velvet Midnight Indigo sidebar & hearth, archival Pure Paper cards with subtle lavender depth shadows, metallic embossed wax seals, standing bound book spines.
- **Motion & Tactile Response:** Coordinated calm choreography — never competing noise (`AP-09`).

---

## 13. Visual Storytelling

- **Narrative Arc:** Sanctuary Greeting & Couple Hearth (Who we are + What's next + Create now) → Live Moments & Discovery Dock (What needs attention right now) → Living Memory Spotlight & Recent Prints (What we lived recently) → Journey Constellation & On This Day (How far we've come + Today across the years) → Category Folios (Chapters of our life) → 3D Velvet Bookshelf (Our bound keepsake volumes).

---

## 14. Typography

- **Approved `DD-011` Self-Hosted Stack:** `El Messiri Variable` / `Lora Variable` (`--display`, `--editorial`), `Tajawal` / `Inter Variable` (`--body`), `Aref Ruqaa` / `Caveat` (`--handwritten` strictly for short poetic whispers, never labels/errors/counts).
- **Arabic Shaping Protection (`HQG-07`, `HQG-11`):** Zero per-character spans, `letter-spacing: 0` on Arabic, generous `1.5–1.8` line-height, `<bdi>` around user names, stories, memory titles, locations, and civil dates.

---

## 15. Color Direction

- **Approved `DD-009` Nostalgic Dreamscape:** Midnight Indigo (`#141129` / `#1d1844` / `#292449`), Deep Indigo (`#4338ca`), Royal Violet (`#7c3aed`), Dream Lavender (`#a5b4fc`), Silver Mist (`#e0e7ff`), Pure Paper (`#ffffff` / `#f8f7fc` / `#f3f0ff`), Primary Ink (`#181436`), Muted Ink (`#52525b`), WCAG 2.2 AA semantic colors (`#19704b`, `#b42318`, `#925b08`).
- **Couple Color Safety:** Validated hex `space.color` is applied exclusively as a low-opacity atmospheric radial halo and subtle decorative hairline — never as an unverified text/button background.

---

## 16. Photography

- Authorized `MediaDomain` previews only (`localPreview` blob guard + `Lifecycle` teardown), reserved aspect ratios preventing CLS, calm neutral iconography when media is missing or loading, zero destructive filters.

---

## 17. Lighting

- Time-of-day atmospheric gradients, subtle pointer sheen (`@media (hover: hover) and (pointer: fine)`), directional elevation shadows, graceful degradation under `prefers-reduced-transparency` and `forced-colors: active`.

---

## 18. Materials

- Velvet Midnight Indigo cloth (sidebar & sanctuary hearth), cotton Pure Paper archival matting (prints & folios), translucent frosted glass (top header & discovery pills), embossed wax crest (capsule beacon & book seals), standing hardcover volumes (bookshelf).

---

## 19. Interaction States

| State | Visual & Emotional Treatment | Copy / Feedback Mechanism | Accessibility & Safety Rule |
| --- | --- | --- | --- |
| **Default** | Living Sanctuary Hearth + Spotlight Wall + Constellation + Folios + 3D Bookshelf. | Bilingual `| t` labels & poetic whispers. | Semantic landmarks, single `<h1>`, `h1→h2→h3`. |
| **Hover / Focus / Active** | Print spotlight lift, star-orb highlight, 3D book tilt, crisp `:focus-visible` ring. | Tactile state cue. | `>= 44×44 px` touch targets; keyboard parity. |
| **Disabled / Busy** | Refresh button busy spinner + shimmer on settle; prevent duplicate refresh. | `workspace.refreshing`. | `aria-busy`, no double calls. |
| **Loading** | Contextual shimmer skeleton / `oc-state[state="loading"]` per independent section. | `common.loading`. | Neutral busy region before auth; never flashes Empty. |
| **Empty** | Confirmed-authorized archival empty states with dignified creation links. | `workspace.recentMemoriesEmpty`, etc. | Shown strictly after confirmed empty API response. |
| **Success** | Post-confirmation welcome banner / post-refresh shimmer sweep. | `auth.bannerInvitationAccepted`. | Strictly after authoritative server confirmation. |
| **Error / Partial Failure / Retry** | Independent per-section `oc-state[state="error"]` with Retry button while sibling sections remain usable. | `workspace.*Unavailable` + `workspace.retrySection`. | Preserves `[role="alert"]` inside failed section. |
| **Warning / Approval** | Calm Recovery Approval notice when partner requested early purge (`requested()`). | `memories.recovery` + `memories.approval`. | Dignified non-playful tone. |
| **Offline** | Bootstrap recoverable failure view + bell offline cue + manual retry. | `workspace.recoverableError`, `memories.offline`. | Bounded read retry; zero queued private mutations. |
| **Restricted / Revoked (`403`)** | Immediate private view teardown (`couple-overview` count 0) + object URL revocation. | Neutral denial / reauth redirect. | Zero disclosure of prior space/media (`ADR 003`). |

---

## 20. User Journeys

- **Returning Active Couple:** Lands on `/app/home` → immediately sees sanctuary hearth, next milestone, unlocked capsule beacon (if any), and newest memory spotlight → clicks `+ Create memory` or opens a memory/book in 1 tap.
- **Pending Founder (`!space.active`):** Sees pending single-star crest + `PartnerInvitationPanel` (`variant="atelier"`) directly below hearth while still able to add memories, categories, and media.
- **Partial Failure / Revocation:** Single failed API section shows inline Retry without breaking other sections; `403` revocation immediately wipes view and revokes object URLs.

---

## 21. Responsive Behavior

- **Desktop (`>= 1024px`):** `16rem` Midnight Indigo velvet sidebar + sticky glass header + wide Sanctuary Panorama Hero + 2-column Spotlight & Prints Memory Wall + Constellation Arc + multi-column Folios & 3D Bookshelf.
- **Tablet (`640–1023px`):** Collapsible drawer via header menu button, balanced 2-column compositions, full interactive spotlight and constellation.
- **Phone (`< 640px`, down to `320px`):** Vertical stacked Sanctuary Hearth, single-column spotlight + horizontal/compact prints, streamlined ambient motion, floating bottom dock + More drawer, zero horizontal page overflow.

---

## 22. Arabic and English

- **Arabic RTL (`dir="rtl"`):** First-class logical CSS (`inline-size`, `inset-inline-start`, `padding-inline`), mirrored sidebar/book-spine/chevrons/ink-sweep, unbroken Arabic shaping.
- **English LTR (`dir="ltr"`):** Complete dictionary parity verified by `npm run check:i18n`, instant in-place toggle preserving route and loaded data.
- **User Text & Dates:** `<bdi>` isolation on space name, story, memory titles, locations, book titles; Gregorian civil dates (`i18n.civil()`) and account IANA timezone (`i18n.zone()`).

---

## 23. Accessibility

- WCAG 2.2 AA (`HQG-07`): `>= 4.5:1` contrast everywhere (all light-on-dark hero text uses `#e0e7ff` / `#c7d2fe` / `#ffffff`; dark-on-paper uses `#181436` / `#312e81` / `#4338ca` / `#52525b`), single `<h1>`, strict heading hierarchy, unique `<nav>` `aria-label`s, logical keyboard tab sequence, visible `:focus-visible`, `>= 44×44 px` targets, `200%` zoom reflow, `@media (forced-colors: active)`, and full `prefers-reduced-motion: reduce` parity.

---

## 24. Privacy and Security

- Strict `ADR 003` compliance: zero new storage keys (`oc.locale` only), zero private data in URLs/logs/screenshots, `Lifecycle` cleanup of all `PrivateMediaHandle` object URLs, `localPreview` blob validation, zero sealed Time Capsule content previews.

---

## 25. Performance

- `0` new npm dependencies; `0 B` added to initial main bundle (all WorkspaceShell & Home components lazy-loaded); modular `.scss` files kept well under `10 kB`; GPU-composited animations only; `IntersectionObserver` & `requestAnimationFrame` cleaned up via `DestroyRef`.

---

## 26. Technical Feasibility

- 100% standalone Angular (`ChangeDetectionStrategy.OnPush`), Angular Signals, RxJS teardown, existing `@lucide/angular` icons, existing `OcLivingText`, `MotionPreferencesService`, `PartnerInvitationPanel`, strictly honoring `scripts/architecture.mjs` layering boundaries.

---

## 27. Required POCs

- None required — all core motion primitives (`OcLivingText`, `IntersectionObserver`, SVG `stroke-dashoffset`, CSS 3D transforms, `requestAnimationFrame` count-up) are already proven across `OC-DESIGN-002`–`005` in Chromium, Firefox, and WebKit.

---

## 28. Acceptance Criteria

- **Creative Done:** Unmistakably alive, emotionally resonant Home & Velvet Shell with distinct living interactions (Hearth, Dual-Orbit Crest, Milestone Thread, Spotlight Memory Wall, Journey Constellation, Wax Capsule Beacon, 3D Bookshelf, Archival Folios).
- **Visual Done:** Real browser inspection across Desktop (`1440px`), Tablet (`768px`), Mobile (`375px` / `320px`), AR RTL & EN LTR, `prefers-reduced-motion: reduce`, and `200%` zoom with zero overflow and zero console/network errors using synthetic fixtures only.
- **Functional Done:** `format:check`, `lint`, `check:architecture`, `check:i18n`, `test:checks`, `contracts:check`, `test:unit`, `build:prod` + `budget.mjs`, `test:production`, Playwright `phase01.spec.ts` (including `@axe` AR & EN), and `npm audit` passing.
- **Documentation Done:** Experience spec, `DD-015` in `13-DESIGN-DECISION-LOG.md`, updated indexes, design review, and honest delivery report.

---

## 29. Approval Status & Verification Ledger

- **Current Status:** `Approved & Implemented`
- **Approval Source & Date:** Product Owner explicit approval on `2027-01-01` (`DD-015`).
- **Verified Checks (`2027-01-01`):**
  - `npm run format:check`, `npm run lint` (`0` warnings), `npm run check:architecture`, `npm run check:i18n`, `npm run contracts:check`, `npm run test:checks` (`14/14`), `npm run test:unit` (`27/27` files, `145/145` tests).
  - `npm run build:prod` + `node scripts/budget.mjs`: `729,846 B` initial raw / `135,134 B` gzip (`0` budget warnings, `0` new dependencies).
  - `npm run test:production`: passed (`0` unexpected requests, neutral recovery).
  - Playwright Chromium (`24/24` passed): `phase01.spec.ts` (`10/10` including `@axe` AR & EN across `320px–1440px` and `OC-DESIGN-006` test), `phase03.spec.ts` (`7/7` including `@axe` Phase 03 & Phase 04 AR/EN), `phase05.spec.ts` (`5/5` including `200%` zoom reflow in AR & EN), `shells.spec.ts` (`2/2` `@axe` AR/EN).
  - `npm audit --omit=dev` & `npm audit --prefix scripts/generator --omit=dev`: `0` vulnerabilities.
  - Real Chromium visual inspection with synthetic photography across `1440px` (AR RTL, EN LTR, Pending Partner), `768px` (AR RTL), and `375px` (AR RTL): `0` console/page errors, `0` horizontal overflow.
- **Not Verified Locally:** `npm run check:toolchain` (local Node `22.24.0` / npm `11.10.1` vs CI pin Node `24.24.0` / npm `11.21.3`), live backend `test:live`, Firefox/WebKit E2E runs, physical mobile/screen-reader hardware.

---

## 30. Pending Decisions

- None blocking `OC-DESIGN-006`. Global `src/styles/tokens.scss` migration (`CONFLICT-02`) remains phased until remaining `/app/*` surfaces and `S29 /app/settings/space` are refactored.
