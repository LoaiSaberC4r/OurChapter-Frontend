---
trigger: model_decision
description: Use when designing, implementing, styling, animating, localizing, or reviewing any OurChapter frontend UI, SCSS, typography, media, feedback, responsive, or accessibility surface.
---

# OurChapter UI & Living Memories Guardrails

When working on any user-facing frontend experience, enforce these concise guardrails and read the linked authoritative specifications as needed:

- **Visual, Color, Lighting & Materials** ([04-VISUAL-DESIGN-SYSTEM.md](../../docs/design/04-VISUAL-DESIGN-SYSTEM.md)): Avoid generic templates, random hex values, and the rejected brown-and-beige/sepia cliché (`DD-R01`). Do not invent or ship unapproved final color tokens (`DD-P01`).
- **Living Typography & Arabic Shaping** ([06-LIVING-TYPOGRAPHY.md](../../docs/design/06-LIVING-TYPOGRAPHY.md)): Never split Arabic characters into per-letter spans or break ligatures/diacritics. Keep validation/errors/ARIA announcements immediate with zero animation delay. Do not adopt unapproved font families (`DD-P02`).
- **Meaningful Motion** ([05-MOTION-DESIGN-SYSTEM.md](../../docs/design/05-MOTION-DESIGN-SYSTEM.md)): Choreograph purposeful, interruptible, direction-aware motion with full `prefers-reduced-motion: reduce` parity and clean lifecycle teardown. Do not install animation libraries without a POC and PO approval (`DD-P03`).
- **Photo-First & Private Media Safety** ([07-PHOTO-AND-MEDIA-EXPERIENCE.md](../../docs/design/07-PHOTO-AND-MEDIA-EXPERIENCE.md)): Never expose private media in public views, previews, sealed capsules, storage, URLs, logs, or screenshots; never apply destructive filters over user photos.
- **Truthful Feedback & Micro-Interactions** ([08-FEEDBACK-AND-INTERACTIONS.md](../../docs/design/08-FEEDBACK-AND-INTERACTIONS.md)): Cover all applicable states (loading, empty, error, offline, validation, 409 conflict, restricted, unavailable). Never display raw technical errors or celebrate success before server confirmation.
- **Arabic First, Responsive & WCAG 2.2 AA** ([09-RESPONSIVE-AND-ACCESSIBILITY.md](../../docs/design/09-RESPONSIVE-AND-ACCESSIBILITY.md)): Design Arabic RTL and English LTR together using CSS logical properties; support desktop, tablet, and phone intentionally with keyboard/touch/pointer parity and `>= 44×44 px` target guidance.
- **Anti-Patterns Check** ([12-DESIGN-ANTI-PATTERNS.md](../../docs/design/12-DESIGN-ANTI-PATTERNS.md)): Reject all 30 documented anti-patterns before requesting review.
