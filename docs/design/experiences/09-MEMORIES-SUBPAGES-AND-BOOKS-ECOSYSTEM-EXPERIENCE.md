# Experience Specification 09 — Memory Sub-Pages, Linked Book & Books Ecosystem (`OC-DESIGN-010`)

- **Document Status:** `Approved & Implemented` *(Authorized by Product Owner on `2027-01-01` to complete all remaining couple-facing surfaces on PR #18)*
- **Execution Mode:** **Mode A — Major Experience Design**
- **Decision Log Reference:** `DD-020` (extending `DD-009`, `DD-011`, `DD-016`, `DD-017`, `DD-018`, `DD-019`)
- **Covered Screens:**
  - `S11` (`/app/memories/new`, `/app/memories/:id/edit`) — **The Memory Craft Desk** (`MemoryComposerPage`)
  - `S12` (`/app/memories/:id`) — **The Memory Exhibition Room** (`MemoryDetailPage` + expanded `Discussion`)
  - Linked Book Preview (`/app/journey/linked-book/:id`) — **The Twilight Keepsake Excerpt** (`LinkedBookPage`)
  - `S15b` (`/app/books/:id`) — **The Volume Folio** (`Details`)
  - `S16` (`/app/books/new`) — **The Binding Atelier** (`Wizard`)
  - `S17` (`/app/books/:id/studio`) — **The Midnight Indigo Studio Desk** (`Studio`, `QrDesigner`, `Scene` — preserving `ADR 009` physical paper & precision coordinates)
  - `S18` (`/app/books/:id/read`) — **The Candlelit Twilight Reader** (`Reader` dark default + Dreamscape Daylight light mode + `Player`)
  - `S19` (`/app/books/:id/export`) — **The Press & Proof Room** (`Print`)
  - `S21` (`/qr/:id`) — **The Private Portal Scanner** (`Scan`)
  - `S26` (`/app/books/:id/versions`) — **The Chronicle Archive** (`Versions`)
  - Workspace Shell Unification — `WorkspaceLayout.twilight = computed(() => true)` covering 100% of `/app/*` couple routes while keeping `/admin/*` strictly untouched (`Tier 4`).

---

## 1. Per-Surface Creative Identity & Bespoke Animated SVG Emblems

| Surface | Creative Metaphor | Bespoke Emblem Component | Distinct Motion & Visual Language |
| --- | --- | --- | --- |
| **Memory Composer (`S11`)** | *The Memory Craft Desk* | `oc-memory-craft-emblem` (`desk`, `basics`, `photos`, `categories`, `tags`, `extras`, `links`) | Smoked Midnight Indigo craft panels, per-section animated SVG medallions, dark indigo coordinate pin picker, slow calligraphic `<oc-living-text>` whispers, `[ocScrollAwaken]` bi-directional choreography |
| **Memory Detail (`S12`)** | *The Memory Exhibition Room* | `oc-memory-craft-emblem` (`frame`, `story`, `photos`, `categories`, `tags`, `extras`, `links`, `insights`) | Illuminated photo exhibition frame, smoked glass story & insights deck, twilight-scoped expanded `oc-social` discussion thread |
| **Linked Book Preview** | *The Twilight Keepsake Excerpt* | `oc-journey-emblem` (`book`) | Quiet smoked-glass excerpt sheet honoring privacy-safe extract rendering |
| **Book Details (`S15b`)** | *The Volume Folio* | `oc-book-world-emblem` (`details`, `activity`) | Velvet Volume cover stage with gold spine, illuminated edition badges, activity ledger |
| **Book Creation Wizard (`S16`)** | *The Binding Atelier* | `oc-book-world-emblem` (`wizard`) | Three bespoke Twilight SVG book craft vignettes (Quick Book, Creative Studio, Copy Book) + staggered `[ocScrollAwaken]` step transitions |
| **Version History (`S26`)** | *The Chronicle Archive* | `oc-book-world-emblem` (`versions`) | Gold-bordered finalized edition milestones, staggered revision timeline, sticky side-by-side comparison |
| **Print & Export (`S19`)** | *The Press & Proof Room* | `oc-book-world-emblem` (`export`) | Midnight smoked press desk framing crisp pure-white physical proof paper with indigo bleed guides & dark page numbers |
| **Book Reader (`S18`)** | *The Candlelit Twilight Reader* | Ambient Velvet Reader + Dreamscape Daylight toggle | Midnight Indigo ambient stage (`--bk-reader-*`), responsive curved page curl (`data-turn-state`), crimson wax-sealed hidden partner letters, Twilight audio wavebars |
| **Creative Studio (`S17`)** | *The Midnight Indigo Studio Desk* | `oc-book-world-emblem` (`studio` on finalized card) | Full-Twilight chrome & inspector panels around direction-invariant `#fff5e3` physical book paper (`ADR 009`), Deep Indigo `#4f46e5` selection & crop guides, zero mobile geometry regression |
| **QR Scan (`S21`)** | *The Private Portal Scanner* | `oc-book-world-emblem` (`scan`) | Centered Midnight Indigo portal with animated emerald laser sweep preserving strict `ADR 003` zero pre-auth disclosure |

---

## 2. Constitutional, Security, & Architectural Guardrails

- **Zero Backend / Contract Drift:** Zero edits to `src/app/generated/` or API endpoints.
- **Strict `ADR 003` & `ADR 009` Compliance:** Physical book canvases keep `#fff5e3` paper and `dir="ltr"` exact geometry; `/qr/:id` reveals zero private details before authentication; zero new `localStorage`/`sessionStorage` keys.
- **WCAG 2.2 AA & Bilingual Parity:** Full AR RTL + EN LTR matching dictionaries (`memories.json`, `books.json`), CSS logical properties, `>= 44×44 px` touch targets across Studio/Reader/Export mobile viewports, `prefers-reduced-motion: reduce`, and crisp contrast inside white print/QR preview boxes.
- **Bundle & Style Budgets:** Zero new npm dependencies; consolidated `.cover` rules in `src/styles/_books.scss` reduce stylesheet duplication to stay comfortably under the `750 kB` initial bundle warning threshold.

---

## 3. `OC-DESIGN-011` (`DD-021`) Living Book & Canva-Simple Studio Craft Upgrade

Following live Product Owner inspection on `2027-01-02`, the experience was further elevated across six targeted dimensions:

1. **Proactive In-Memory Session Refresh (`SessionCoordinator`):** Tracks access token expiry strictly in RAM and schedules silent refresh ~90s prior to expiry (plus on tab visibility return) with zero browser storage and zero blind mutation replay (`ADR 003`).
2. **Universal Mobile Horizontal Book Swipe (`[ocBookSwipe]`):** RTL/LTR-aware horizontal touch swipe wired across `MemoryDetailPage`, `MemoryComposerPage`, `AutomaticReader`, `LinkedBookPage`, and `LivingBookShell` alongside Previous/Next controls.
3. **Uncropped Velvet Keepsake Book Folio Card (`S10`):** Upgrades previews to `'preview'` quality, displays photos 100% uncropped (`object-fit: contain`) over blurred Ambilight, adds hardcover spine/gold-thread/page-edges/silk-ribbon craft, and simplifies card social controls to quiet compact icon pills.
4. **Warm-Paper Flippable Living Book (`S12`):** Open two-page Warm Ivory Paper spread (`#FFFBF2`/`#FAF4E8`) with `<oc-page-curl-overlay>`, breathing corner page-turn, silk chapter ribbons, uncropped mounted photos with gold corners, vintage keepsake tickets, and ruled-paper `oc-social` margin notes.
5. **4-Page Flippable Living Authoring Book (`S11`):** Four warm-paper authoring spreads with live Velvet Cover Preview, completion-checked silk tabs, `'preview'` uncropped photos, readiness seal, and automatic page-flip to missing required fields on submit.
6. **Canva-Simple Book Studio (`S17`):** Fixes Chromium `.tools` label overlap (`display: grid` on `.bookspace label` + flex column `.tools`), sets single-panel laptop mode below `1440px` with larger default paper scale (`0.0058`), adds 8 on-canvas resize handles + top `↻` rotate handle (hidden on QR) + proportional text corner scaling + live measurement pill + double-click text edit, adds a Word-style visual font picker across all backend-allowed families (`serif`, `sans-serif`, `monospace`) with italic Arabic padding (`0.45cqw`), adds a contextual quick action toolbar above the sheet, and organizes advanced effects and rounded numeric coordinates into `<details class="studio-accordion">`.
