# Permanent Mandatory Design Workflow

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Mandatory 17-step experience workflow (§9), Proportional Execution Modes (§10), Self-Critique Loop (§11), and Browser Visual Validation Protocol (§12).
- **Reusable Antigravity Skills:** See `.agents/skills/oc-major-experience-design`, `.agents/skills/oc-targeted-ui-improvement`, `.agents/skills/oc-maintenance-bug-fix`, `.agents/skills/oc-design-review`, `.agents/skills/oc-visual-validation`, `.agents/skills/oc-experience-implementation`, and `.agents/skills/oc-design-decision-log`.

---

## 1. Proportional Execution Modes (Mandatory Upfront Selection)

At the start of **every** frontend experience or UI task, the Agent **MUST** declare the applicable execution mode before doing design or implementation work. The workflow is **mandatory**, yet **proportional** so minor bug fixes never suffer bureaucratic ceremony and major redesigns never bypass creative rigor.

| Mode | Name | Applicable Tasks | Governance Depth |
| --- | --- | --- | --- |
| **Mode A** | **Major Experience Design** | New user-facing experiences, full page redesigns, major interaction redesigns, new signature experiences, major visual identity/token changes | Complete 17-step workflow, multi-concept exploration, 13-dimension spec, PO approval gate, browser visual validation, full experience documentation |
| **Mode B** | **Targeted UI Improvement** | Component refinements, feedback/toast improvements, motion tuning, accessibility fixes, responsive adjustments, typography refinements within an existing concept | Relevant context, current-state analysis, scoped evaluation, implementation, browser visual validation, essential tests; does **NOT** redefine an approved page concept |
| **Mode C** | **Maintenance & Bug Fix** | Functional defects, minor visual/CSS defects, regression fixes, small accessibility fixes, routine technical maintenance | Focused context, root-cause analysis, scoped fix, targeted verification; does **NOT** require creative exploration, new experience specs, or re-approving existing decisions |

### Step Applicability Matrix

| Step | Mode A (Major) | Mode B (Targeted) | Mode C (Maintenance) |
| --- | :---: | :---: | :---: |
| 01. Load Project Context | Full Mode A set | Scoped Mode B set | Minimal Mode C set |
| 02. Understand the Task | Mandatory | Mandatory | Mandatory |
| 03. Analyze Current State | Mandatory | Mandatory | Mandatory (root cause) |
| 04. Define Emotional Objective | Mandatory | Scoped check | Skip unless relevant |
| 05. Explore Creative Concepts | Mandatory (2–3+ concepts) | Skip (preserve approved concept) | Skip |
| 06. Define Signature Experience | Mandatory (13 dimensions) | Only if refining signature detail | Skip |
| 07. Design Complete Experience | Mandatory | Scoped to affected surface | Skip |
| 08. Design All Relevant States | Mandatory | Affected states | Affected & regression states |
| 09. Perform Design Self-Critique | Mandatory (full 17 checks) | Scoped critique | Quick anti-pattern check |
| 10. Validate Technical Feasibility | Mandatory (+ POC if uncertain) | Mandatory (scoped) | Scoped impact check |
| 11. Approval Gate | Mandatory before implementation | Only if changing approved decisions/scope/deps | Only if changing scope/behavior/deps |
| 12. Implementation | Mandatory | Mandatory | Mandatory |
| 13. Browser & Visual Validation | Mandatory (full matrix) | Mandatory (affected matrix) | Mandatory if visual/UI affected |
| 14. Essential Testing | Mandatory | Mandatory | Mandatory |
| 15. Quality Gate Evaluation | Full 4-dimension DoD + Hard Gates | Scoped DoD + Hard Gates | Functional/Hard Gates + regression |
| 16. Documentation Update | Mandatory | Update affected docs if behavior changed | Update only if decision/gap/ledger affected |
| 17. Final Delivery | Mandatory (evidence-based) | Mandatory (evidence-based) | Mandatory (evidence-based) |

---

## 2. The 17-Step Permanent Design Workflow

### Step 01 — Load Project Context

Read progressively per [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md): relevant repository instructions ([AGENTS.md](../../AGENTS.md)), Design Index, Design Manifesto, Agent Operating Protocol, Mandatory Design Workflow, relevant experience system docs (`02`–`09`), applicable approved decisions ([13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md)), applicable business/security/screen references, and any existing page spec under `docs/design/experiences/`. **MUST NOT** load unrelated detailed docs unnecessarily.

### Step 02 — Understand the Task

Explicitly state the objective, declared execution mode, exact scope, deliverables, constraints, dependencies, existing approvals, acceptance criteria, and out-of-scope boundaries. **MUST NOT** expand task scope without approval.

