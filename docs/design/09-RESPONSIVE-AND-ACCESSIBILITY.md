# Responsive, Arabic-First & Accessibility System

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Arabic-First bilingual architecture (§6.11), Responsive Experience System (§8.10), and WCAG 2.2 AA Accessibility System (§8.11).
- **Authoritative Technical References:** [docs/adr/004-localization.md](../adr/004-localization.md), [docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md), [src/styles/accessibility.scss](../../src/styles/accessibility.scss).

---

## 1. Arabic-First Bilingual Experience Architecture

### 1.1 Arabic as a First-Class Default

- **Constitutional Priority:** In the OurChapter Design Constitution, **Arabic (`ar`, RTL) is the default application language** and **English (`en`, LTR) is the secondary supported language.**
- **Open Implementation Alignment (`CONFLICT-01` / `DD-P04`):** Existing [docs/adr/004-localization.md](../adr/004-localization.md) and [src/app/core/i18n/i18n.ts](../../src/app/core/i18n/i18n.ts) currently fall back to English (`en`) when no `oc.locale` is saved and the browser language is non-Arabic. Changing runtime fallback is out of scope for `OC-DESIGN-001` and awaits explicit Product Owner confirmation before modifying code or superseding `ADR 004`.
- **Design-Time Mandate:** Every new concept, layout sketch, typography pairing, motion choreography, and visual review **MUST** begin in **Arabic RTL** alongside **English LTR** — **NEVER** designed English-first with Arabic retrofitted afterward.

### 1.2 Bilingual & Directional Requirements

- **Simultaneous Parity:** Ship Arabic and English dictionary messages together with matching keys, interpolation parameters, and plural rules (verified by `npm run check:i18n`).
- **Logical Layout Everywhere:** Use CSS logical properties exclusively (`inline-size`, `padding-inline`, `inset-inline-start`, `text-align: start`) so RTL/LTR layouts mirror cleanly without duplicate override hacks.
- **Selective Mirroring:**
  - **MUST mirror:** Navigation layout, reading flow, breadcrumbs, steppers, directional chevrons/arrows, swipe/slide transition directions, arrow-key navigation.
  - **MUST NOT mirror:** User photographs, book illustrations, physical Studio canvas coordinates (`ADR 009`), media playback/scrubber controls, checkmarks, numeric tokens, technical codes.
- **User Content & Temporal Fidelity:**
  - **MUST NOT** automatically translate user-generated content (titles, stories, comments, captions, place names) without an explicitly approved requirement.
  - Isolate mixed-direction user text, names, dates, and identifiers with `<bdi>` or `dir="auto"`.
  - Preserve Gregorian civil dates (`YYYY-MM-DD`, formatted at UTC midnight without shifting calendar days) and render instants in the active account IANA time zone (`ADR 004`).
- **In-Place Language Switching:** Switching language **MUST** preserve current route, focus, and unsaved form buffers without losing edits. Persistent anonymous locale preference uses `oc.locale` only; authenticated account preferences persist via the full `PUT /api/v1/account` contract (`ADR 003`, `ADR 004`).

---

## 2. Responsive Experience System

Desktop, tablet, and mobile experiences **MUST** be intentionally designed for their viewport and input modalities — **NEVER** produced by blindly shrinking a desktop layout.

### 2.1 Intentional Breakpoint Strategy

Align with the repository's established responsive boundaries ([docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md)):

| Viewport Tier | Width Range | Intentional Experience Adaptation |
| --- | --- | --- |
| **Desktop** | `>= 1024px` (with expanded Studio workspace at `>= 1440px`) | Rich editorial composition, atmospheric framing, sidebar/rail navigation, multi-column galleries, two-page book spreads |
| **Tablet** | `640px – 1023px` | Balanced intermediate reading rhythm, collapsible navigation, adapted column density, single-page or comfortable spread viewing |
| **Phone** | `< 640px` | Focused vertical flow, thumb-reachable navigation (compact header / bottom destinations / More drawer), 1–2 photo columns, sheet-based inspectors, simplified decorative motion |

### 2.2 Multi-Modality & Device Constraints

