# Experience Design Specification — Full-Twilight Sanctuary Header v2, Home Upgrade & Living Space Settings Atelier (`OC-DESIGN-007`)

- **Document Status:** `Approved & Implemented` *(Product Owner approved on `2027-01-01` after visual concept reviews of Twilight Home, Living Space Settings Atelier, and Velvet Sanctuary Canopy Header v2; logged as `DD-016`)*
- **Execution Mode:** `Mode A — Major Experience Design` (`S29 /app/settings/space`) + `Mode A/B Full-Twilight Immersion & Living Motion Upgrade` (`S09 /app/home` & `WorkspaceShell` Header v2)
- **Authority Tier:** Tier 7 (Page / Journey Experience Specification under [00-DESIGN-INDEX.md](../00-DESIGN-INDEX.md))

---

## 1. Experience Name

- **Experience Name:** **The Living Sanctuary Atelier & Velvet Canopy Header v2** (*مَرسم المساحة الحيّ ومظلّة الملاذ الليلي*)
- **Screen Inventory IDs:** `S29` (`/app/settings/space`), `S09` (`/app/home` Full-Twilight upgrade), and authenticated non-admin `WorkspaceShell` (`NavigationFrame` + `NotificationBell` + `Menu` + `SettingsNav`)
- **Surface Tier:** `Tier 1 — Signature Emotional Surface` (`S09`, `S29`) · `Tier 2 — Living Navigation Frame` (`WorkspaceShell`)
- **Task / Ticket ID:** `OC-DESIGN-007`
- **Author & Date:** Antigravity Design & Engineering Agent (approved by Product Owner), `2027-01-01`

---

## 2. Scope

- **In Scope:**
  1. **Velvet Sanctuary Canopy Header v2 (`WorkspaceShell` / `NavigationFrame` / `Menu` / `NotificationBell` / `SettingsNav`):**
     - Route-aware opt-in `.frame.sanctuary.twilight` canvas mode activated on `/app/home` and `/app/settings/space` so legacy/light-surface screens (`Admin`, `Profile`, `Security`, `Memories`, `Books`, `Studio`, etc.) retain 100% WCAG 2.2 AA contrast with zero regressions.
     - Seamless scroll-reactive translucent Midnight Indigo canopy header (airy at `scrollY = 0`, frosted floating glass with depth on scroll) with a **Living Scroll Comet Filament** (`scrollY` progress thread + glowing starlight comet head advancing on scroll ↓ and receding on scroll ↑).
     - **Sculptural Couple Medallion & Living Chapter Trail** on inline-start: conic gold-to-violet glowing portrait ring, breathing emerald live gem, couple space name in `El Messiri`, and luminous sub-caption showing the active page icon, active page title, twin-star spark (`✦`), and membership status.
     - **Quick Starlight Action (`✦ ذكرى جديدة` / `✦ New memory`)** linking directly to `/app/memories/new` for authenticated members.
     - **Unified Frosted Glass Instrument Dock** grouping the animated living `NotificationBell` (with golden unread badge & sway chime) and compact Language Globe toggle inside one cohesive glass capsule.
     - **Poised Account Medallion + Velvet Identity Popover (`oc-menu`):** displays non-blank `displayName` literally, or a clean lowercase local handle (derived from `email` before `@`, never ALL CAPS, never cluttering the top bar with `@domain`) paired with a glowing circular Monogram Avatar; opening the popover reveals a **Velvet Identity Header** with full clean lowercase `<bdi dir="ltr">` email + **tinted glass icon wells + micro-descriptions** for every account route (`Profile`, `Security`, `Space`, optional `Admin`, and `Sign out`).
     - Iconified `SettingsNav` tabs with Twilight smoked-glass variant when active on `/app/settings/space`.
  2. **Full-Twilight Supercharged Home (`S09 /app/home`):**
     - Eliminates white page canvas and white card boxes completely in favor of smoked Midnight Indigo velvet glass (`rgba(20, 15, 48, 0.72)`) bathed in couple-color & photo-reactive **Ambilight**.
     - **Expressive Animated Bespoke SVG Identity Emblems on EVERY Block** (every emblem is alive with subtle, GPU-composited continuous and hover/scroll-reactive motion, all respecting `prefers-reduced-motion: reduce`):
       - Hero: Breathing **Dual-Orbit Couple Crest** + traveling milestone spark along the curved thread + 3D tilt portrait with live Ambilight glow.
       - Living Signals Strip: Pulsing **Wax-Seal Time Capsule Lantern** & shimmered icon dock.
       - Recent Memories (`LivingMemoryWall`): Rotating **Aperture Lens Emblem** + photo-reactive Ambilight behind Spotlight + Ken Burns gentle breath + specular glass sweep on archival prints.
       - Our Journey (`JourneyConstellation`): Orbiting **Celestial Astrolabe Emblem** + traveling golden scroll comet along the constellation arc + supernova ring on selected star + twilight On This Day Echo Lanterns.
       - Categories (`CategoryFolios`): Breathing **Illuminated Bookmark Folio Emblem** + smoked velvet folders with color-lit tabs & tilted photo peek-lift.
       - Memory Books (`TactileBookshelf`): Animated **Open Living Book Emblem** + gallery overhead light cone + deeper 3D spine tilt-open.
     - **True Bi-Directional Scroll Choreography (`ocScrollAwaken` v2):** tracks scroll direction (`down` vs `up`) and triggers distinct living motion choreography when entering from below (`↓`) AND gentle reverse-sweep re-awakening when scrolling back upward (`↑`), while keeping resting text contrast at full opacity (`1`) so `@axe` WCAG 2.2 AA contrast never degrades.
  3. **Full-Twilight Living Sanctuary Atelier (`S29 /app/settings/space`):**
     - Modular lazy-loaded subcomponents keeping `0 B` added to initial main bundle and every component `.scss` under `10 kB`:
       - `SpaceStageComponent` — Full-width **Ambilight Couple Portrait Stage** with live cross-dissolve backdrop, swaying silk ribbon bookmark, animated **Twin-Star Open Crest Emblem**, live `OcLivingText` couple name & story mirror, and direct-on-stage Media Library & Upload actions (preserving `PhotoUploadController` all 11 states & `MediaPickerDialogComponent`).
       - `SpaceMilestonesComponent` — **Luminous Milestone Constellation Ribbon** coupling all 4 civil date inputs (`since`, `engagement`, `wedding`, `special`) to 4 glowing constellation stars on a curved SVG arc with animated **Celestial Compass Emblem** and honest felt-time badge computed only when `since` is set.
       - `SpaceAtmosphereComponent` — **Illuminated Manuscript** (`space-name`, `space-story`) with animated **Luminous Fountain Nib Emblem** (tilts & pulses golden ink while typing) paired with **Atmosphere & Color Orbs Workshop** featuring animated **Twilight Light Prism Emblem** (3 rays re-coloring live), visual Theme atmosphere tiles synced to `<select data-testid="space-theme">`, 6 interactive 3D luminous color orbs emitting a real **Color Aurora Wave** ripple across the atelier, and fixing the legacy rejected brown `#725448` fallback (`DD-R01`) to Deep Indigo `#4338CA`.
       - `SpaceConflictCardComponent` — Dignified dark-glass `409 Conflict` side-by-side draft vs server diff table (`space-conflict`, `conflict-retry`, `conflict-load-server`).
       - Living **Wax-Seal Save Bar** (`space-save`) with post-server-confirmation seal stamp press + golden-emerald sweep wave, `unsavedChangesGuard` preservation, and `PartnerInvitationPanel` (`variant="atelier"`) crowned with animated **Intertwined Twin Keys Emblem**.
     - Full Bi-Directional Scroll Choreography across every atelier block.
  4. **CI Stability Fix:** Fix `tests/e2e/phase01.spec.ts` `OC-DESIGN-004 & OC-DESIGN-005` race condition by asserting `oc-notice [data-tone="success"]` after profile save instead of ambiguous `oc-notice` (which matched the unsaved-changes warning notice immediately).
