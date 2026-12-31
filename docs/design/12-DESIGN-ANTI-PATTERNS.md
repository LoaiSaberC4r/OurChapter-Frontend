# Design Anti-Patterns Reference

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Authoritative catalog of **30 rejected design and engineering-experience practices**, their rationale, required alternatives, bounded exceptions, and review detection signals (§14).

---

## 1. Experience Identity & Visual Craft

### AP-01 — Generic Template-Driven User Experiences
- **Why rejected:** Reduces an intimate couple memory platform into a forgettable boilerplate SaaS shell, breaking Principle 2 (Creative Innovation) and Principle 1 (Emotional Connection).
- **Do instead:** Define a purposeful creative concept, page personality, and living composition rooted in the **Living Memories Experience** for every major surface.
- **Exceptions:** Tier 4 Admin utility tables prioritize clarity and speed over theatrical personality, though they still maintain high craft and unified visual tokens.
- **How to identify in review:** Swap the logo and copy — if the screen looks indistinguishable from a default admin starter kit, it fails.

### AP-02 — Primitive Visual Composition
- **Why rejected:** Flat, unaligned, poorly spaced blocks signal unfinished work and erode trust in a platform entrusted with lifelong memories (Principle 9).
- **Do instead:** Establish crisp typographic scale, intentional negative space, optical alignment, surface depth, and balanced focal hierarchy.
- **Exceptions:** None for shipped screens.
- **How to identify in review:** Inconsistent gutters, cramped headings, arbitrary padding values, uneven card heights, or missing focal anchor.

### AP-03 — Static and Lifeless Major Experiences
- **Why rejected:** Violates the Fundamental Design Principle (*every element contributes to a living page*) by treating emotional milestones as inert form rows.
- **Do instead:** Coordinate typography, photography, lighting, materials, shadows, depth, and restrained motion into a living atmosphere.
- **Exceptions:** Strictly reduced-motion mode (`prefers-reduced-motion: reduce`), neutral error/unavailable recovery screens, and dense operational Admin screens where stillness improves focus.
- **How to identify in review:** Major user-facing experiences show zero atmospheric depth, tactile responsiveness, or visual narrative progression.

---

## 2. Color & Typography

### AP-04 — Random Color Selection
- **Why rejected:** Ad-hoc hex colors break visual coherence, disrupt photography harmony, and create maintenance debt across light/dark themes.
- **Do instead:** Use governed semantic, surface, and atmospheric tokens exclusively; reject unapproved page-specific palettes and the rejected generic brown-and-beige direction (`DD-R01`).
- **Exceptions:** User-selected couple space theme colors or category hex tags strictly bounded by approved backend schemas, paired with guaranteed readable contrast handling.
- **How to identify in review:** Hardcoded hex/RGB values in component SCSS outside approved token files or unapproved palette shifts between routes.

### AP-05 — Poor Text Contrast
- **Why rejected:** Directly violates WCAG 2.2 AA (Hard Quality Gate `HQG-07`) and makes memories painful to read in daylight or low vision.
- **Do instead:** Enforce `>= 4.5:1` contrast for normal text, `>= 3:1` for large text and UI boundaries, and controlled contrast scrims behind text placed over photographs.
- **Exceptions:** Disabled controls and purely decorative elements (never conveying essential meaning).
- **How to identify in review:** Light muted captions on pale surfaces, un-scrimmed text over bright photos, or low-contrast focus borders in browser inspection/axe checks.

### AP-06 — Inconsistent Typography
- **Why rejected:** Mixing unrelated font sizes, weights, and line heights undermines both emotional voice and scannability.
- **Do instead:** Follow the 11 governed typography roles in [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md) with distinct functional vs. expressive treatments and proper Arabic line-height.
- **Exceptions:** Studio book canvas items honoring explicit backend schema-1 generic font selections (`ADR 009`).
- **How to identify in review:** Arbitrary font sizes per component, cramped Arabic line-height clipping dots/diacritics, or expressive handwritten fonts used on form labels/errors.

---

## 3. Motion & Transitions

### AP-07 — Generic Animations Applied Everywhere
- **Why rejected:** Slapping identical `fadeInUp` animations on every block creates monotony and fails Principle 2 (Creative Innovation) and Principle 5 (Cinematic Experience).
- **Do instead:** Design deliberate, concept-specific signature motion for Tier 1 moments and crisp, understated micro-transitions for routine controls.
- **Exceptions:** Simple fades are appropriate for reduced-motion fallbacks and lightweight toast/utility transitions.
- **How to identify in review:** Every screen and card enters with the exact same generic fade/slide regardless of emotional context.

