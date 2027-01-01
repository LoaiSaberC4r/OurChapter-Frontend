---
trigger: model_decision
description: Use when designing, implementing, styling, animating, localizing, or reviewing any OurChapter frontend UI, SCSS, typography, media, feedback, responsive, or accessibility surface.
---

# OurChapter UI & Living Memories Guardrails

When working on any user-facing frontend experience, enforce these concise guardrails and read the linked authoritative specifications as needed:

- **Visual, Color, Lighting & Materials** ([04-VISUAL-DESIGN-SYSTEM.md](../../docs/design/04-VISUAL-DESIGN-SYSTEM.md)): Avoid generic templates, random hex values, and the rejected brown-and-beige/sepia cliché (`DD-R01`). Do not invent or ship unapproved final color tokens (`DD-P01`).
- **Living Typography & Arabic Shaping** ([06-LIVING-TYPOGRAPHY.md](../../docs/design/06-LIVING-TYPOGRAPHY.md)): Never split Arabic characters into per-letter spans or break ligatures/diacritics. Expressive headings, whispers, and narrative copy **MUST** enter with slow, savor-worthy calligraphic writing (`1.25s–1.85s` `<oc-living-text>` ink-brush + golden pen-tip spark or curtain focus-pull, `DD-017`) coupled to viewport entry. Keep validation/errors/ARIA announcements immediate with zero animation delay. Use approved bilingual typography (`DD-011`).
- **Meaningful Motion & Enter/Exit Scroll Choreography** ([05-MOTION-DESIGN-SYSTEM.md](../../docs/design/05-MOTION-DESIGN-SYSTEM.md)): Every redesigned content section **MUST** implement **both creative Scroll-In (`↓`/`↑`) and professional Scroll-Out/Departing depth choreography** (`[ocScrollAwaken]`, `DD-017`) plus animated symbolic block emblems, while preserving resting `opacity: 1` (WCAG 2.2 AA safe), full `prefers-reduced-motion: reduce` parity, and clean lifecycle teardown. Do not install animation libraries without a POC and PO approval (`DD-P03`).
- **Photo-First & Private Media Safety** ([07-PHOTO-AND-MEDIA-EXPERIENCE.md](../../docs/design/07-PHOTO-AND-MEDIA-EXPERIENCE.md)): Never expose private media in public views, previews, sealed capsules, storage, URLs, logs, or screenshots; never apply destructive filters over user photos.
- **Truthful Feedback & Micro-Interactions** ([08-FEEDBACK-AND-INTERACTIONS.md](../../docs/design/08-FEEDBACK-AND-INTERACTIONS.md)): Cover all applicable states (loading, empty, error, offline, validation, 409 conflict, restricted, unavailable). Never display raw technical errors or celebrate success before server confirmation.
- **Arabic First, Responsive & WCAG 2.2 AA** ([09-RESPONSIVE-AND-ACCESSIBILITY.md](../../docs/design/09-RESPONSIVE-AND-ACCESSIBILITY.md)): Design Arabic RTL and English LTR together using CSS logical properties; support desktop, tablet, and phone intentionally with keyboard/touch/pointer parity and `>= 44×44 px` target guidance.
- **Anti-Patterns Check** ([12-DESIGN-ANTI-PATTERNS.md](../../docs/design/12-DESIGN-ANTI-PATTERNS.md)): Reject all 30 documented anti-patterns before requesting review.