- **Explicitly Out of Scope:**
  - Redesigning `S27 Profile`, `S28 Security`, `S10–S26`, `AdminLayout`, backend APIs, generated contracts (`src/app/generated/`), or installing any new npm package (`0` new deps).

---

## 3. Preserved Functional, Security & E2E Contracts

- **API Authority:** `GET /api/v1/space`, `PUT /api/v1/space` (optimistic `version`, `409` conflict diff via `diffSpaceChanges`, client-validated dates & fields), `MediaPickerDialogComponent`, `PhotoUploadController` (`scope='shared'`), `PartnerInvitationPanel`, `unsavedChangesGuard`.
- **Privacy & Lifecycle (`ADR 003`):** Zero persistent storage keys added (`oc.locale` remains sole key); all preview object URLs registered & released cleanly on route exit/denial/logout; zero real account/email/media in tests or screenshots.
- **Preserved Selectors:** `space-version`, `space-conflict`, `conflict-retry`, `conflict-load-server`, `space-name`, `space-photo-library-btn`, `space-photo-clear-picked`, `space-photo-picked-notice`, `space-since`, `space-engagement`, `space-wedding`, `space-special`, `space-story`, `space-theme`, `space-color`, `space-save`, plus all `S09 /app/home` and `WorkspaceShell` test IDs and `oc-navigation-frame > .frame > aside`.
- **Accessibility & Localization:** Bilingual Arabic RTL (default) & English LTR shipped together with 100% key/parameter/CLDR `{count}` parity; connected Arabic shaping preserved (zero per-character span splitting); WCAG 2.2 AA contrast (`>= 4.5:1`), `200%` text zoom zero overflow, keyboard focus rings, and full `prefers-reduced-motion: reduce` support.
