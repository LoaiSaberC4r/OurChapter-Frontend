---
name: oc-design-review
description: >-
  Conduct a structured OurChapter design critique or pre-delivery quality gate
  review across the 6 weighted quality dimensions, 12 non-negotiable Hard
  Quality Gates, 17 self-critique questions, and 30 anti-patterns. Use before
  seeking approval or delivering Mode A/B UI work.
---

# OurChapter Design Review & Self-Critique Workflow

Use this workflow during **Step 09 (Self-Critique)** and **Step 15 (Quality Gate Evaluation)** of [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md).

## Mandatory Steps

1. **Load Governance Criteria:**
   - Read [01-DESIGN-MANIFESTO.md](../../../docs/design/01-DESIGN-MANIFESTO.md), [11-DESIGN-QUALITY-GATES.md](../../../docs/design/11-DESIGN-QUALITY-GATES.md), [12-DESIGN-ANTI-PATTERNS.md](../../../docs/design/12-DESIGN-ANTI-PATTERNS.md), and the approved page spec (if reviewing an implementation).
2. **Evaluate the 6 Weighted Dimensions (with Concrete Evidence):**
   - Creative Innovation (`25%`)
   - Emotional Connection (`25%`)
   - Motion & Interaction (`15%`)
   - Usability (`15%`)
   - Visual Quality (`10%`)
   - Performance (`10%`)
   - Never treat qualitative ratings as objective measurements, never fabricate user research, and never invent an unapproved numerical auto-pass threshold (`DD-P07`).
3. **Audit All 12 Non-Negotiable Hard Quality Gates (`HQG-01`..`HQG-12`):**
   - Verify business rules, privacy, security (`ADR 003`), authorization, tenant isolation, data protection, WCAG 2.2 AA accessibility, functional correctness, regression safety, approved scope, AR/EN localization, and real validation evidence.
   - Any failure in an applicable Hard Quality Gate blocks reporting completion regardless of creative score.
4. **Run the 17 Self-Critique Questions & 30 Anti-Patterns Scan:**
   - Flag concrete weaknesses with exact file/route/viewport evidence and separate blocking refinements from optional polish.
5. **Produce Review Record:**
   - Populate [DESIGN-REVIEW-TEMPLATE.md](../../../docs/design/templates/DESIGN-REVIEW-TEMPLATE.md).
   - Keep refinements bounded (1–2 focused cycles); escalate genuine constraint conflicts to the Product Owner instead of silently lowering quality.
