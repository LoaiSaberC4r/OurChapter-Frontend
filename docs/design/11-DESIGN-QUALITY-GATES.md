# Design Quality Gates & Governance

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Weighted evaluation framework (§13), 12 Non-Negotiable Hard Quality Gates (§13), Visual Validation Checklist (§12), and Permanent 4-Dimension Definition of Done (§22).

---

## 1. Weighted Experience Quality Evaluation Framework

Major experience designs and redesign reviews **MUST** be evaluated transparently across six weighted dimensions:

| Quality Dimension | Weight | What Evidence Demonstrates Strength |
| --- | ---: | --- |
| **Creative Innovation** | **25%** | Recognizable page personality; original, purpose-aligned concept; deliberate avoidance of generic templates; strong signature experience & interaction proportionate to surface tier |
| **Emotional Connection** | **25%** | Authentic Modern Nostalgia without clichés; coherent visual storytelling; living elements working together; warmth, dignity, and user autonomy with zero manipulative retention |
| **Motion & Interaction** | **15%** | Meaningful, interruptible, direction-aware choreography; crisp micro-interactions; smooth repeated-use ergonomics; full reduced-motion equivalence; zero animation-induced friction |
| **Usability** | **15%** | Effortless task completion in Arabic RTL and English LTR; crystal-clear hierarchy; all error/empty/loading/conflict states handled truthfully; intuitive controls across desktop, tablet, and phone |
| **Visual Quality** | **10%** | Premium craftsmanship in alignment, spacing, typography, Arabic shaping, lighting/shadow coherence, photography framing, iconography consistency, and micro-details |
| **Performance** | **10%** | Smooth compositor-friendly rendering on mobile and desktop; clean animation/media lifecycle teardown; no layout shifts; compliance with `angular.json` bundle and component style budgets |
| **Total** | **100%** | — |

### Mandatory Governance Guardrails on Evaluation

1. **Evidence & Reasoning Required:** Every dimension rating **MUST** cite specific observed evidence (browser checks, screenshots, state walkthroughs, architectural checks) and candid weaknesses — never bare unsupported numbers.
2. **No Pseudo-Objectivity:** Subjective design ratings **MUST NOT** be presented as objective scientific measurements.
3. **No Fabricated User Validation:** Reviewers and Agents **MUST NEVER** fabricate user research or claim that emotional attachment has been "proven" without real user testing.
4. **No Replacement for Approval:** A high weighted review score **NEVER** replaces required Product Owner approval.
5. **No Invented Acceptance Cutoffs (`DD-P07`):** Agents **MUST NOT** invent an automatic numerical pass/fail threshold (e.g., "85% auto-approves") unless explicitly established and approved by the Product Owner in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md).

---

## 2. Non-Negotiable Hard Quality Gates

**A failure in ANY applicable Hard Quality Gate blocks reporting a task as complete.** High creative or visual scores **CANNOT** compensate for a Hard Quality Gate failure.

| Gate ID | Hard Quality Gate | Verification Standard |
| --- | --- | --- |
| **HQG-01** | **Approved Business Rules** | Preserves all server-authoritative flows, commands, conflict handling (`409`), limits (`413`), rate limits (`429`), and domain semantics |
| **HQG-02** | **Privacy** | Zero decorative exposure of private media, sealed capsule payloads, filter queries, or personal data in storage, URLs, logs, or screenshots |
| **HQG-03** | **Security** | Honors `ADR 003` same-origin API/CSP boundaries, ephemeral session/media lifecycle, no untrusted HTML/sanitizer bypasses, no credential leakage |
| **HQG-04** | **Authorization** | Server remains sole authority; exact grants checked (`GET /api/v1/me/permissions`, `GET /api/v1/me/features`); neutral `403`/`404` states with zero existence cues |
| **HQG-05** | **Tenant Isolation** | Strict couple/space scoping; immediate view teardown and object-URL revocation on context switch, logout, or denial |
| **HQG-06** | **Data Protection** | Safe optimistic concurrency checks, preserved user input on recoverable failures, zero silent overwrites, zero blind unsafe mutation retries |
| **HQG-07** | **Accessibility (WCAG 2.2 AA)** | Contrast, keyboard operability, focus visibility & return, semantic HTML, ARIA announcements, reduced motion, 200% zoom, touch targets, Arabic shaping |
| **HQG-08** | **Functional Correctness** | All in-scope user journeys and existing supported capabilities operate accurately without broken states |
| **HQG-09** | **No Unacceptable Regressions** | Existing unit, architecture, i18n, build/budget, and E2E checks remain green (or any known limitation is explicitly documented and approved) |
| **HQG-10** | **Approved Scope** | Zero unauthorized features, backend edits during frontend tasks, unapproved dependencies, or unapproved redesign of unrelated surfaces |
| **HQG-11** | **Required Localization** | Complete Arabic RTL and English LTR parity, matching keys/parameters, preserved user text, accurate civil dates & account time zones |
| **HQG-12** | **Required Validation Evidence** | Honest, non-fabricated browser validation, screenshots/artifacts (using synthetic data only), and test outputs matching the execution mode |