### Step 03 — Analyze Current State

Before designing or modifying anything, inspect the existing implementation: current user journeys, Angular components, design tokens/SCSS, motion behavior, feedback/toasts, bilingual localization (`public/i18n/ar` & `en`), accessibility patterns, API/command integration (`docs/api/operation-coverage.csv`, `docs/ui-ux/interaction-states.md`), business rules, and known integration gaps (`docs/api/integration-gaps.md`).

### Step 04 — Define Emotional Objective

Articulate clearly what the user should feel on this surface and why that emotional state directly serves the user's real task — honoring [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md).

### Step 05 — Explore Creative Concepts

For **Mode A** tasks, generate and compare **multiple genuinely distinct creative concepts** (never trivial cosmetic variations). Evaluate each on emotional relevance, originality, usability, technical feasibility, accessibility, privacy, and repeated-use comfort per [03-CREATIVE-INNOVATION.md](./03-CREATIVE-INNOVATION.md).

### Step 06 — Define Signature Experience

Define the chosen direction's 13 creative dimensions (page personality, creative concept, signature experience, signature interaction, signature motion, living elements, visual storytelling, emotional micro-interactions, memorable moment, repeated-use ergonomics, functional purpose, and accessibility/performance) using [templates/EXPERIENCE-DESIGN-TEMPLATE.md](./templates/EXPERIENCE-DESIGN-TEMPLATE.md).

### Step 07 — Design the Complete Experience

Compose the surface holistically across layout, typography, color direction, photography, materials, lighting, shadows, depth, motion, interactions, content hierarchy, feedback, desktop/tablet/mobile responsiveness, Arabic RTL + English LTR localization, and WCAG 2.2 AA accessibility.

### Step 08 — Design All Relevant States

Explicitly cover every applicable state — **NEVER** only the happy path:
`Default`, `Hover`, `Focus`, `Active`, `Disabled`, `Loading`, `Empty`, `Success`, `Error`, `Warning`, `Offline`, `Validation`, `Restricted`, `Unavailable`, `Partial failure`, and `Retry`.

### Step 09 — Perform Design Self-Critique

Run the bounded self-critique loop (Section 3 below) against the Design Constitution and [12-DESIGN-ANTI-PATTERNS.md](./12-DESIGN-ANTI-PATTERNS.md). Fix identified weaknesses **before** seeking approval or writing implementation code.

### Step 10 — Validate Technical Feasibility

Audit the design against:

- Standalone Angular architecture & layering rules ([docs/architecture.md](../architecture.md))
- Existing shared controls & tokens
- Cross-browser support (Chromium, Firefox, WebKit) and Arabic text shaping
- Runtime performance, memory/object-URL lifecycle, and `angular.json` bundle/style budgets
- Accessibility & mobile viewport/keyboard limitations
- Security & CSP boundaries (`ADR 003` — no untrusted HTML, no external fonts/CDNs, no unauthorized storage)
- Dependency discipline (no unnecessary dependencies; build an isolated POC for real technical uncertainty before committing)

### Step 11 — Approval Gate

Request explicit Product Owner approval **before implementing** whenever a task involves:

- New creative directions or Mode A page experience concepts
- Changes to approved design decisions (`13-DESIGN-DECISION-LOG.md`)
- Changes to product scope, business rules, privacy, or security behavior
- Significant new dependencies or architectural changes

Do **NOT** repeatedly request approval for already explicitly approved decisions or routine in-scope implementation details.

### Step 12 — Implementation

Implement strictly within the approved scope. Preserve all approved business rules, generated API contracts, authentication, authorization, privacy, tenant isolation, and existing supported functionality. Prefer reusable experience systems and maintainable Angular standalone components; avoid premature abstractions and duplicated design primitives.

### Step 13 — Browser & Visual Validation

Run the application locally and inspect the **actual rendered experience in a real browser** following Section 4 below. Source-code inspection and clean compilation are **NEVER** sufficient proof of UI quality.

### Step 14 — Essential Testing

Run existing relevant verification checks (`npm run verify` / relevant unit, accessibility, and E2E specs for behavior changes). Update affected tests when intentional UI behavior changes, and add **only essential tests** covering meaningful functionality and real regression risks. Avoid bloated, redundant, or out-of-scope test expansion.

### Step 15 — Quality Gate Evaluation

Evaluate the real implemented experience against the weighted quality dimensions, all applicable Hard Quality Gates, and the 4-dimension Definition of Done in [11-DESIGN-QUALITY-GATES.md](./11-DESIGN-QUALITY-GATES.md) (recording Mode A reviews with [templates/DESIGN-REVIEW-TEMPLATE.md](./templates/DESIGN-REVIEW-TEMPLATE.md)).

