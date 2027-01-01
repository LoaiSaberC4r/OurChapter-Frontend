# Phase 02 Experience Design Specification — Living Memory Gallery, Illuminated Archive & Luminous Darkroom (`OC-DESIGN-008`)

- **Document Status:** `Approved & Implemented` *(Authorized by Product Owner on `2027-01-01` from up-to-date `main` after PR #16; builds directly on `DD-009`, `DD-011`, `DD-015`, `DD-016`, and permanent motion law `DD-017`)*
- **Execution Mode:** **Mode A — Major Experience Design**
- **Target Screens & Surfaces:**
  - `S10` `/app/memories` (`MemoriesListPage`, `ExploreFilters`, `BulkPanel`, `AutomaticReader`, `TagsManagerComponent`, `MemoryRecoveryPanelComponent`, `Discussion`)
  - `S13` `/app/categories` (`CategoriesPage`, `CategoryFormDialogComponent`, `CategoryDeleteDialogComponent`, `CategoryRecoveryPanelComponent`, `CategoryIconComponent`)
  - `S14` `/app/media` (`MediaLibraryPage`, `UploadCenterComponent`, `VoiceRecorderComponent`, `MediaDetailsDrawerComponent`, `MediaGroupingDialogComponent`, `MediaDeleteDialogComponent`, `MediaViewerComponent`, `RecentlyDeletedPanelComponent`, `MediaPickerDialogComponent`)
  - `WorkspaceLayout` route-scoped Full-Twilight opt-in extension (exact paths `/app/memories`, `/app/categories`, `/app/media` only — preserving light contrast on un-refactored sub-routes such as `/app/memories/new` and `/app/memories/:id`)
- **Decision Log Reference:** `DD-018` in [13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md)

---

## 1. Emotional Purpose & Per-Surface Creative Identity

Rather than repeating one uniform grid across all three Phase 02 workspace tools, every surface owns its own living emotional metaphor, distinct animated SVG identity emblems, and signature micro-interaction inside the unified **Midnight Indigo Full-Twilight Sanctuary** (`DD-009`, `DD-016`):

| Surface | Route | Creative Identity | Bespoke Animated SVG Emblems | Signature Emotional Interaction |
| --- | --- | --- | --- | --- |
| **`S10` Memories** | `/app/memories` | **The Living Memory Gallery & Luminous Chronicle** (*معرض الذكريات الحي*) | `MemoryEmblem`: `gallery`, `lens`, `timeline`, `book`, `tags`, `recovery` | Photo-reactive **Ambilight card aura** + specular glass sweep, **4 glowing Visual View Lens pills** (`Gallery`, `Timeline`, `By category`, `Automatic book`) bidirectionally synced to the canonical view control, a **Luminous Vertical Constellation Timeline Thread** with starlight month nodes, and Velvet Automatic Book spreads. |
| **`S13` Categories** | `/app/categories` | **The Illuminated Archive & Living Folios** (*خزانة الفصول المضيئة*) | `ArchiveEmblem`: `archive`, `folio`, `order`, `recovery` | Hand-bound **Velvet Archive Folios** with sculpted top color tabs, live **category-color ambient aura**, gently breathing icon medallions with automatic high-contrast glyph legibility, tactile drag/button reorder feedback, and a **Live Miniature Folio Preview** inside the create/edit modal updating instantaneously with name, icon, color orb, and cover photo. |
| **`S14` Media Library** | `/app/media` | **The Luminous Darkroom & Keepsake Vault** (*غرفة التحميض المضيئة*) | `DarkroomEmblem`: `darkroom`, `upload`, `voice`, `cluster`, `vault` | Smoked-glass **Darkroom Contact Sheet** with crisp aperture framing, legible scrim-backed media/duration badges, **Floating Luminous Selection Tray**, **Rising Light-Beam Upload Sanctuary** for 11-state resumable uploads, and **Live Acoustic Soundwave Bars** synced to active voice recording. |

---

## 2. Constitutional Compliance & Permanent Motion Law (`DD-017`)

1. **Slow Calligraphic Writing (`LivingText`):**
   - Every surface header opens with a poetic handwritten whisper (`variant="handwritten"`, `reveal="ink"`, `1550ms`–`1650ms` with moving golden pen-tip spark), followed by a slow cinematic heading (`variant="display"`, `reveal="curtain"`, `1350ms`) and calm rising subtitle (`reveal="rise"`, `1200ms`).
   - Section headers on secondary tabs (`Tags`, `Recently deleted`, `Upload center`, `Voice recorder`) also unfold smoothly via `<oc-living-text>` coupled to `[ocScrollAwaken]`.
   - Complete Arabic strings always stay inside unbroken single text nodes (zero per-character spans) to protect cursive shaping and ligatures.
2. **Bi-Directional Enter (`↓`/`↑`) & Professional Exit Choreography (`ScrollAwaken`):**
   - Every major section carries `[ocScrollAwaken]`, waiting off-screen until scrolled into view, animating smoothly on downward AND upward re-entry, and receding cleanly (`is-departing-top` / `is-departing-bottom`) when leaving the viewport.
   - Resting `opacity` always remains `1` (`@axe` WCAG 2.2 AA contrast safe at every frame).
   - Full `prefers-reduced-motion: reduce` parity disables all motion and renders crisp immediate states.
3. **Zero Regressions & Shared Subcomponent Safety:**
   - `WorkspaceLayout.twilight` matches **exact paths** (`/app/home`, `/app/settings/space`, `/app/memories`, `/app/categories`, `/app/media`) so un-refactored light pages (`/app/memories/new`, `/app/memories/:id`, `/app/memories/:id/edit`, `/app/settings/profile`, `/app/settings/security`, `/app/books/*`, `/admin/*`) keep 100% original light-theme readability.
   - Shared/embedded components (`UploadCenterComponent`, `VoiceRecorderComponent`, `MediaPickerDialogComponent`, `BulkPanel`, `Discussion`, `CategoryFormDialogComponent`) adapt via semantic CSS custom properties (`--glass-bg`, `--glass-border`, `--surface`, `--text`, `--primary`, `--on-primary`) so they shine in Full-Twilight AND remain crisp on light routes.
4. **Engineering, Security, Privacy & Budgets:**
   - Zero new npm dependencies (`DD-P03`).
   - Zero changes to `src/app/generated/` or backend contracts.
   - `ADR 003` strictly preserved: `oc.locale` remains the sole persistent browser storage key; private search/tag/location criteria remain out of navigation URLs via server filter handles; `Lifecycle` clears all private items and preview URLs immediately on denial/logout.
   - All new code stays inside lazy-loaded feature chunks (`0 B` added to initial main bundle), with modular SCSS files kept below Angular's `10 kB` component style warn budget.
   - Complete Arabic (`ar`, RTL) and English (`en`, LTR) dictionary parity including all 6 Arabic CLDR plural forms with matching `{count}` parameters.

---

## 3. Preserved Functional & Automated Verification Contracts

- **Memories (`S10`):** Private filter-handle persistence across reload/reauth, basic + advanced filters (`ExploreFilters`), 4 view modes (`gallery`, `timeline`, `category`, `book` / `AutomaticReader`), sorting, pagination (`loadMore` / `backPage`), bulk actions (`BulkPanel` with feature-flag gate), inline social favorites/reactions (`Discussion`), `TagsManagerComponent` (rename/merge/delete), and `MemoryRecoveryPanelComponent` (restore + two-partner permanent deletion workflow).
- **Categories (`S13`):** Active & deleted tabs, visibility filter chips (`all`/`visible`/`hidden`), create/edit with duplicate checks & `409` conflict recovery, icon & hex swatch picker + media picker/upload, drag-and-drop & keyboard button reorder with `409` recovery, hide/show toggle, reset default confirmation, impact-checked soft deletion with mandatory replacement when exclusive memories exist, and 30-day recovery panel.
- **Media (`S14`):** Library & recently deleted tabs, server-side search/type/date/sort/pagination, multi-select action bar, 11-state resumable chunked `UploadCenterComponent` with magic-byte validation & checkpoint recovery, controlled `VoiceRecorderComponent` (`audio/wav`, `voice: true`), protected `MediaViewerComponent` (zoom/pan, video/audio playback, safe text preview, original download), `MediaDetailsDrawerComponent` (EXIF/metadata, print DPI, similar matches, dependencies, regenerate derivatives), `MediaGroupingDialogComponent` (smart preview + `POST /media/grouping/accept` handoff), dependency-aware `MediaDeleteDialogComponent`, and fail-closed `403` clearing.

---

## 4. Verification & Sign-Off Status

- **Implementation:** Completed on branch `feature/oc-design-008-phase02-memories-categories-media` with zero new dependencies, zero build warnings, and full `npm run verify` + Playwright Chromium E2E + `@axe` WCAG 2.2 AA green results.
- **Browser Visual Validation (`Build Passed ≠ Experience Approved`):** Verified directly against the production build (`dist/frontend/browser`) across `1440px` (AR RTL + EN LTR) and `375px` (AR RTL) with synthetic JPEG fixtures only.
