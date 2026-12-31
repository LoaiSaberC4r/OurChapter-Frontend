# Experience Design Specification Template

> **How to Use:** Copy this template into `docs/design/experiences/<experience-slug>.md` for every **Mode A — Major Experience Design** task before requesting Product Owner approval (**Step 11** of [10-MANDATORY-DESIGN-WORKFLOW.md](../10-MANDATORY-DESIGN-WORKFLOW.md)). Remove instructional bracketed notes before review.

---

## 1. Experience Name

- **Experience Name:** `<Clear surface or journey name>`
- **Screen Inventory IDs:** `<e.g., S03–S06 / route(s) from docs/ui-ux/screen-inventory.md>`
- **Surface Tier:** `<Tier 1 — Signature | Tier 2 — Creative Workspace | Tier 3 — Utility | Tier 4 — Admin>`
- **Task / Ticket ID:** `<e.g., OC-DESIGN-XXX>`
- **Author & Date:** `<Name / Agent, YYYY-MM-DD>`

## 2. Scope

- **In Scope:** `<Exact pages, components, flows, and states covered>`
- **Explicitly Out of Scope:** `<Adjacent pages, backend changes, deferred tokens/features>`

## 3. Business References

- **Screen & State Contracts:** `<Links to docs/ui-ux/screen-inventory.md, docs/ui-ux/interaction-states.md>`
- **API & Transport Contracts:** `<Relevant operations in docs/api/operation-coverage.csv, docs/api/transport.md, docs/api/integration-gaps.md>`
- **Security & Architecture References:** `<docs/security/session-and-data-lifecycle.md, docs/architecture.md, relevant ADRs>`
- **Related Design Decisions:** `<Relevant IDs in docs/design/13-DESIGN-DECISION-LOG.md>`

## 4. Current-State Analysis

- **Current Implementation Files:** `<Routes, pages, shared components, stylesheets, i18n namespaces>`
- **Existing User Journeys & Preserved Capabilities:** `<What works today and MUST remain intact>`
- **Identified Experience Gaps & Weaknesses:** `<Specific emotional, visual, typographic, RTL, responsive, or feedback shortcomings>`
- **Known Technical or Backend Limitations:** `<Cite exact integration-gaps.md entries; never invent backend workarounds>`

## 5. Emotional Objective

- **Intended User Feeling:** `<Specific emotional state(s) from docs/design/02-EMOTIONAL-DESIGN.md>`
- **Why It Serves the Functional Goal:** `<Concrete link between emotional resonance and the user's real task>`
- **Emotional Boundaries:** `<How errors, denials, empty states, or sensitive moments stay calm and dignified>`

## 6. Creative Concept

- **Central Unifying Idea:** `<Clear, distinct concept grounded in Living Memories & Nostalgic Dreamscape>`
- **Why This Concept Fits This Specific Experience:** `<Why it belongs here and nowhere else>`

## 7. Alternative Concepts

*Mode A requires evaluating at least 2–3 genuinely distinct alternatives before recommending a direction.*

| Concept | Core Idea | Emotional Fit | Originality | Usability & Repeat Use | Feasibility & A11y | Why Selected / Rejected |
| --- | --- | --- | --- | --- | --- | --- |
| **Concept A (Recommended)** | `<Summary>` | `<Assessment>` | `<Assessment>` | `<Assessment>` | `<Assessment>` | `<Rationale>` |
| **Concept B** | `<Summary>` | `<Assessment>` | `<Assessment>` | `<Assessment>` | `<Assessment>` | `<Rationale>` |
| **Concept C** | `<Summary>` | `<Assessment>` | `<Assessment>` | `<Assessment>` | `<Assessment>` | `<Rationale>` |

## 8. Page Personality

- `<What makes this page unmistakably recognizable while staying harmonious with OurChapter>`

## 9. Signature Experience

- `<End-to-end opening atmosphere, focal engagement, and closure that make this journey memorable>`

## 10. Signature Interaction

- **Interaction Description:** `<Purposeful differentiating interaction>`
- **Pointer, Touch & Keyboard Equivalence:** `<Exact accessible alternatives>`

## 11. Signature Motion

- **Choreography & Motion Categories:** `<Categories from docs/design/05-MOTION-DESIGN-SYSTEM.md, timing intent, easing character>`
- **Direction-Aware Behavior (RTL/LTR):** `<What mirrors vs. stays invariant>`
- **Interruptibility & Repeated-Use Behavior:** `<How fast/skippable it stays on repeat visits>`
- **Reduced Motion Fallback:** `<Exact prefers-reduced-motion: reduce behavior>`

## 12. Living Elements

- **Words / Typography:** `<Role in bringing the page alive>`
- **Photography / Visuals:** `<Role in anchoring memory/emotion>`
- **Lighting & Atmosphere:** `<Ambient, directional, and focus light behavior>`
- **Materials, Shadows & Depth:** `<Tactile surface qualities and spatial layering>`
- **Motion & Tactile Response:** `<Coordinated rhythm without simultaneous visual noise>`

## 13. Visual Storytelling

- `<Spatial narrative flow from entry orientation → focal anchor → supporting context → primary action → confirmation>`

## 14. Typography

