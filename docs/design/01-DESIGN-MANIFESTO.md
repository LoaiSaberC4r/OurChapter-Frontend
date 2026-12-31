# OurChapter Design Manifesto & Constitution

- **Document Status:** `Draft — Ready for Product Owner Review` (Baseline identity approved in `OC-DESIGN-001` brief; full constitution pending PO sign-off)
- **Authority:** Global Design Constitution (Tier 5 in [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md))

---

## 1. Official Design Identity

| Attribute | Official Definition |
| --- | --- |
| **Philosophy Name** | **OurChapter — Living Memories Experience** |
| **Creative Direction** | **Nostalgic Dreamscape** |
| **Experience Positioning** | Modern Nostalgia × Emotional Storytelling × Creative Innovation × Cinematic Motion × Living Interfaces |

### Core Manifesto

> **مش مجرد ذكريات محفوظة، دي ذكريات لسه عايشة.**

*Not merely archived memories — these are memories that are still alive.*

### Fundamental Design Principle

> **عايزين الصفحة تبقى حية بكل عناصرها: الكلام، الصور، الإضاءة، الورق، الظلال، والحركة. وكل عنصر ليه دور في بناء ارتباط المستخدم بذكرياته.**

*English interpretation:*

> Every experience **MUST** feel alive through its words, photography, lighting, materials, shadows, depth, and motion. Every element **MUST** contribute meaningfully to the user's emotional connection with their memories.

This principle is a foundational design requirement, not an optional decorative polish pass.

---

## 2. Product Identity & Experience Boundaries

OurChapter is a **private, photo-first, collaborative memory platform for couples**.

### What OurChapter Exists to Enable

Every experience **MUST** serve one or more of these core couple purposes:

1. Document shared memories accurately and effortlessly.
2. Preserve meaningful moments with dignity, fidelity, and privacy.
3. Organize memories across time, places, categories, and chapters.
4. Rediscover personal shared history naturally.
5. Relive meaningful experiences together or individually.
6. Create interactive and printable memory books.
7. Deepen a genuine emotional connection with the couple's shared journey.

### What OurChapter MUST NEVER Become

Design decisions **MUST NOT** push OurChapter toward:

- A public or semi-public social network (feeds of strangers, follower counts, public likes, vanity metrics).
- A real-time chat or general messaging platform.
- A relationship advice, coaching, or behavioral-scoring platform.
- A generic cloud photo storage utility or file explorer.
- A generic enterprise SaaS dashboard on user-facing couple surfaces.
- An engagement-driven product built on manipulative retention mechanics.

### Scope Protection Rule

Existing approved business rules, privacy requirements, security requirements, and screen boundaries remain authoritative. Creative design **MUST NOT** invent unauthorized product features, alter server-authoritative flows, or bypass couple/tenant/grant boundaries.

---

## 3. Core Design Constitution (12 Foundational Principles)

### Principle 1 — Emotional Connection

- Interfaces **MUST** be designed around helping users build and renew an authentic emotional bond with their own memories.
- Design evaluations **SHOULD** intentionally consider nostalgia, belonging, familiarity, warmth, personal history, emotional continuity, meaningful rediscovery, and attachment to preserved memories.
- Emotional expression **MUST NEVER** compromise usability, privacy, accessibility, honesty, or user autonomy.
- See [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md).

### Principle 2 — Creative Innovation

- Creative innovation is a mandatory requirement for major user-facing experiences.
- Teams and AI Agents **MUST NOT** default to generic, template-driven layouts simply because they are faster or simpler to implement.
- Visual clutter or gratuitous ornament **MUST NOT** be mistaken for creative innovation.
- Every major user-facing surface **MUST** establish a recognizable creative identity proportionate to its purpose.
- See [03-CREATIVE-INNOVATION.md](./03-CREATIVE-INNOVATION.md).

### Principle 3 — Living Interface

- Major experiences **MUST** feel alive through the coordinated interplay of living typography, photography, lighting, shadows, depth, physical materials, motion, interactive objects, responsive feedback, environmental atmosphere, and meaningful transitions.
- Expressive elements **MUST** work as a unified composition rather than competing for attention.
- Interfaces **MUST NOT** animate every element simultaneously or introduce restless background movement that distracts from photographs or active tasks.

### Principle 4 — Modern Nostalgic Experience

- Nostalgia **MUST** emerge authentically from personal memories, photographs, temporal context, emotional storytelling, tactile materials, thoughtful typography, and rediscovery moments.
- Nostalgia **MUST NOT** be reduced to outdated interfaces, sepia filters, generic brown-and-beige palettes, or vintage visual clichés.
- OurChapter **MUST** deliver **modern nostalgia** — refined, timeless, contemporary, and emotionally resonant.

