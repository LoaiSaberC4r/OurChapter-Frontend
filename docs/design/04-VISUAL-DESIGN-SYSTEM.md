# Visual Design System, Emotional Color, Lighting & Materials

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Philosophy, responsibilities, constraints, and future implementation standards for **Visual Design (§8.1)**, **Emotional Color (§8.2)**, **Lighting & Atmosphere (§8.5)**, and **Materials, Depth & Physicality (§8.6)**.
- **Non-Implementation Notice:** This document establishes design principles only. **NO final color palette tokens, NO final font families, and NO SCSS changes are approved or implemented by `OC-DESIGN-001`.** Current runtime tokens remain in [src/styles/tokens.scss](../../src/styles/tokens.scss) and [docs/ui-ux/design-system.md](../ui-ux/design-system.md) until formally superseded (`DD-P01`, `DD-P02`).

---

## 1. Visual Design System Principles

### 1.1 Hierarchy, Composition & Layout

- Every screen **MUST** establish an unmistakable focal hierarchy (primary emotional anchor → supporting narrative/context → primary action → secondary metadata).
- Composition **SHOULD** use deliberate asymmetry, breathing room, and editorial rhythm where appropriate to the page personality — rather than monotonous uniform card grids across every surface.
- Layout primitives **MUST** use CSS logical properties (`inline-size`, `block-size`, `margin-inline`, `padding-block`, `inset-inline-start`) so Arabic RTL and English LTR flow naturally without directional hacks.
- Shared components **MUST** provide structural, behavioral, and accessibility consistency without forcing every page to look like the same generic template.

### 1.2 Spacing, Surfaces, Borders & Shapes

- Future design tokens **MUST** establish a disciplined spacing scale, surface elevation hierarchy (canvas → base surface → elevated layer → floating overlay), border hairlines, and corner radius grammar.
- Spacing **SHOULD** feel generous around photographs and emotional storytelling, while tightening proportionally in precision workspaces (Studio inspectors, media pickers, admin tables).
- Borders and dividers **SHOULD** remain subtle; prefer tonal shifts, soft light separation, and spacing over heavy boxed outlines unless high-contrast mode (`forced-colors: active`) or form control affordance requires explicit boundaries.
- Interactive control boundaries (inputs, buttons, focus targets) **MUST** preserve clear non-text contrast (`>= 3:1` WCAG 2.2 AA).

### 1.3 Design Tokens & Shared Architecture

- All future visual tokens (color, elevation, blur, radius, spacing, lighting, motion timing) **MUST** live in centralized SCSS/CSS custom properties under `src/styles/` rather than scattered magic values in page stylesheets.
- Shared UI primitives under `src/app/shared/` **MUST** stay decoupled from pages, API orchestration, and `SessionCoordinator` (preserving [docs/architecture.md](../architecture.md)).
- Visual styles **MUST** respect `angular.json` component style budgets (`10 kB` warn / `18 kB` error per component) and initial bundle budgets (`750 kB` warn / `1 MB` error).

### 1.4 Iconography

- Icons **MUST** share consistent stroke weight, optical sizing, corner geometry, and visual tone across the application (current baseline uses `@lucide/angular` with ISC/MIT notices; original custom SVGs **MUST** be authored cleanly with clear licensing/attribution).
- Directional icons (arrows, chevrons, back/next, reading-order cues) **MUST** mirror in RTL; non-directional icons (playback controls, checkmarks, media symbols, physical orientation markers) **MUST NOT** mirror.
- Icon-only interactive controls **MUST** have accessible localized labels and meet minimum touch-target dimensions.

---

## 2. Emotional Color System Philosophy

> **Governance Lock (`DD-P01`, `DD-R01`):** Final color tokens are **NOT** established in `OC-DESIGN-001`. When a future dedicated task proposes the Nostalgic Dreamscape token set, it **MUST** follow every requirement below and obtain explicit Product Owner approval before modifying `src/styles/tokens.scss`.

### 2.1 Core Color Principles

- **Emotional Alignment:** Future brand, surface, and accent colors **MUST** evoke modern nostalgia, warmth, intimacy, and dreamlike atmosphere while remaining contemporary and dignified.
- **Explicit Rejection of Cliché Palettes (`DD-R01`):** Future color systems **MUST NOT** default to the rejected generic brown-and-beige or faux-sepia aesthetic. *(Note: the existing Phase 0–05 brown-and-beige tokens in `src/styles/tokens.scss` remain untouched in runtime code during `OC-DESIGN-001` solely as the pre-redesign baseline until replaced by an approved token decision.)*
- **Photography Compatibility:** Canvas and surface colors **MUST** allow couples' diverse real-world photographs (warm indoor shots, vibrant outdoor landscapes, night scenes, black-and-white prints) to shine without color clash or muddy tints.
- **Systemic Consistency:** Pages **MUST NOT** invent arbitrary ad-hoc palettes; contextual atmospheric variations **MUST** derive from governed semantic/atmospheric tokens.

