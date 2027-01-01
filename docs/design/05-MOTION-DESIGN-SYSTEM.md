# Motion Design System Philosophy

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Comprehensive motion philosophy, categories, choreography, accessibility, performance, and technical feasibility rules (§8.4).
- **Dependency Notice (`DD-P03`):** **NO animation library is approved or installed by `OC-DESIGN-001`.** Future motion work **MUST** start with native CSS, Web Animations API (WAAPI), and Angular capabilities unless a targeted POC demonstrates a clear need and obtains explicit Product Owner approval for any dependency.

---

## 1. Core Motion Philosophy

Motion in OurChapter is **meaningful choreography that brings memories to life** — never an exhibition of animation tricks and never a monotonous blanket of generic fades and slides.

Every motion choice **MUST** satisfy at least one legitimate design purpose:

1. **Communicate Meaning:** Clarify spatial relationships, state changes, causality, or continuity.
2. **Guide Attention:** Direct the eye smoothly toward the primary memory, prompt, or active feedback.
3. **Provide Tactile Feedback:** Confirm press, drag, save, favorite, selection, or rejection cleanly.
4. **Enrich Emotional Storytelling:** Evoke physical grace (settling like a photograph, turning like a page, lifting into focus) on signature experiences.

### Core Bans

- **MUST NOT** rely exclusively on generic opacity fade / `translateY(10px)` slide effects for major signature experiences.
- **MUST NOT** animate merely to show off animation capability or keep every element on screen constantly moving.
- **MUST NOT** introduce blocking animation delays before users can read validation messages, fill forms, or perform primary actions.
- **MUST NOT** animate false success states before authoritative server confirmation.

---

## 2. Motion Categories (14 Governed Types)

| # | Category | Role & Guidance | Proportionality |
| --- | --- | --- | --- |
| 1 | **Ambient Motion** | Subtle living atmosphere (slow light drift, gentle depth breath). **MUST** stay calm, ultra-low-distraction, and pause/stop cleanly under reduced motion or background tab state. | Tier 1 signature surfaces only; never in Admin or dense editors |
| 2 | **Signature Motion** | The defining movement expressing a major page's creative personality. **MUST** be unique to the concept, interruptible, and documented in the page spec. | Tier 1 surfaces (Mode A) |
| 3 | **Cinematic Sequences** | Choreographed multi-step entrance or reveal pacing (atmosphere → focal memory → typography → controls). **MUST** remain fast enough for immediate engagement and graceful on repeat visits. | Tier 1 signature moments |
| 4 | **Page Transitions** | Continuity across routes so navigation feels like moving through chapters, not hard flashing cuts. **MUST** preserve scroll/focus hygiene and cancel cleanly on rapid navigation. | Global / route boundaries |
| 5 | **Shared-Element Transitions** | Visual continuity when a photo, memory card, or book cover opens into detail/reader/lightbox. **MUST** degrade cleanly when cross-element geometry is unavailable or reduced motion is active. | Photo-first & book surfaces |
| 6 | **Micro-interactions** | Crisp tactile responses on press, focus, toggle, reaction, favorite, chip removal. **MUST** feel immediate and proportionate. | Global |
| 7 | **Layout Transitions** | Smooth reflow when filtering, expanding panels, collapsing drawers, or reordering items so the user never loses spatial orientation. | Workspaces, Explorer, Studio |
| 8 | **Feedback Animations** | Calm confirmation, subtle shake/highlight on validation error, toast entry/exit. **MUST** complement clear localized text + ARIA live announcements. | Global |
| 9 | **Loading Animations** | Contextual shimmer/skeleton/progress motion signaling real ongoing work without implying completion. | Global async states |
| 10 | **Photography Reveals** | Respectful progressive reveal once authorized image bytes are ready (never revealing unauthorized/private frames). | All photo surfaces |
| 11 | **Scroll-Driven Motion** | Depth parallax, timeline milestone focus, or progressive chapter storytelling tied strictly to scroll position without scroll-jacking. | Long-form storytelling / Timeline / Journey |
| 12 | **Physical Object Movement** | Coherent lift, settle, drag inertia, or book-page turn physics matching material weight. | Books, Studio, interactive keepsake cards |
| 13 | **Depth & Perspective** | Subtle Z-axis layering, modal backdrop recession, or gentle tilt tied to clear spatial hierarchy. | Tier 1 & Reader/Book surfaces |
| 14 | **Meaningful Celebrations** | Restrained, emotionally warm moments for rare milestones (e.g., creating a couple space, sealing a capsule, publishing a book). **MUST NEVER** trap the user or fire on routine saves. | Rare milestone completions only |

