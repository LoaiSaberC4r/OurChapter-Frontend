# Design Review & Self-Critique Template

> **How to Use:** Complete this record during **Step 09 (Self-Critique)** and **Step 15 (Quality Gate Evaluation)** of [10-MANDATORY-DESIGN-WORKFLOW.md](../10-MANDATORY-DESIGN-WORKFLOW.md), grounded in [11-DESIGN-QUALITY-GATES.md](../11-DESIGN-QUALITY-GATES.md) and [12-DESIGN-ANTI-PATTERNS.md](../12-DESIGN-ANTI-PATTERNS.md). Do **NOT** fabricate browser observations, user research, or automatic pass thresholds.

---

## 1. Reviewed Experience

- **Experience / Surface:** `<Page, component, or flow reviewed>`
- **Task / PR / Spec Reference:** `<Link to task & docs/design/experiences/...>`
- **Execution Mode:** `Mode A` | `Mode B` | `Mode C`
- **Reviewer & Date:** `<Name / Agent, YYYY-MM-DD>`

## 2. Approved Concept

- **Approved Experience Spec / Decision IDs:** `<Link & DD-### IDs, or note if concept is still Proposed>`
- **Fidelity Check:** `<Does the implementation faithfully match the approved concept without unauthorized drift?>`

## 3. Review Scope

- **Surfaces & States Inspected:** `<Routes, viewports, locales, states actually reviewed>`
- **Out of Scope / Not Inspected:** `<Explicitly list anything excluded or unverified>`

---

## Weighted Quality Evaluation (Evidence-Backed Qualitative Assessment)

> *Reminder: Weights guide relative emphasis (`100%` total). Ratings are qualitative design evaluations — NOT objective measurements, NOT proof of user-tested emotional attachment, and NEVER a substitute for Hard Quality Gates or Product Owner approval.*

## 4. Creative Evaluation (Weight: 25%)

- **Assessment:** `<Strong | Acceptable with Refinements | Needs Redesign>`
- **Evidence & Reasoning:** `<Recognizable personality, originality vs. generic template, signature experience/interaction fit, proportionality to surface tier>`
- **Anti-Patterns Checked:** `AP-01`, `AP-02`, `AP-03`

## 5. Emotional Evaluation (Weight: 25%)

- **Assessment:** `<Strong | Acceptable with Refinements | Needs Redesign>`
- **Evidence & Reasoning:** `<Alignment with Living Memories & Modern Nostalgia, visual storytelling coherence, warmth/dignity on sensitive states, zero manipulative retention>`
- **Anti-Patterns Checked:** `AP-25`

## 6. Visual Evaluation (Weight: 10%)

- **Assessment:** `<Strong | Acceptable with Refinements | Needs Redesign>`
- **Evidence & Reasoning:** `<Typography hierarchy, Arabic connected shaping, color/token adherence, WCAG 2.2 AA contrast, photography framing, lighting/materials/shadows, icon harmony>`
- **Anti-Patterns Checked:** `AP-04`, `AP-05`, `AP-06`, `AP-20`

## 7. Motion Evaluation (Weight: 15%)

- **Assessment:** `<Strong | Acceptable with Refinements | Needs Redesign>`
- **Evidence & Reasoning:** `<Purposeful choreography, avoiding generic fade/slide monotony, RTL/LTR direction awareness, interruptibility, repeated-use ergonomics, reduced-motion parity>`
- **Anti-Patterns Checked:** `AP-07`, `AP-08`, `AP-09`, `AP-10`, `AP-11`, `AP-23`

## 8. Usability Evaluation (Weight: 15%)

- **Assessment:** `<Strong | Acceptable with Refinements | Needs Redesign>`
- **Evidence & Reasoning:** `<Task clarity, bilingual AR/EN parity, desktop/tablet/mobile adaptation, complete interaction/error/empty/offline/conflict feedback, input preservation>`
- **Anti-Patterns Checked:** `AP-12`, `AP-13`, `AP-14`, `AP-15`, `AP-16`, `AP-17`, `AP-18`, `AP-19`

