---
trigger: always_on
description: OurChapter Living Memories permanent design governance, execution mode selection, and authoritative reference pointers.
---

# OurChapter Permanent Design Governance Rule

Apply these operating directives on every frontend experience, UI, styling, motion, accessibility, localization, or design-documentation task in `OurChapter-Frontend`:

1. **Read the Constitutional Entry Points First:**
   - [docs/design/00-DESIGN-INDEX.md](../../docs/design/00-DESIGN-INDEX.md)
   - [docs/design/01-DESIGN-MANIFESTO.md](../../docs/design/01-DESIGN-MANIFESTO.md)
   - [docs/design/14-AGENT-OPERATING-PROTOCOL.md](../../docs/design/14-AGENT-OPERATING-PROTOCOL.md)
2. **Declare the Execution Mode Upfront:** Classify the task as **Mode A** (Major Experience Design), **Mode B** (Targeted UI Improvement), or **Mode C** (Maintenance & Bug Fix) before starting design or edits.
3. **Follow the Mandatory Workflow Proportionally:** Execute [docs/design/10-MANDATORY-DESIGN-WORKFLOW.md](../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md) and activate the matching Workspace Skill under `.agents/skills/` (`oc-major-experience-design`, `oc-targeted-ui-improvement`, `oc-maintenance-bug-fix`, `oc-design-review`, `oc-visual-validation`, `oc-experience-implementation`, or `oc-design-decision-log`).
4. **Load Task-Specific References Progressively:** Consult [docs/design/13-DESIGN-DECISION-LOG.md](../../docs/design/13-DESIGN-DECISION-LOG.md) and only the directly relevant experience system docs (`02`–`09`) plus [docs/design/12-DESIGN-ANTI-PATTERNS.md](../../docs/design/12-DESIGN-ANTI-PATTERNS.md).
5. **Preserve Higher-Authority Contracts:** Never override approved business rules, privacy/security ([docs/security/session-and-data-lifecycle.md](../../docs/security/session-and-data-lifecycle.md)), architecture ([docs/architecture.md](../../docs/architecture.md)), or screen behavior contracts ([docs/ui-ux/interaction-states.md](../../docs/ui-ux/interaction-states.md)). Document conflicts rather than silently resolving them.
6. **Enforce Quality Gates & Approval Boundaries:** Apply the 12 Non-Negotiable Hard Quality Gates and 4-dimension Definition of Done in [docs/design/11-DESIGN-QUALITY-GATES.md](../../docs/design/11-DESIGN-QUALITY-GATES.md). Request Product Owner approval before changing design philosophy, page concepts, final color/font tokens, dependencies, or product scope.
7. **Verify in Browser & Report Honestly:** **`Build Passed ≠ Experience Approved`**. Validate UI changes in a real browser with synthetic data only, and clearly separate `Implemented`, `Verified`, `Not verified`, `Pending`, `Blocked`, and `Proposed` in every report.