- **Input Parity:** Every core capability **MUST** work seamlessly across **touch**, **keyboard**, and **mouse/pointer** — never relying exclusively on hover tooltips, drag-and-drop, or touch swipes.
- **Virtual Keyboards & Orientation:** Forms (especially Auth, Memory Composer, Settings) **MUST** keep active inputs and primary submit actions reachable when mobile virtual keyboards open or orientation switches between portrait and landscape.
- **Overflow Control:** Zero unintended horizontal page scroll at `320px–390px` phone widths or at `200%` desktop zoom; wide administrative/data tables **MUST** scroll locally within a contained region.
- **Touch Targets:** Interactive controls (buttons, inputs, links, chips, nav items) **MUST** target `>= 44×44 px` at default zoom (exceeding WCAG 2.2 AA `24×24 px` minimum target floor) with comfortable spacing to prevent mis-taps.
- **Adaptive Complexity:** Mobile experiences **MAY** streamline ambient atmospheric layers or heavy depth effects to protect frame rate and battery life, while retaining the page's recognizable creative identity, typography voice, and emotional warmth.

---

## 3. Accessibility System (Hard Quality Gate — WCAG 2.2 AA)

**Accessibility is a non-negotiable Hard Quality Gate.** No level of visual beauty or creative innovation can compensate for an accessibility failure.

### 3.1 Mandatory WCAG 2.2 AA Requirements

| Requirement | Concrete Standard |
| --- | --- |
| **Contrast** | `>= 4.5:1` for normal text; `>= 3:1` for large text, icons conveying meaning, form boundaries, and focus indicators |
| **Keyboard Navigation** | Full keyboard access to every control, logical tab order aligned with RTL/LTR reading order, skip-to-content link, zero keyboard traps, one active navigation variant focusable at a time |
| **Visible Focus & Focus Return** | Unmistakable `:focus-visible` indicator with clear offset; modal/drawer/lightbox/sheet close **MUST** return focus to the opener (or page heading after route transition) |
| **Semantic HTML & Landmarks** | Native `<button>`, `<a>`, `<input>`, `<dialog>`, `<table>`, proper heading hierarchy (`h1`→`h2`→`h3`), clear landmarks (`header`, `nav`, `main`), no clickable `<div>` anti-patterns |
| **Screen-Reader Compatibility** | Meaningful localized names/labels, clean unbroken text exposure on kinetic headings, `aria-current`, `aria-expanded`, `aria-busy`, and polite/assertive live announcements without spam |
| **Accessible Forms & Validation** | Explicit `<label>` associations, `aria-describedby` for hints/errors, `aria-invalid`, accessible error summaries, automatic focus on first invalid field on failed submit |
| **Accessible Overlays** | Focus containment (CDK focus trap / native dialog), `Escape` cancels safely, backdrop click never destroys unsaved work silently |
| **Reduced Motion** | Complete parity under `prefers-reduced-motion: reduce`; zero hidden/stuck elements; instant or gentle fade replacements |
| **Text Scaling & Reflow** | Legible and operable at `200%` zoom without overlapping controls, clipped Arabic diacritics, or lost actions |
| **Touch Targets** | `>= 44×44 px` target for primary interactive controls; WCAG 2.2 AA `24×24 px` hard minimum |
| **Non-Color Status Cues** | Status, errors, favorites, selections, and badges **MUST** combine text/iconography with color — never color alone |
| **Gesture & Motion Alternatives** | Every swipe, drag, pinch, or tilt interaction **MUST** provide explicit button/keyboard/numeric alternatives; zero information conveyed exclusively through animation |
| **High Contrast / Forced Colors** | Preserve control borders, focus outlines, and icon visibility under `@media (forced-colors: active)` |

### 3.2 Accessibility Verification Honesty Rule

Automated scans (such as `@axe-core/playwright` via `npm run test:accessibility`) are mandatory regression guards, **NOT** proof of full WCAG 2.2 AA conformance. Future UI changes **MUST** pair automated checks with manual browser inspection across keyboard navigation, Arabic RTL & English LTR, narrow mobile viewports, `200%` zoom, and `prefers-reduced-motion: reduce` — and honestly report any untested assistive technology (e.g., physical screen-reader hardware checks).
