---
name: oc-targeted-ui-improvement
description: >-
  Run OurChapter Mode B (Targeted UI Improvement) workflow for scoped component
  improvements, feedback refinements, motion tuning, accessibility fixes,
  responsive improvements, or typography adjustments within an existing approved
  experience.
---

# OurChapter Mode B — Targeted UI Improvement Workflow

Use this workflow for **Mode B** tasks defined in [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md). Do **NOT** redefine an already approved page concept without explicit Product Owner approval.

## Mandatory Steps

1. **Load Scoped Context (Step 01):**
   - Read [00-DESIGN-INDEX.md](../../../docs/design/00-DESIGN-INDEX.md), [01-DESIGN-MANIFESTO.md](../../../docs/design/01-DESIGN-MANIFESTO.md), [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md), [13-DESIGN-DECISION-LOG.md](../../../docs/design/13-DESIGN-DECISION-LOG.md), and [14-AGENT-OPERATING-PROTOCOL.md](../../../docs/design/14-AGENT-OPERATING-PROTOCOL.md).
   - Load only the 1–3 relevant experience system docs (`04`–`09`), [11-DESIGN-QUALITY-GATES.md](../../../docs/design/11-DESIGN-QUALITY-GATES.md), and any existing page spec under `docs/design/experiences/`.
2. **Confirm Scope & Inspect Current State (Steps 02–03):**
   - Declare **Mode B** and exact affected components, styles, localization keys, states, and contracts ([interaction-states.md](../../../docs/ui-ux/interaction-states.md)).
3. **Scoped Design Evaluation & Feasibility (Steps 04, 07–10):**
   - Verify alignment with the page's emotional intent and approved concept.
   - Design all affected states (hover/focus/active/disabled/loading/empty/error/validation/RTL/mobile/reduced motion).
   - Check [12-DESIGN-ANTI-PATTERNS.md](../../../docs/design/12-DESIGN-ANTI-PATTERNS.md) and confirm architectural/bundle/CSP feasibility.
   - Pause at **Step 11** only if the change alters approved decisions, introduces dependencies, or expands scope.
4. **Implement & Validate (Steps 12–15):**
   - Implement cleanly using standalone Angular, Signals, RxJS teardown, CSS logical properties, and bilingual parity.
   - Run browser validation via `oc-visual-validation` across affected viewports, AR RTL & EN LTR, keyboard, and reduced motion.
   - Run existing relevant checks and add only essential regression tests.
   - Confirm all applicable Hard Quality Gates (`HQG-01`..`HQG-12`).
5. **Document & Deliver (Steps 16–17):**
   - Update affected docs/decisions if behavior changed and deliver an honest report using [IMPLEMENTATION-REPORT-TEMPLATE.md](../../../docs/design/templates/IMPLEMENTATION-REPORT-TEMPLATE.md).