### AP-08 — Motion Without Purpose
- **Why rejected:** Decorative bouncing, floating, or spinning elements distract from photographs and feel gimmicky rather than meaningful.
- **Do instead:** Tie every animation to meaning: spatial continuity, attention guidance, tactile feedback, or genuine storytelling.
- **Exceptions:** Ultra-subtle ambient atmosphere on Tier 1 surfaces that remains calm and pauses under reduced motion.
- **How to identify in review:** Reviewer asks *"What does this movement communicate?"* and there is no clear emotional or functional answer.

### AP-09 — Excessive Motion
- **Why rejected:** Simultaneous competing animations cause visual fatigue, motion sickness, and sluggish frame rates on mobile devices.
- **Do instead:** Choreograph one clear focal movement at a time, cap stagger durations, and keep resting interfaces calm.
- **Exceptions:** None.
- **How to identify in review:** Multiple unrelated zones animating simultaneously, long cascading list staggers, or noticeable frame drops on mobile emulation.

### AP-10 — Abrupt Transitions
- **Why rejected:** Hard flashing cuts between modals, drawers, lightboxes, or state changes jar users out of the nostalgic narrative and break spatial orientation.
- **Do instead:** Use coherent, interruptible, reversible transitions with smooth state handoffs (and clean instant/subtle swaps under reduced motion).
- **Exceptions:** Mandatory immediate security teardown on logout, session revocation, or authorization denial (`ADR 003`), where instant clearing of protected views takes absolute precedence.
- **How to identify in review:** Overlays, state panels, or views snap harshly without continuity or leave layout jumps (`CLS`).

### AP-11 — Unnecessary Animation Delays
- **Why rejected:** Forcing users to wait for slow reveals before reading errors, typing into forms, or clicking buttons turns delight into daily frustration.
- **Do instead:** Keep primary controls immediately interactive, render validation/errors instantaneously, and make signature entrances interruptible and fast on repeat visits.
- **Exceptions:** Intentional server-mandated retry cooldown displays (`429 Retry-After`) — which are transparent functional limits, not decorative delays.
- **How to identify in review:** Returning users wait `> 400–500ms` to focus an input, or validation messages fade in sluggishly after submit.

---

## 4. Feedback & Interaction States

### AP-12 — Unclear Interaction States
- **Why rejected:** Controls without distinct hover, `:focus-visible`, active, selected, busy, or disabled styling leave keyboard and pointer users guessing.
- **Do instead:** Explicitly design and browser-verify every applicable state (`Default`, `Hover`, `Focus`, `Active`, `Disabled`, `Selected`, `Busy`).
- **Exceptions:** Hover states do not apply on touch-only devices, where active/selected/focus clarity carries full weight.
- **How to identify in review:** Tab through the page — any control lacking a clear focus ring or visual press/busy feedback fails.

### AP-13 — Missing Success Feedback
- **Why rejected:** Silent saves or deletions make users repeat actions, causing duplicate submissions or anxiety over lost memories.
- **Do instead:** Provide truthful, accessible confirmation (toast, inline save status, or updated view state) **only after** authoritative server confirmation.
- **Exceptions:** Immediate local reversible visual changes (such as switching a view tab) where the visible UI change itself is unambiguous confirmation.
- **How to identify in review:** Completing a mutation gives zero visible or ARIA-announced confirmation, or celebrates *before* the API responds.

### AP-14 — Missing Error Feedback
- **Why rejected:** Silent failures or swallowed rejections leave users stranded and erode trust in data safety.
- **Do instead:** Handle every failure explicitly (`400`, `401`, `403`, `404`, `409`, `413`, `429`, `5xx`, network/offline) with calm localized recovery guidance while preserving valid input.
- **Exceptions:** Intentional neutral login/access denials that withhold diagnostic cause for security (`ADR 003`), while still displaying a clear, accessible localized denial message.
- **How to identify in review:** Disconnect network or simulate `409`/`500` — if the button stops spinning silently or freezes, it fails.

### AP-15 — Raw Technical Errors
- **Why rejected:** Exposing HTTP stack traces, raw exception strings, internal identifiers, or untranslated server keys confuses users and risks security information leakage.
- **Do instead:** Map all errors to curated Arabic and English human-readable messages through the error/i18n layer without echoing secrets or sensitive proofs.
- **Exceptions:** None in user-facing UI (diagnostic logs remain strictly local/redacted in dev tooling only).
- **How to identify in review:** Untranslated English code strings (`auth.denied`, `TypeError`, `HttpErrorResponse`, raw UUIDs/stack frames) appear in UI banners or toasts.

