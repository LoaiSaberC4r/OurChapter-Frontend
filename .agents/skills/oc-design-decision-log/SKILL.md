---
name: oc-design-decision-log
description: >-
  Record, update, or supersede design decisions and cross-document conflicts in
  OurChapter's Design Decision Log with full traceability and strict status
  discipline. Use whenever proposing, approving, rejecting, deferring, or
  superseding a design decision or discovering a conflict.
---

# OurChapter Design Decision Documentation Workflow

Use this workflow to maintain [13-DESIGN-DECISION-LOG.md](../../../docs/design/13-DESIGN-DECISION-LOG.md) per §19 and §20 of the Design Constitution.

## Mandatory Steps

1. **Read Current Log & Governance Rules:**
   - Open [13-DESIGN-DECISION-LOG.md](../../../docs/design/13-DESIGN-DECISION-LOG.md) and [00-DESIGN-INDEX.md](../../../docs/design/00-DESIGN-INDEX.md) (Source-of-Truth Hierarchy).
2. **Assign Accurate ID & Status:**
   - Choose the next sequential ID (`DD-###`, `DD-R##`, `DD-P##`, `DD-PR##`, or `CONFLICT-##`).
   - Use ONLY supported statuses: `Proposed`, `Approved`, `Pending`, `Rejected`, or `Superseded`.
   - **NEVER** mark unspecified tokens, fonts, animation libraries, numerical thresholds, or page concepts as `Approved` without explicit Product Owner authorization.
3. **Complete All 13 Mandatory Fields Honestly:**
   - Decision ID, Title, Date (real ISO date — never fabricated), Status, Context, Decision, Rationale, Alternatives Considered, Scope, Impact, Approval Source (exact brief/PO source or `Pending Product Owner Review`), Related References, and Superseded Decision (if applicable).
4. **Preserve Historical Integrity:**
   - **NEVER** silently rewrite or delete historical decisions. When superseding an approved decision after PO approval, append the new record and mark the old record `Superseded` with a link to the new ID.
5. **Document Conflicts Without Silent Resolution:**
   - Whenever a design principle conflicts with an approved business, privacy/security (`ADR 003`), localization (`ADR 004`), or architecture (`ADR 001`/`009`) requirement, add an entry to Section 7 (Active Conflicts Ledger), preserve the higher-priority requirement safely, and escalate to the Product Owner.