### 2.2 Semantic, Surface & Contrast Requirements

- **Token Roles:** The future color architecture **MUST** separate:
  - **Brand & Accent tokens** (primary expressive anchor, secondary atmospheric accents, restrained highlight tones)
  - **Surface & Depth tokens** (canvas backdrop, primary card/sheet, elevated layer, translucent glass overlay, scrim)
  - **Text & Ink tokens** (primary ink, secondary narrative text, muted metadata, inverse text on dark/photo surfaces)
  - **Semantic Status tokens** (success, warning, danger/error, info, neutral/disabled)
  - **Focus & Interactive State tokens** (distinct high-visibility focus ring, hover/active/selected states)
- **Hard Contrast Floor:** Applicable body text, UI labels, buttons, form controls, and status indicators **MUST** meet **WCAG 2.2 AA** contrast (`>= 4.5:1` normal text, `>= 3:1` large text and UI components/focus boundaries) in both light and dark environments where dark mode is supported.
- **Gradients:** Gradients **MAY** build subtle atmospheric light fields or photo legibility scrims, and **MUST NEVER** compromise text contrast or create loud decorative noise.
- **Light & Dark Environments:** Both light and dark themes (where supported, e.g., Book Reader or future global themes) **MUST** be designed intentionally with adapted lighting, elevation, and contrast — never produced via naive color inversion.

---

## 3. Lighting & Atmosphere System Philosophy

Lighting transforms flat UI planes into a living emotional space.

### 3.1 Lighting Dimensions

- **Ambient Lighting:** Soft, low-contrast atmospheric wash that gives a page warmth, depth, and quiet mood without muddying typography or photos.
- **Directional Lighting:** Consistent implied light direction across a viewport so highlights, top-edge glints, and cast shadows agree spatially.
- **Focus Lighting:** Subtle illumination or calm backdrop softening that draws attention toward an active photograph, opened memory, focused sheet, or modal dialog.
- **Highlights & Reflections:** Restrained surface sheen or edge highlights on elevated glass/print surfaces — never harsh glare or illegible bloom.
- **Dynamic Shadows:** Elevation-responsive shadows that tighten when an object rests and soften/expand gently when lifted or interacted with.
- **Contextual Environments:** Atmosphere **MAY** shift subtly with surface purpose (e.g., serene stillness on a sealed Time Capsule, theater-like focus in Book Reader, crisp clarity in Settings/Admin) while staying unified in design language.

### 3.2 Lighting Constraints

- Lighting effects **MUST NEVER** reduce text contrast below WCAG 2.2 AA or obscure photographic detail.
- Atmospheric layers **MUST** be GPU-conscious (avoiding large animated `filter: blur()` or full-viewport repaints on low-end mobile devices) and **MUST** degrade gracefully under `prefers-reduced-motion: reduce` and `prefers-reduced-transparency` / `forced-colors: active`.

---

## 4. Materials, Depth & Physicality System Philosophy

OurChapter evokes tangible memory-keeping objects — photo prints, archival pages, glass frames, fine ink, soft linen/paper — through **modern, restrained materiality**.

### 4.1 Material & Spatial Principles

- **Material Consistency:** Each physical metaphor (e.g., translucent glass navigation bar, crisp archival print card, layered book spread) **MUST** behave consistently in translucency, edge treatment, shadow depth, and motion weight wherever used.
- **Coherent Layering & Depth:** Z-axis elevation **MUST** follow a clear spatial hierarchy (backdrop → ambient atmosphere → content plane → interactive objects → sticky chrome → overlays/dialogs/toasts).
- **Believable Physicality:** Where perspective, lift, tilt, or page physics are used, shadow softness, highlight shift, and easing **MUST** behave coherently together. Applying a generic box-shadow or an arbitrary `rotate(2deg)` **MUST NOT** be claimed as "physical realism."
- **Purpose-Fit Metaphors:** Do **NOT** force the same physical material (e.g., polaroid tilts or paper grain) onto every screen. Choose materiality that genuinely fits the screen's emotional and functional job.
- **Subtle Texture:** Fine tactile texture (where used) **MUST** stay lightweight (no heavy bitmap bloat), crisp on high-DPI displays, and never interfere with legibility or image compression quality.
- **Spatial Continuity:** Moving from a summary object to its detailed view **SHOULD** preserve spatial logic (opening, expanding, or gliding into focus rather than visually teleporting).