### AP-16 — Inconsistent Notification Systems
- **Why rejected:** Mixing ad-hoc inline alerts, custom floating divs, browser `alert()`, and conflicting toast positions breaks accessibility and visual polish.
- **Do instead:** Route all transient notifications through one unified accessible notification system with deduplication, ARIA live regions, and consistent dismissal.
- **Exceptions:** Intentional inline validation summaries and route-level restricted/unavailable pages per the Feedback Pattern Selection Matrix ([08-FEEDBACK-AND-INTERACTIONS.md](./08-FEEDBACK-AND-INTERACTIONS.md)).
- **How to identify in review:** Multiple stacked toast styles, native `window.alert`/`confirm`, or unannounced visual-only banners.

### AP-17 — Loading Experiences Without Context
- **Why rejected:** Blank white screens or unlabelled infinite spinners create perceived slowness and mask whether data is loading, empty, or stuck.
- **Do instead:** Show neutral busy regions before authorization resolves, contextual skeletons once authorized, and real determinate progress for uploads/jobs.
- **Exceptions:** Instant sub-100ms local transitions that do not benefit from flashing a skeleton.
- **How to identify in review:** Blank containers during slow network throttling, or an "Empty" state flashing before the API call resolves.

---

## 5. Responsive, Arabic-First & Accessibility

### AP-18 — Desktop-Only Design
- **Why rejected:** Couples frequently relive and upload memories on phones; shrinking desktop columns produces tiny targets, clipped text, and unusable overlays.
- **Do instead:** Intentionally design desktop (`>= 1024px`), tablet (`640–1023px`), and phone (`< 640px`) layouts with touch-friendly `>= 44×44 px` controls and safe virtual-keyboard behavior.
- **Exceptions:** None; even precision tools like Book Studio provide documented mobile sheet & numeric fallbacks (`interaction-states.md`).
- **How to identify in review:** Test at `390×844` and `320px` width — any horizontal page overflow, obscured submit button, or cramped tap target fails.

### AP-19 — English-First Design Followed by Arabic Retrofitting
- **Why rejected:** Violates Principle 11 (Arabic First); patching RTL afterward leaves physical `left`/`right` bugs, awkward mirrored motion, and unnatural Arabic typography.
- **Do instead:** Design in Arabic RTL and English LTR simultaneously from Step 05 onward using CSS logical properties and simultaneous bilingual dictionaries.
- **Exceptions:** None.
- **How to identify in review:** Physical `margin-left`/`padding-right` CSS rules, unmirrored back-arrows in Arabic, or Arabic translations breaking button widths/line wraps.

### AP-20 — Broken Arabic Text Shaping
- **Why rejected:** Splitting Arabic characters into per-letter DOM spans or applying positive `letter-spacing` disconnects joined Arabic letters and corrupts readability (`HQG-07`, `HQG-11`).
- **Do instead:** Keep Arabic words in unbroken text nodes; animate via word/line blocks, directional `clip-path`/masks, or whole-element transitions.
- **Exceptions:** None.
- **How to identify in review:** Inspect Arabic headings and kinetic reveals in browser — disconnected glyphs, clipped diacritics, or reversed punctuation indicate failure.

### AP-21 — Inaccessible Interactions
- **Why rejected:** Violates Hard Quality Gate `HQG-07` (WCAG 2.2 AA) and excludes keyboard and assistive-technology users.
- **Do instead:** Use semantic HTML, CDK focus traps, keyboard shortcuts aligned with reading direction, visible focus rings, focus return, ARIA labels, and color-independent cues.
- **Exceptions:** None.
- **How to identify in review:** Clickable `<div>`/`<span>`, missing `<label>`, lost focus after closing a modal, or failing `@axe` checks.

### AP-22 — Gesture-Only Functionality
- **Why rejected:** Swipe-only carousels, drag-only reordering, or pinch-only zoom exclude keyboard, switch, and desktop users (`HQG-07`).
- **Do instead:** Pair every gesture with explicit, visible or keyboard-accessible button and numeric alternatives delivering identical outcomes.
- **Exceptions:** None.
- **How to identify in review:** Unplug the mouse/touch — if any page turn, reorder, delete, resize, or close cannot be completed by keyboard alone, it fails.

### AP-23 — Uncontrolled Autoplay
- **Why rejected:** Unexpected audio or looping motion startles users, violates browser policies, and disrespects user autonomy and accessibility.
- **Do instead:** Start all audio/video strictly on deliberate user gesture with visible, accessible pause/mute controls.
- **Exceptions:** Subtle, silent CSS atmospheric ambiance that honors `prefers-reduced-motion: reduce`.
- **How to identify in review:** Opening a page, memory, or book reader immediately emits sound or unpausable auto-advancing video without user consent.