### Principle 5 — Cinematic Experience

- Major experiences **SHOULD** apply deliberate visual composition, motion choreography, layered depth, directional lighting, visual pacing, focus guidance, entrance/exit transitions, narrative continuity, and meaningful reveal sequences.
- Cinematic presentation **MUST NOT** introduce blocking delays, unskippable theatrical intros on repeat visits, or barriers to immediate core functionality.
- See [05-MOTION-DESIGN-SYSTEM.md](./05-MOTION-DESIGN-SYSTEM.md).

### Principle 6 — Visual Storytelling

- Each major experience **MUST** communicate a coherent story through composition, hierarchy, pacing, and interaction rather than presenting disconnected form controls and widgets.
- Every visual cue **SHOULD** clarify where the user is in their shared story and what action naturally follows.

### Principle 7 — Photo-First Experience

- Photographs are the emotional center of OurChapter.
- The visual system **MUST** prioritize strong image hierarchy, respectful framing/cropping, high perceived image quality, immersive viewing, meaningful photo transitions, accessible controls, and strictly authorized media access.
- Interface chrome **MUST NOT** overpower or visually compete with the couple's photographs.
- See [07-PHOTO-AND-MEDIA-EXPERIENCE.md](./07-PHOTO-AND-MEDIA-EXPERIENCE.md).

### Principle 8 — Sensory Design

- Experiences **SHOULD** evoke subtle, believable physical qualities where relevant — paper, fabric, glass, ink, photographic prints, light, shadows, texture, depth, reflections, and material response.
- Physical metaphors **MUST** fit the specific experience's purpose and **MUST NOT** be mechanically forced onto every screen (for example, administrative operations or dense recovery tables).
- See [04-VISUAL-DESIGN-SYSTEM.md](./04-VISUAL-DESIGN-SYSTEM.md).

### Principle 9 — Premium Craftsmanship

- Craftsmanship **MUST** be evident in micro-details: typographic rhythm, alignment, spacing, icon harmony, surface elevation, easing curves, focus states, feedback clarity, responsive reflow, and transition continuity.
- A technically working implementation that looks primitive, unfinished, or generic **MUST NOT** be accepted as complete for user-facing work.

### Principle 10 — Meaningful Retention

- Users **SHOULD** return because their preserved memories hold real personal meaning.
- OurChapter **MUST NEVER** introduce manipulative streaks, artificial urgency, guilt prompts, forced notifications, dark patterns, forced animations, or retention loops detached from preserving and reliving memories.

### Principle 11 — Arabic First

- **Arabic is the default application language** in the design constitution; **English is the secondary supported language.** *(Note: runtime default fallback alignment with existing `ADR 004` is tracked as open `CONFLICT-01` in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md).)*
- Every experience **MUST** be conceived and designed with Arabic as a first-class experience from concept stage — never designed English-first and retrofitted to RTL.
- All interfaces **MUST** support authentic RTL and LTR layouts, direction-aware motion, proper Arabic typography and connected letter shaping, logical alignment, localized validation and feedback, accessible bilingual controls, and persistent user language preferences within approved storage rules.
- User-generated content **MUST NOT** be automatically translated without an explicitly approved product requirement.
- See [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md) and [09-RESPONSIVE-AND-ACCESSIBILITY.md](./09-RESPONSIVE-AND-ACCESSIBILITY.md).

### Principle 12 — Usability, Privacy & Accessibility (Non-Negotiable Floor)

Creative ambition **MUST NEVER** compromise:

- Functional correctness and server-authoritative behavior
- User privacy and zero disclosure of protected data
- Couple/tenant isolation and exact server-verified authorization
- WCAG 2.2 AA accessibility and keyboard/screen-reader parity
- Runtime performance and bundle budgets
- Data integrity and conflict safety
- User control, readability, and approved business rules

---

## 4. Constitutional Governance

- **No silent edits:** AI Agents **MUST NOT** alter, weaken, or reinterpret these principles without explicit Product Owner authorization recorded in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md).
- **Creative freedom within guardrails:** This constitution defines emotional intent, craft standards, and hard boundaries — NOT a rigid page template. Future page experiences **MUST** express distinct personalities while honoring every constitutional principle.
- **No pre-approved tokens or pages here:** This document does not approve final color palettes, font families, animation libraries, or page-specific redesigns.
