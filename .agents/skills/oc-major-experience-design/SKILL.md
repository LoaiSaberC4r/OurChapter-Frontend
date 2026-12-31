---
name: oc-major-experience-design
description: >-
  Run OurChapter Mode A (Major Experience Design) workflow for new user-facing
  experiences, full page redesigns, major interaction redesigns, signature
  experiences, or major visual identity work. Use before implementing any major
  redesign or new frontend surface.
---

# OurChapter Mode A — Major Experience Design Workflow

Use this workflow for **Mode A** tasks defined in [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md).

## Mandatory Steps

1. **Load Context Progressively (Step 01):**
   - Read [00-DESIGN-INDEX.md](../../../docs/design/00-DESIGN-INDEX.md), [01-DESIGN-MANIFESTO.md](../../../docs/design/01-DESIGN-MANIFESTO.md), [02-EMOTIONAL-DESIGN.md](../../../docs/design/02-EMOTIONAL-DESIGN.md), [03-CREATIVE-INNOVATION.md](../../../docs/design/03-CREATIVE-INNOVATION.md), [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md), [11-DESIGN-QUALITY-GATES.md](../../../docs/design/11-DESIGN-QUALITY-GATES.md), [12-DESIGN-ANTI-PATTERNS.md](../../../docs/design/12-DESIGN-ANTI-PATTERNS.md), [13-DESIGN-DECISION-LOG.md](../../../docs/design/13-DESIGN-DECISION-LOG.md), and [14-AGENT-OPERATING-PROTOCOL.md](../../../docs/design/14-AGENT-OPERATING-PROTOCOL.md).
   - Load only the relevant global system docs (`04`–`09`) and authoritative screen/API/security references ([screen-inventory.md](../../../docs/ui-ux/screen-inventory.md), [interaction-states.md](../../../docs/ui-ux/interaction-states.md), [session-and-data-lifecycle.md](../../../docs/security/session-and-data-lifecycle.md)).
2. **Scope & Current-State Analysis (Steps 02–03):**
   - Declare **Mode A**, exact screen IDs, in-scope deliverables, and out-of-scope boundaries.
   - Inspect existing components, routes, styles, i18n keys, API operations, and known integration gaps before designing.
3. **Emotional Objective & Multi-Concept Exploration (Steps 04–05):**
   - Define the emotional objective and its functional tie-in.
   - Explore **2–3 genuinely distinct creative concepts** (not cosmetic tweaks of a generic template) evaluated on emotional fit, originality, usability, repeat-use comfort, feasibility, and accessibility.
4. **Author Complete Experience Specification (Steps 06–08):**
   - Draft the specification under `docs/design/experiences/` using [EXPERIENCE-DESIGN-TEMPLATE.md](../../../docs/design/templates/EXPERIENCE-DESIGN-TEMPLATE.md) covering all 13 creative dimensions, Arabic RTL + English LTR, responsive breakpoints, and all 16 interaction states.
5. **Self-Critique & Technical Feasibility (Steps 09–10):**
   - Run the bounded `Create → Evaluate → Critique → Refine → Validate` loop against all 17 critique questions and 30 anti-patterns.
   - Validate Angular standalone layering, `angular.json` budgets, CSP, Arabic shaping, and whether an isolated POC is needed.
6. **STOP at Product Owner Approval Gate (Step 11):**
   - Present concepts, trade-offs, pending decisions, and conflicts cleanly. **Do NOT implement unapproved creative concepts, tokens, fonts, or dependencies.**
7. **After PO Approval (Steps 12–17):**
   - Hand off to `oc-experience-implementation`, `oc-visual-validation`, `oc-design-review`, and `oc-design-decision-log`.