---

## 6. Privacy, Trust & Engineering Discipline

### AP-24 — Decorative Exposure of Private Content
- **Why rejected:** Violates Hard Quality Gates `HQG-02`, `HQG-03`, and `HQG-05` by leaking couples' private memories through previews, public showcases, caches, or screenshots.
- **Do instead:** Gate all private media behind verified session/space/resource checks and `Lifecycle`-managed object URLs; use strictly original/licensed synthetic assets on public pages and validation artifacts.
- **Exceptions:** None — absolute zero-tolerance gate.
- **How to identify in review:** Private photos on `/`, preloaded Time Capsule media prior to unlock, private data in `localStorage`/URLs/logs, or real user photos in PR screenshots.

### AP-25 — Manipulative Retention
- **Why rejected:** Streaks, guilt copy, artificial urgency, and dark patterns betray OurChapter's intimate sanctuary mission (Principle 10).
- **Do instead:** Earn return visits through genuine rediscovery features (On This Day, Yearly Reviews, sealed Time Capsules) and emotional craft.
- **Exceptions:** Factual countdowns strictly tied to approved backend constraints (e.g., advisory Time Capsule unlock date, 24 h export/proposal expiry, 72 h invite expiry, 30-day recovery window).
- **How to identify in review:** Copy shaming inactivity, streak counters, fake urgency timers, or disguised notification opt-ins.

### AP-26 — Unnecessary Dependencies
- **Why rejected:** Bloats initial bundles (threatening `angular.json` `750 kB` warn / `1 MB` error budgets), widens supply-chain/audit risk, and introduces CSP friction (`ADR 001`, `ADR 003`).
- **Do instead:** Exhaust native CSS, WAAPI, Angular Signals/CDK, and existing dependencies first; require comparative POC + audit + Product Owner approval for any new package.
- **Exceptions:** Approved, audited dependencies recorded in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md).
- **How to identify in review:** Adding a heavy animation/UI library for effects achievable cleanly in native CSS/Angular.

### AP-27 — Premature Abstractions
- **Why rejected:** Speculative generic engines and multi-layer wrappers over unused hooks bloat maintenance cost and obscure simple Angular code.
- **Do instead:** Extract shared primitives only when real cross-surface reuse exists, keeping pages and API orchestration cleanly outside `src/app/shared/` (`docs/architecture.md`).
- **Exceptions:** Core horizontal infrastructure explicitly planned and approved (such as a unified toast service or governed token layer).
- **How to identify in review:** Single-use "frameworks" or generic wrapper components with complex unused configuration flags.

### AP-28 — Duplicated Design Systems
- **Why rejected:** Parallel local button/modal/toast/token copies across features create visual drift, inconsistent accessibility, and broken theming.
- **Do instead:** Extend or refine the authoritative shared system under `src/styles/` and `src/app/shared/` (within approved scope) so every screen benefits consistently.
- **Exceptions:** Isolated development proof harnesses under `src/dev/` explicitly excluded from production bundles.
- **How to identify in review:** Feature folders redefining their own `:root` tokens, custom modal focus traps, or separate notification containers.

---

## 7. Verification & Governance

### AP-29 — Unverified Visual Quality Claims
- **Why rejected:** Claiming "smooth animations," "great mobile layout," or "perfect Arabic RTL" solely from reading SCSS/HTML code hides real rendering defects and violates honest reporting (`HQG-12`).
- **Do instead:** Inspect the running app in a browser across required viewports, directions, and states, and attach honest evidence — or explicitly mark Visual Validation `Not verified`.
- **Exceptions:** Pure documentation-only tasks (`OC-DESIGN-001`) that make no runtime UI changes and state that boundary explicitly.
- **How to identify in review:** Delivery report claims visual/UX quality with zero browser inspection notes or synthetic screenshots.

### AP-30 — Treating a Successful Build as Design Approval
- **Why rejected:** **`Build Passed ≠ Experience Approved`**. Passing `ng build` and unit tests proves compilation and logic, NOT emotional craft, visual hierarchy, Arabic typography, or PO approval.
- **Do instead:** Complete all applicable dimensions of the Permanent Definition of Done (Creative, Visual, Functional, Documentation) and obtain Product Owner approval at required gates.
- **Exceptions:** None.
- **How to identify in review:** Concluding a UI redesign task with only build/test logs and no design review, browser validation, or approval gate check.