## 9. Performance Evaluation (Weight: 10%)

- **Assessment:** `<Strong | Acceptable with Refinements | Needs Redesign>`
- **Evidence & Reasoning:** `<Compositor-friendly animations, smooth mobile responsiveness, animation/observer/media teardown, angular.json initial & component style budgets, zero unnecessary dependencies>`
- **Anti-Patterns Checked:** `AP-26`, `AP-27`, `AP-28`

---

## Non-Negotiable Compliance Checks

## 10. Accessibility

- **WCAG 2.2 AA Status:** `Pass` | `Fail` | `Partially Verified`
- **Verified Checks:** `<Contrast, keyboard nav, :focus-visible, focus return, semantic HTML, ARIA live, 200% zoom, touch targets, reduced motion, gesture alternatives, @axe results>`
- **Unverified Manual Checks:** `<e.g., physical screen-reader hardware>`

## 11. Privacy

- **Status:** `Pass` | `Fail`
- **Verification:** `<Zero private user content in public routes, previews, browser storage, URLs, logs, or screenshots; sealed capsule payload protection; synthetic fixtures only>`

## 12. Security

- **Status:** `Pass` | `Fail`
- **Verification:** `<ADR 003 compliance: same-origin API, Lifecycle teardown & object URL revocation, exact server permissions/feature checks, neutral 401/403/404, CSP hygiene, no untrusted HTML>`

## 13. Hard Quality Gates

| Gate | Requirement | Status (`Pass` / `Fail` / `N/A` / `Not Verified`) | Evidence / Notes |
| --- | --- | --- | --- |
| HQG-01 | Approved Business Rules | `<Status>` | `<Notes>` |
| HQG-02 | Privacy | `<Status>` | `<Notes>` |
| HQG-03 | Security | `<Status>` | `<Notes>` |
| HQG-04 | Authorization | `<Status>` | `<Notes>` |
| HQG-05 | Tenant Isolation | `<Status>` | `<Notes>` |
| HQG-06 | Data Protection | `<Status>` | `<Notes>` |
| HQG-07 | Accessibility (WCAG 2.2 AA) | `<Status>` | `<Notes>` |
| HQG-08 | Functional Correctness | `<Status>` | `<Notes>` |
| HQG-09 | No Unacceptable Regressions | `<Status>` | `<Notes>` |
| HQG-10 | Approved Scope | `<Status>` | `<Notes>` |
| HQG-11 | Required Localization (AR RTL & EN LTR) | `<Status>` | `<Notes>` |
| HQG-12 | Required Validation Evidence | `<Status>` | `<Notes>` |

## 14. Browser Evidence

- **Environment & Browsers Tested:** `<e.g., Chromium/Firefox/WebKit, viewports tested>`
- **Captured Artifacts (Synthetic Data Only):** `<Links to screenshots, before/after comparisons, or recordings — OR explicitly mark "Visual Validation Incomplete / Not Verified" with reason>`
- **Console / Network Observations:** `<Actual errors/warnings observed, or "0 unexpected console/network errors">`

## 15. Identified Weaknesses

1. `<Specific weakness with file/screen evidence>`

## 16. Required Refinements

- **Blocking (Must Fix Before Approval/Delivery):** `<List>`
- **Non-Blocking (Recommended Polish):** `<List>`

## 17. Remaining Limitations

- `<Honest disclosure of technical, backend, device, or test constraints>`

## 18. Review Recommendation

- **Recommendation:** `Ready for Product Owner Approval` | `Revise & Re-Evaluate` | `Blocked (Decision Required)`
- **Summary Rationale:** `<Concise evidence-backed reasoning>`

## 19. Product Owner Approval Status

- **Status:** `Pending Product Owner Review` | `Approved` | `Changes Requested` | `Rejected`
- **Approval Date & Notes:** `<Recorded only after explicit PO sign-off>`