---

## 3. Visual Validation Checklist (For UI Implementation Tasks)

Use this checklist during **Step 13** ([10-MANDATORY-DESIGN-WORKFLOW.md](./10-MANDATORY-DESIGN-WORKFLOW.md)) and record results in [templates/DESIGN-REVIEW-TEMPLATE.md](./templates/DESIGN-REVIEW-TEMPLATE.md) / [templates/IMPLEMENTATION-REPORT-TEMPLATE.md](./templates/IMPLEMENTATION-REPORT-TEMPLATE.md):

- [ ] **Desktop (`>= 1024px`)** inspected in browser (AR RTL & EN LTR)
- [ ] **Tablet (`640–1023px`)** inspected in browser (AR RTL & EN LTR)
- [ ] **Mobile (`< 640px`)** inspected in browser (AR RTL & EN LTR), including touch target usability & no horizontal page overflow
- [ ] **Arabic RTL (`dir="rtl"`)** verified: logical layout, directional chrome mirrored, photos/canvas unmirrored, connected Arabic letter shaping intact
- [ ] **English LTR (`dir="ltr"`)** verified: complete dictionary parity, clean alignment, instant language switching preserves route/edits
- [ ] **Typography & Contrast** verified: role hierarchy clear, WCAG 2.2 AA text & control contrast, legible at `200%` zoom
- [ ] **Photography & Media** verified: focal hierarchy respected, zero destructive filters, neutral error/loading states, authorized synthetic fixtures only
- [ ] **Motion & Reduced Motion** verified: smooth transitions, interruptible choreography, full usability under `prefers-reduced-motion: reduce`
- [ ] **Interaction & Feedback States** verified: hover, focus, active, disabled, loading, empty, success, error, validation, offline, restricted/unavailable (as applicable)
- [ ] **Keyboard Navigation** verified: logical tab order, visible `:focus-visible` ring, Escape cancels overlays, focus returns to opener
- [ ] **Console & Network Health** verified: zero unexpected browser console errors or failing requests
- [ ] **Safe Visual Evidence Captured:** screenshots / before-after comparisons / recordings (if applicable) contain zero private user data or secrets

---

## 4. Permanent Definition of Done (4 Completion Dimensions)

Future major experience tasks **MUST** satisfy all four dimensions before being reported complete. Apply proportionally to the declared execution mode (`Mode A`, `Mode B`, `Mode C`):

### 4.1 Creative Done

- Emotional objective defined and aligned with user intent
- Creative concept approved by Product Owner (Mode A) or faithful to approved concept (Mode B)
- Signature experience, interaction, and motion established (where applicable)
- Creative innovation and emotional relevance evaluated honestly with reasoning
- Repeated-use ergonomics verified (no blocking delays or recurring friction)

### 4.2 Visual Done

- Visual composition, hierarchy, lighting, materials, and shadows validated in browser
- Typography roles and Arabic connected shaping validated
- WCAG 2.2 AA contrast validated across states
- Motion, transitions, and micro-interactions validated (including reduced motion)
- All relevant interaction and feedback states validated
- Desktop, tablet, and mobile responsive behavior validated in AR RTL and EN LTR
- Safe, non-fabricated browser evidence captured and linked

### 4.3 Functional Done

- Approved functionality preserved with zero silent removals
- Approved business rules, server authority, and command/conflict policies respected
- Privacy, security (`ADR 003`), authorization, and tenant isolation verified
- WCAG 2.2 AA accessibility validated (automated + manual checks)
- Performance, lifecycle teardown, and bundle/style budgets evaluated
- Essential tests executed and passing; relevant regressions addressed

### 4.4 Documentation Done

- Applicable experience specification under `docs/design/experiences/` created or updated
- Approved, proposed, pending, rejected, or superseded decisions logged in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md)
- Actual verification results recorded (clearly distinguishing `Verified` vs. `Not verified`)
- Known limitations, blockers, and pending Product Owner decisions disclosed honestly

### Proportional DoD Application by Mode

| Dimension | Mode A (Major) | Mode B (Targeted) | Mode C (Maintenance) |
| --- | --- | --- | --- |
| **Creative Done** | Full | Confirm alignment with existing concept | Not required (unless defect breaks approved concept) |
| **Visual Done** | Full matrix | Scoped to changed UI & affected states/directions | Required if visual/UI rendering changed |
| **Functional Done** | Full + Hard Gates | Full + Hard Gates | Full + Hard Gates + regression check |
| **Documentation Done** | Full (spec + decisions + report) | Report + affected doc updates | Report + decision/gap update if applicable |
