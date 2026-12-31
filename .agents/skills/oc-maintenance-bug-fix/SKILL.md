---
name: oc-maintenance-bug-fix
description: >-
  Run OurChapter Mode C (Maintenance & Bug Fix) workflow for functional defects,
  minor visual or CSS defects, regression fixes, small accessibility fixes, or
  routine technical maintenance without unnecessary creative ceremony.
---

# OurChapter Mode C — Maintenance & Bug Fix Workflow

Use this workflow for **Mode C** tasks defined in [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md). Do **NOT** invent new creative concepts, rewrite unrelated modules, or request redundant approval for already approved decisions.

## Mandatory Steps

1. **Load Minimal Focused Context (Step 01):**
   - Consult [00-DESIGN-INDEX.md](../../../docs/design/00-DESIGN-INDEX.md), Mode C rules in [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md), [14-AGENT-OPERATING-PROTOCOL.md](../../../docs/design/14-AGENT-OPERATING-PROTOCOL.md), and the directly affected screen/security/architecture docs.
2. **Scope & Root-Cause Analysis (Steps 02–03):**
   - Declare **Mode C**, reproduce or verify the exact root cause, and confirm no business-rule, security, or scope change is hidden inside the bug.
   - Pause for PO approval **only** if resolving the defect requires altering approved behavior, scope, or dependencies.
3. **Scoped Fix (Step 12):**
   - Apply the minimal, clean, maintainable fix preserving existing Angular boundaries, `Lifecycle` teardown, bilingual parity, CSS logical properties, and WCAG 2.2 AA behavior.
4. **Verify Proportionally (Steps 13–15):**
   - If the fix affects rendered UI, inspect the affected screen in a real browser (AR RTL & EN LTR, affected viewport/state) per `oc-visual-validation`.
   - Run relevant automated checks and add an essential regression test where warranted.
   - Confirm no Hard Quality Gate (`HQG-01`..`HQG-12`) regressed.
5. **Report Honestly (Steps 16–17):**
   - Update documentation only if a decision, integration gap, or verification record changed.
   - Deliver an evidence-based summary separating `Implemented`, `Verified`, `Not verified`, `Pending`, and `Blocked` via [IMPLEMENTATION-REPORT-TEMPLATE.md](../../../docs/design/templates/IMPLEMENTATION-REPORT-TEMPLATE.md).