- **Roles Used (from `06-LIVING-TYPOGRAPHY.md`):** `<Map functional vs. expressive roles>`
- **Kinetic Text Usage & Guardrails:** `<Word/mask techniques only; zero per-character Arabic splitting; zero delay on errors/validation>`
- **Arabic Shaping & Diacritic Verification Plan:** `<How connected script, ligatures, line-height, and <bdi>/dir="auto" are protected>`

## 15. Color Direction

- **Approved Token Alignment:** `<Cite approved tokens in 13-DESIGN-DECISION-LOG.md, or clearly mark Pending if awaiting DD-P01>`
- **Surface, Contrast & Photography Harmony:** `<WCAG 2.2 AA contrast targets, scrims, light/dark behavior, zero brown-and-beige clichés>`

## 16. Photography

- **Hierarchy & Framing:** `<Primary anchor, aspect-ratio protection, uncropped inspection>`
- **Loading, Placeholders & Neutral Errors:** `<Aspect-ratio reservation, dignified failure>`
- **Privacy & Synthetic Demonstration Assets:** `<Authorized byte readers only; zero private assets on public/demo surfaces>`

## 17. Lighting

- `<Ambient mood, directional coherence, focus lighting, GPU & reduced-transparency guardrails>`

## 18. Materials

- `<Specific physical metaphors used (paper, glass, print, ink) — and confirmation they fit this page proportionally>`

## 19. Interaction States

| State | Visual & Emotional Treatment | Copy / Feedback Mechanism | Accessibility & Safety Rule |
| --- | --- | --- | --- |
| Default | `<Spec>` | `<Spec>` | `<Spec>` |
| Hover / Focus / Active | `<Spec>` | `<Spec>` | Visible `:focus-visible`, `>= 44px` target |
| Disabled | `<Spec>` | `<Spec>` | Clear state without confusing traps |
| Loading / Busy | `<Spec>` | `<Spec>` | Neutral busy before auth; prevent duplicate submit |
| Empty | `<Spec>` | `<Spec>` | Confirmed authorized empty only |
| Success | `<Spec>` | `<Spec>` | Strictly post-server-confirmation |
| Error / Partial Failure / Retry | `<Spec>` | `<Spec>` | Preserve input; no raw technical errors |
| Warning / Conflict (`409`) | `<Spec>` | `<Spec>` | Explicit review; no silent overwrite |
| Validation | `<Spec>` | `<Spec>` | Immediate (no animation delay), focus first invalid |
| Offline | `<Spec>` | `<Spec>` | Bounded read retry; never queue private mutations |
| Restricted / Unavailable | `<Spec>` | `<Spec>` | Neutral, zero existence disclosure |

## 20. User Journeys

- **Primary Journey (First-Time & Returning):** `<Step-by-step flow>`
- **Edge & Recovery Journeys:** `<Auth expiry, conflict, cancellation, back/deep-link navigation>`

## 21. Responsive Behavior

- **Desktop (`>= 1024px`):** `<Intentional composition>`
- **Tablet (`640–1023px`):** `<Intentional adaptation>`
- **Phone (`< 640px`):** `<Intentional vertical/thumb-friendly adaptation, virtual keyboard handling, streamlined motion>`

## 22. Arabic and English

- **Arabic RTL (`dir="rtl"`):** `<First-class layout, mirrored directional chrome, logical CSS, localized copy nuances>`
- **English LTR (`dir="ltr"`):** `<Complete key/parameter parity, instant in-place switching without losing edits>`
- **User Text & Dates:** `<No auto-translation, <bdi>/dir="auto", Gregorian civil dates & account IANA zone>`

## 23. Accessibility

- **WCAG 2.2 AA Plan:** `<Contrast, landmarks, headings, keyboard tab sequence, focus return, ARIA live regions, 200% zoom, forced-colors, reduced motion, gesture alternatives>`

## 24. Privacy and Security

- **ADR 003 Compliance:** `<Same-origin transport, Lifecycle teardown, object URL revocation, no sensitive data in storage/URLs/logs, neutral 401/403/404, CSP compliance>`

## 25. Performance

- **Rendering & Lifecycle Budget:** `<Compositor-only properties, observer/RAF cleanup, lazy-loaded routes, angular.json initial & component style budgets>`

## 26. Technical Feasibility

- **Angular Architecture Fit:** `<Standalone components, Signals, RxJS, docs/architecture.md import boundaries>`
- **Dependencies:** `<Confirm zero new dependencies, OR justify candidate dependency for PO approval>`
- **Cross-Browser Risks:** `<Chromium, Firefox, WebKit/Safari notes>`

## 27. Required POCs

- `<List targeted, isolated POCs needed before full implementation — or "None required" with rationale>`

## 28. Acceptance Criteria

- **Creative Done:** `<Measurable creative criteria>`
- **Visual Done:** `<Browser/RTL/responsive/motion/state checks>`
- **Functional Done:** `<Preserved API/business/security/a11y/test gates>`
- **Documentation Done:** `<Decisions, spec updates, evidence report>`

## 29. Approval Status

- **Current Status:** `Draft` | `Proposed — Awaiting Product Owner Review` | `Approved` | `Superseded`
- **Approval Source & Date:** `<Pending Product Owner Approval — never fabricate>`

## 30. Pending Decisions

- `<List open questions, dependency choices, token dependencies, or conflicts requiring Product Owner input>`
