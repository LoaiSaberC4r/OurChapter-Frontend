# OurChapter frontend contributor rules

## Engineering, Security, Architecture & Verification Rules

Read README.md, docs/baseline.md, docs/architecture.md, docs/security/session-and-data-lifecycle.md, the integration gaps and the verification ledger before changing behavior. Confirm the task, checkout and reviewed backend revision. Work only in the authorized frontend. Keep Wasla and backend read-only. Do not publish or create a remote without the owner's direction.

Use the exact Node and npm pins, local CLI, strict standalone Angular, SCSS logical properties and Signals for synchronous view state. Use RxJS for cancellable IO and tear down subscriptions. Keep private state scoped. Keep pages and API orchestration out of generic UI. Import public capability APIs only, lazy-load routes, and do not add an empty module or placeholder action. Keep synthetic examples under src/dev and tests. Register no proof routes in production. Follow the import table and automated checks in docs/architecture.md.

Treat the current server as the authority. Generate contract changes through the reviewed scripts. Never change generated files by hand or copy endpoint strings into templates. Inspect method, statuses, transport, permissions, operation key, version, and recovery semantics. Mutations require the exact command policy. Never silently retry an unsafe operation, overwrite conflicts or infer membership from absence. Validate account, session, couple and resource before disclosure. Freeze or clear private views on denial, cancel pending work, and discard late replies. Do not put protected data, proofs, credentials or tokens in persistent browser storage, analytics, logs, query strings or screenshots. Use only the confirmed hub transport and authorized byte readers.

Ship English and Arabic messages together, with matching parameters and direction-aware controls. Preserve user text, document coordinates, civil dates and time zones. Keep keyboard alternatives, focus return, live status, reduced motion and neutral unavailable states. Inspect small screens, both directions, large type and keyboard navigation. Use original or licensed assets with notices.

Run npm ci, npm run verify, both npm audits and applicable live tests in isolation. Document changes to decisions, operation and screen mappings, gaps, screenshots, actual test counts, skipped checks and blockers. Never use real mail, accounts or media in tests. Keep the disposable SQL fixture and live outputs outside production. Do not weaken a gate to pass it. Report partial evidence as such.

## Design Constitution & Experience Operating Framework

Before starting any frontend experience, UI, styling, typography, motion, feedback, responsive, or accessibility task, load the authoritative design governance progressively:

1. Read [docs/design/00-DESIGN-INDEX.md](docs/design/00-DESIGN-INDEX.md), [docs/design/01-DESIGN-MANIFESTO.md](docs/design/01-DESIGN-MANIFESTO.md), and [docs/design/14-AGENT-OPERATING-PROTOCOL.md](docs/design/14-AGENT-OPERATING-PROTOCOL.md).
2. Declare the applicable execution mode (**Mode A** Major Experience Design, **Mode B** Targeted UI Improvement, or **Mode C** Maintenance & Bug Fix) and follow [docs/design/10-MANDATORY-DESIGN-WORKFLOW.md](docs/design/10-MANDATORY-DESIGN-WORKFLOW.md) proportionally.
3. Load only task-relevant experience systems (`docs/design/02`–`09`), [docs/design/12-DESIGN-ANTI-PATTERNS.md](docs/design/12-DESIGN-ANTI-PATTERNS.md), and [docs/design/13-DESIGN-DECISION-LOG.md](docs/design/13-DESIGN-DECISION-LOG.md).
4. Respect the Source-of-Truth Hierarchy: business rules, privacy/security (`docs/security/session-and-data-lifecycle.md`), architecture (`docs/architecture.md`), and screen behavior contracts (`docs/ui-ux/interaction-states.md`) MUST NOT be silently overridden by creative proposals. Document conflicts and request Product Owner clarification.
5. Enforce all 12 Non-Negotiable Hard Quality Gates and the 4-dimension Definition of Done in [docs/design/11-DESIGN-QUALITY-GATES.md](docs/design/11-DESIGN-QUALITY-GATES.md). Request explicit Product Owner approval before changing approved philosophy, page concepts, final color/font tokens, animation libraries, dependencies, or product scope.
6. **`Build Passed ≠ Experience Approved`**: validate UI changes in a real browser across required viewports, Arabic RTL and English LTR, keyboard navigation, reduced motion, and relevant states using synthetic data only. For pure documentation tasks, run documentation/link/config verification rather than unnecessary application test expansion; for application behavior changes, keep `npm run verify` green and add essential, regression-focused tests.
7. Report results honestly using explicit categories (`Implemented`, `Verified`, `Not verified`, `Pending`, `Blocked`, `Proposed`) and never fabricate evidence or approval status.

### Persistent Antigravity Customizations

- **Workspace rules:** `.agents/rules/ourchapter-design-governance.md` (`always_on`) and `.agents/rules/ourchapter-ui-experience-guardrails.md` (`model_decision`).
- **Reusable workflows (Workspace Skills):** `.agents/skills/oc-major-experience-design`, `oc-targeted-ui-improvement`, `oc-maintenance-bug-fix`, `oc-design-review`, `oc-visual-validation`, `oc-experience-implementation`, and `oc-design-decision-log` (modern Antigravity skills replacing deprecated `.agents/workflows/*.md`; see [docs/design/14-AGENT-OPERATING-PROTOCOL.md](docs/design/14-AGENT-OPERATING-PROTOCOL.md) for activation details).