### Step 16 — Documentation Update

Update relevant documentation honestly: approved page experience spec under `docs/design/experiences/`, decision entries in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md), verification results, known limitations, reusable lessons, and pending decisions. **MUST NOT** modify the approved Design Constitution without authorization.

### Step 17 — Final Delivery

Deliver a concise, evidence-based report using [templates/IMPLEMENTATION-REPORT-TEMPLATE.md](./templates/IMPLEMENTATION-REPORT-TEMPLATE.md) that explicitly separates:
`Implemented`, `Verified`, `Not verified`, `Pending`, `Blocked`, and `Proposed`.
**MUST NEVER** claim completion without concrete verification evidence.

---

## 3. Mandatory Self-Critique & Refinement Loop

Every Mode A design (and scoped Mode B work) follows this disciplined cycle:

> **Create → Evaluate → Critique → Refine → Validate**

### 17 Mandatory Self-Critique Questions

1. Does the experience feel generic or template-driven?
2. Does it have a recognizable creative identity proportionate to its purpose?
3. Does it genuinely support emotional connection with the user's memories?
4. Does the interface feel alive through coordinated elements rather than flat static chrome?
5. Is every motion meaningful, interruptible, and direction-aware?
6. Is typography used with clear functional vs. expressive roles and intact Arabic shaping?
7. Are photographs central, respected, and uncompeted with where relevant?
8. Are lighting, materials, depth, and shadows coherent and believable?
9. Is the visual hierarchy immediately clear in both Arabic RTL and English LTR?
10. Are interactions intuitive without relying on hidden gestures or guesswork?
11. Will the experience stay enjoyable and fast after the 10th and 100th use?
12. Does it pass WCAG 2.2 AA accessibility (contrast, keyboard, focus return, screen readers, reduced motion, 200% zoom)?
13. Is it smooth and performant on mobile and desktop within bundle/style budgets?
14. Is there unnecessary visual complexity, clutter, or gratuitous animation?
15. Are all relevant states designed (loading, empty, error, offline, validation, restricted, unavailable, retry, conflict)?
16. Is the implementation clean, maintainable, and aligned with Angular architecture boundaries?
17. Does the delivered result faithfully realize the approved creative concept?

### Bounded Refinement & Escalation Rule

- Refine genuine weaknesses before delivery, using **bounded, task-proportional review cycles** (typically 1–2 focused refinement passes — avoid infinite perfectionism loops).
- If required quality cannot be achieved within approved constraints (for example, a missing backend capability, CSP rule, or bundle limit), **document the exact limitation and request a Product Owner decision** rather than silently lowering quality.

---

## 4. Mandatory Visual Validation Protocol

> **Build Passed ≠ Experience Approved**

For all future UI implementation tasks, inspect the running application in a browser across every applicable dimension:

| Group | Mandatory Browser Checks (When Applicable) |
| --- | --- |
| **Viewports & Directions** | Desktop (`>= 1024px`), Tablet (`640–1023px`), Mobile (`< 640px`); **Arabic RTL (`dir="rtl"`)** and **English LTR (`dir="ltr"`)** |
| **Visual & Media Craft** | Visual hierarchy, typography & Arabic connected shaping, WCAG 2.2 AA contrast, photography framing & quality, layout reflow & 200% zoom |
| **Motion & Interactions** | Animation smoothness, page transitions, signature interactions, micro-interactions, reduced motion (`prefers-reduced-motion: reduce`), performance-sensitive interactions |
| **Complete State Coverage** | Loading, empty, success, error, offline behavior, form validation, restricted/unavailable states |
| **Accessibility & Runtime Health** | Keyboard navigation & focus return, zero unexpected browser console errors, zero unexpected network errors, essential end-to-end functionality |

### Evidence & Privacy Rules

- **Capture Concrete Evidence:** Screenshots (desktop/mobile, AR/EN), before-and-after comparisons for redesigns, motion recordings when supported and needed for signature choreography, executed test outputs, and honest notes on observed limitations.
- **Synthetic Data Only (Hard Gate):** Use safe demonstration/synthetic fixtures exclusively. **NEVER** include real private user memories, photographs, credentials, tokens, QR proofs, or personal data in screenshots, recordings, or logs.
- **Absolute Honesty:** If browser validation cannot be executed in the current environment, **explicitly mark Visual Validation as `Incomplete / Not Verified`** and state why. **NEVER** fabricate screenshots, recordings, test runs, or browser observations.
