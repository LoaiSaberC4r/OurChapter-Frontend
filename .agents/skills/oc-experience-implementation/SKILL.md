---
name: oc-experience-implementation
description: >-
  Implement an already Product-Owner-approved OurChapter Mode A or Mode B
  experience specification safely within engineering, security, privacy,
  architecture, accessibility, and localization guardrails (Steps 12–17).
---

# OurChapter Experience Implementation Workflow

Use this workflow **only after** required Product Owner approvals (**Step 11**) are recorded for the target experience. Never treat an unapproved proposal as approved.

## Mandatory Steps

1. **Verify Approval & Scope (Pre-Flight):**
   - Confirm the target experience spec (`docs/design/experiences/*.md`) or Mode B scope is approved in [13-DESIGN-DECISION-LOG.md](../../../docs/design/13-DESIGN-DECISION-LOG.md) or the current authorized task.
   - Review [AGENTS.md](../../../AGENTS.md), [docs/architecture.md](../../../docs/architecture.md), [docs/security/session-and-data-lifecycle.md](../../../docs/security/session-and-data-lifecycle.md), and [docs/ui-ux/interaction-states.md](../../../docs/ui-ux/interaction-states.md).
2. **Implement Strictly Within Approved Scope (Step 12):**
   - Use standalone Angular components, Signals for synchronous view state, RxJS with clean teardown for cancellable IO, `Lifecycle` registration for private resources/object URLs, and SCSS logical properties.
   - Keep pages and API orchestration out of `src/app/shared/`; never hand-edit `src/app/generated/`; never add unapproved npm dependencies; ship Arabic and English dictionaries together.
   - Respect `angular.json` bundle (`750 kB`/`1 MB`) and component style (`10 kB`/`18 kB`) budgets.
3. **Browser & Visual Validation (Step 13):**
   - Execute `oc-visual-validation` against the running application with synthetic fixtures.
4. **Essential Testing & CI Gates (Step 14):**
   - Run applicable repository checks (`npm run verify` / unit / architecture / i18n / accessibility / E2E checks for behavior changes) and add only essential tests targeting meaningful regressions.
5. **Quality Gate Review, Docs & Honest Delivery (Steps 15–17):**
   - Run `oc-design-review` to verify all 12 Hard Quality Gates and the 4-dimension Definition of Done.
   - Update the experience spec status, verification records, and any decisions via `oc-design-decision-log`.
   - Deliver an evidence-based report using [IMPLEMENTATION-REPORT-TEMPLATE.md](../../../docs/design/templates/IMPLEMENTATION-REPORT-TEMPLATE.md).