---

## 3. Motion Design Principles

### 3.1 Duration, Easing & Pacing

- **Micro-interactions & UI State Changes:** Crisp and immediate (typically `100ms–220ms`) so controls never feel sluggish.
- **Spatial Transitions & Panels:** Deliberate yet responsive (typically `220ms–400ms`), scaled to travel distance and surface area.
- **Signature / Cinematic Reveals:** Expressive yet bounded (typically `400ms–750ms` total perceived settle), with primary controls becoming usable without artificial lockouts.
- **Easing:** Prefer natural, physically weighted curves (gentle deceleration on arrival, crisp exit acceleration, calm spring-like settle without cartoony bounce unless deliberately justified). Avoid robotic linear easing except for continuous progress bars or scroll-linked scrubbers.

### 3.2 Sequencing & Choreography

- Staggered lists/elements **MUST** cap total stagger delay so long lists never trickle in slowly (e.g., animate only the initial visible viewport items with tight intervals).
- Related elements **SHOULD** move along a shared focal axis rather than colliding from conflicting directions.

### 3.3 Direction-Aware Motion (RTL & LTR)

- Spatial navigation motion (next/previous page, step wizards, drawers entering from inline-start/inline-end, directional arrows, breadcrumb flows) **MUST** respect active document direction (`dir="rtl"` for Arabic, `dir="ltr"` for English).
- **Direction-Invariant Motion (MUST NOT Mirror):** Physical Book Studio canvas coordinates (`ADR 009`), photographic framing, media timeline scrubbing, vertical scroll reveals, and radial/depth zoom transitions.

### 3.4 Interruptibility, Reversibility & Repeated Use

- Every non-trivial transition **MUST** be **interruptible** (rapid clicks, route changes, Escape key, or reverse toggles cleanly reverse or cancel mid-flight without stuck states or ghost overlays).
- **Reversibility:** Opening and closing a lightbox, drawer, dialog, or detail view **SHOULD** feel like inverse physical gestures.
- **Repeated-Use Respect:** Returning to a familiar screen within a session **SHOULD** avoid replaying heavy ceremonial entrances that slow down daily work.

---

## 4. Reduced Motion, Mobile Adaptation & Performance

### 4.1 Reduced Motion (`prefers-reduced-motion: reduce`) — Hard Requirement

- Respecting `prefers-reduced-motion: reduce` is mandatory (building on [src/styles/accessibility.scss](../../src/styles/accessibility.scss)).
- Under reduced motion:
  - **MUST** eliminate parallax, spatial sliding/zooming sweeps, ambient loops, scroll-linked motion, and decorative kinetic typography.
  - **MUST** preserve functional state clarity via instant swaps or ultra-subtle opacity dissolves where appropriate (and keep essential determinate progress indicators clearly readable without spinning illusions).
  - **MUST NEVER** hide or leave content stuck at `opacity: 0` when animations are suppressed.

### 4.2 Mobile & Device Capability Adaptation

- Mobile viewports and touch devices **SHOULD** simplify decorative motion depth (e.g., disable pointer-hover tilts, reduce heavy blur layers, tighten travel distances) while preserving the experience's creative identity.
- Never hijack native touch scrolling, pinch-zoom, or browser back-swipe gestures.

### 4.3 Lifecycle, Cleanup & Performance Engineering

- **Compositor-First:** Prefer GPU-composited properties (`transform`, `opacity`, `clip-path` where measured performant). Avoid animating layout-triggering properties (`width`, `height`, `top`, `left`, `margin`) or large dynamic `box-shadow`/`backdrop-filter` sweeps during active interaction.
- **Lifecycle Cleanup:** Every programmatic animation (`requestAnimationFrame`, Web Animations API, `IntersectionObserver`, scroll listener, timer) **MUST** be torn down cleanly on component destroy, route departure, and `Lifecycle` session invalidation ([docs/security/session-and-data-lifecycle.md](../security/session-and-data-lifecycle.md)) — leaving zero leaked frames or post-denial visual callbacks.
- **Performance Target:** Smooth frame delivery on mid-tier mobile and desktop hardware; zero layout thrashing; strict adherence to `angular.json` bundle and component style budgets.

---

## 5. Technical Feasibility & POC Gate

- Before committing a Mode A page specification to complex choreography (e.g., shared-element morphs, physical book page turns, scroll-linked storytelling, or SVG ink/handwriting reveals), the team **MUST** validate feasibility during **Step 10** of [10-MANDATORY-DESIGN-WORKFLOW.md](./10-MANDATORY-DESIGN-WORKFLOW.md).
- When real uncertainty exists around frame rate, Arabic shaping, Safari/WebKit compatibility, or CSP compliance, run a **bounded, isolated technical POC** (kept strictly under development/proof boundaries — never shipping proof code into production bundles).
- Introducing any external animation library requires a documented comparative rationale, bundle/CSP/license audit, and explicit Product Owner approval recorded in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md).

---

## 9. Permanent Constitutional Rule — Slow Calligraphic Reveal & Bi-Directional Enter/Exit Scroll Choreography (`DD-017`)

Approved by the Product Owner on `2027-01-01` as a mandatory rule across all redesigned Mode A experiences (Landing, Auth, Onboarding, Profile, Security, Home, Space Settings, and all subsequent redesigned screens):

1. **Unrushed Emotional Writing Pace:** Expressive headings, whispers, and narrative descriptions **MUST NOT** flash in abruptly. They **MUST** unfold at a savor-worthy calligraphic cadence (`1250ms–1850ms`) via `<oc-living-text>` (`reveal="ink"` with moving golden pen-tip spark, or `reveal="curtain"` masked blur-to-focus with golden glint), staggered cleanly across emblem → whisper → heading → narrative → interactive content.
2. **Viewport-Gated Arrival (No Wasted Off-Screen Plays):** Below-the-fold sections **MUST** wait until scrolled into the viewport (`[ocScrollAwaken]`) before playing their writing choreography so users witness every section come alive in real time.
3. **Bi-Directional Enter (`↓` & `↑`) AND Professional Exit / Departing Motion:**
   - **Entering (Scroll Down `↓`):** New sections rise smoothly from below with soft focus-pull (`is-entering-down`) while their text writes slowly.
   - **Returning (Scroll Up `↑`):** Revisited sections glide gently downward from above (`is-entering-up`) and re-awaken their living text calmly.
   - **Departing / Leaving (`is-departing-top` / `is-departing-bottom`):** Sections scrolling out of the viewport **MUST** recede gracefully in depth (`scale(0.972)` + directional drift + subtle dreamy blur `1.4px`) rather than clipping harshly off-screen, returning to crystal focus the moment the user stops inside or returns to them.
4. **Hard Safety Boundaries:** Resting opacity remains `1` (`@axe` WCAG 2.2 AA contrast safe); validation/error/ARIA announcements remain instant (`0ms`); connected Arabic script is never split into per-character DOM nodes; all scroll/writing motion disables immediately under `prefers-reduced-motion: reduce`.
