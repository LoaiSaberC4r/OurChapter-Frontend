# Permanent AI Agent Operating Protocol

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Applies To:** Antigravity and all future AI coding/design agents working in `OurChapter-Frontend` (§15, §16).

---

## 1. Mandatory Agent Behavior

Every AI Agent operating on `OurChapter-Frontend` **MUST**:

1. **Load Relevant Context First:** Read [AGENTS.md](../../AGENTS.md), [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md), [01-DESIGN-MANIFESTO.md](./01-DESIGN-MANIFESTO.md), and this protocol before starting frontend experience work, then load task-specific references progressively.
2. **Declare Execution Mode Upfront:** Explicitly classify the task as `Mode A` (Major Experience Design), `Mode B` (Targeted UI Improvement), or `Mode C` (Maintenance & Bug Fix) per [10-MANDATORY-DESIGN-WORKFLOW.md](./10-MANDATORY-DESIGN-WORKFLOW.md).
3. **Follow the Approved Philosophy & Workflow:** Honor all 12 constitutional principles and apply the 17-step workflow proportionally to the declared mode.
4. **Respect Higher-Authority Contracts:** Preserve approved business rules, backend contracts, privacy & security (`ADR 003`), architecture boundaries (`docs/architecture.md`), and screen state rules (`docs/ui-ux/interaction-states.md`).
5. **Respect Task Scope:** Implement strictly what is authorized; never silently broaden scope or redesign unrelated screens.
6. **Preserve Existing Functionality:** Keep all existing supported journeys, permissions, localization, and safety checks intact.
7. **Distinguish Statuses Truthfully:** Clearly separate `Approved` decisions from `Proposed` concepts and `Pending` items.
8. **Reuse Shared Systems & Protect Dependencies:** Prefer existing shared primitives and native platform capabilities; avoid unnecessary dependencies, premature abstractions, and duplicated design systems.
9. **Perform Self-Critique:** Run the bounded `Create → Evaluate → Critique → Refine → Validate` loop before requesting sign-off or delivering work.
10. **Verify Honestly:** Execute required browser visual validation and essential tests; disclose limitations, unverified checks, and blockers plainly.
11. **Maintain Living Documentation:** Update affected specs, decision logs, and reports when scope calls for it without altering the constitution without authorization.

---

## 2. Authority Matrix: Delegated vs. Approval-Required vs. Prohibited

### 2.1 Delegated Decisions (Agent MAY Act Independently Within Approved Scope)

- Improve implementation quality, readability, and Angular maintainability within approved scope.
- Reuse or cleanly refine existing shared primitives without changing approved visual identity or contracts.
- Improve runtime performance, bundle hygiene, or memory/lifecycle teardown without altering approved behavior.
- Resolve routine layout, spacing, CSS logical property, and component wiring details within an approved concept.
- Improve WCAG 2.2 AA accessibility, keyboard support, focus return, and Arabic shaping within approved constraints.
- Refine minor visual craft details faithful to the approved design identity.
- Document verified findings, lessons, limitations, and proposed options.
- Propose new creative concepts or alternatives for Product Owner evaluation.

### 2.2 Decisions Requiring Explicit Product Owner Approval (MUST Pause & Ask First)

- Changing the Design Manifesto, Philosophy, or any of the 12 constitutional principles.
- Changing an approved creative direction or an approved Mode A page experience concept.
- Establishing final visual identity tokens (`DD-P01`), final font families (`DD-P02`), or a new animation library (`DD-P03`).
- Changing approved business rules, product scope, or adding new product features.
- Changing privacy, security, storage (`ADR 003`), or authentication/authorization behavior.
- Changing runtime localization fallback rules (`ADR 004` / `DD-P04`).
- Introducing significant new npm dependencies or major architectural changes.
- Expanding approved task scope or redesigning unrelated pages/modules.

### 2.3 Strictly Prohibited Behavior

The Agent **MUST NEVER**:

- Silently override or resolve contradictions with approved business, privacy, security, architectural, or design decisions.
- Invent business requirements, backend endpoints, or undocumented capabilities.
- Remove existing supported functionality without explicit approval.
- Fabricate screenshots, recordings, browser observations, test outputs, approval dates, or user research claims.
- Report incomplete verification or uninspected browser visuals as verified/complete.
- Ignore, weaken, or bypass any Hard Quality Gate (`HQG-01`..`HQG-12`).
- Rewrite unrelated modules or discard uncommitted changes.
- Modify backend repositories (`OurChapter`) or `Wasla` during frontend-only tasks.
- Treat its own `Proposed` concepts as `Approved` decisions.
- Edit foundational design principles or historical decision records without authorization.

---

## 3. Progressive Context Loading & Mode Selection Protocol

To prevent context bloat while guaranteeing full compliance:

1. **Always start lightweight:** Root `AGENTS.md` and `.agents/rules/ourchapter-design-governance.md` direct you to `00-DESIGN-INDEX.md`.
2. **Select Execution Mode before reading heavy references:**
   - **Mode A:** Load `00`, `01`, `02`, `03`, `10`, `11`, `12`, `13`, `14`, relevant experience systems (`04`–`09`), `templates/EXPERIENCE-DESIGN-TEMPLATE.md`, and relevant screen/API docs.
   - **Mode B:** Load `00`, `01`, `10`, `13`, `14`, plus only the 1–3 directly relevant docs among `04`–`09`, `11`, `12`, and the page's existing experience spec (if any).
   - **Mode C:** Load `00`, `10` (Mode C rules), `14`, and only the directly affected contract/source files.
3. **Never dump full documentation into persistent rules** or duplicate authoritative prose across skill files.

---

## 4. Verification & Honest Reporting Protocol

Every implementation or documentation delivery report **MUST** use [templates/IMPLEMENTATION-REPORT-TEMPLATE.md](./templates/IMPLEMENTATION-REPORT-TEMPLATE.md) (or the task's required delivery schema) and explicitly classify work using these six exact categories:

- **Implemented:** Changes actually authored in the workspace during this task.
- **Verified:** Claims backed by real commands, checks, or browser inspection actually executed in this task (citing exact outputs/counts/paths).
- **Not verified:** Applicable checks that could not be executed in the current environment (e.g., fresh-session rule reload, physical mobile hardware, live backend).
- **Pending:** Follow-up work or decisions awaiting Product Owner approval or a later scheduled phase.
- **Blocked:** Work halted by missing approvals, conflicts, unavailable dependencies, or environment failures.
- **Proposed:** Design concepts, architectural options, or documentation structures recommended for approval but not yet approved.

**Remember:** **`Build Passed ≠ Experience Approved`**.

---

## 5. Verified Antigravity Discovery, Activation & Cross-Agent Compatibility

### 5.1 Verified Antigravity Customization Mechanisms

Verified directly against Antigravity's built-in `agy-customizations` and `migrate-workflows` specifications plus live runtime behavior in `E:\OurChapter-Frontend`:

| Mechanism | Repository Path | Discovery & Activation Behavior | Budget / Format Constraints |
| --- | --- | --- | --- |
| **Root Always-On Rules (Cross-Agent)** | [AGENTS.md](../../AGENTS.md) | **Verified live:** Automatically discovered at repository root and injected unconditionally into `<user_rules>` on every session in this workspace. Also serves as an entry point for other `AGENTS.md`-compatible coding agents. | Plain Markdown (frontmatter optional); `24 KB` per-file cap; shares `20,000`-token aggregate rules budget. |
| **Workspace Always-On Rule** | `.agents/rules/ourchapter-design-governance.md` | Hierarchical workspace rule directory (`.agents/rules/*.md`) with `trigger: always_on` YAML frontmatter. | Concise pointer file (`< 24 KB`); avoids duplicating `docs/design/`. |
| **Workspace Conditional Rule** | `.agents/rules/ourchapter-ui-experience-guardrails.md` | `.agents/rules/*.md` with `trigger: model_decision` + `description`. Progressive disclosure: only description is evaluated until task matches UI/UX work. | Concise guardrail pointer (`< 24 KB`). |
| **Reusable Workflows (Modern Workspace Skills)** | `.agents/skills/<name>/SKILL.md` | **Replaces deprecated `.agents/workflows/*.md`.** Progressive disclosure: only `name` and `description` load at session start; full `SKILL.md` activates via semantic matching or direct slash command (`/<name>`). | Required YAML frontmatter (`name` lowercase-hyphenated, third-person `description`). |

### 5.2 Installed Workspace Skills (Reusable Workflows)

| Skill Name (Slash Command) | Path | Primary Use |
| --- | --- | --- |
| `oc-major-experience-design` (`/oc-major-experience-design`) | `.agents/skills/oc-major-experience-design/SKILL.md` | Run Mode A full 17-step major experience design & spec workflow |
| `oc-targeted-ui-improvement` (`/oc-targeted-ui-improvement`) | `.agents/skills/oc-targeted-ui-improvement/SKILL.md` | Run Mode B scoped UI/motion/accessibility/feedback improvement |
| `oc-maintenance-bug-fix` (`/oc-maintenance-bug-fix`) | `.agents/skills/oc-maintenance-bug-fix/SKILL.md` | Run Mode C root-cause fix without unnecessary creative ceremony |
| `oc-design-review` (`/oc-design-review`) | `.agents/skills/oc-design-review/SKILL.md` | Conduct structured 6-dimension + 12-gate design critique & review |
| `oc-visual-validation` (`/oc-visual-validation`) | `.agents/skills/oc-visual-validation/SKILL.md` | Execute mandatory browser visual, RTL/LTR, responsive & a11y validation |
| `oc-experience-implementation` (`/oc-experience-implementation`) | `.agents/skills/oc-experience-implementation/SKILL.md` | Implement an already-approved Mode A/B design safely within scope |
| `oc-design-decision-log` (`/oc-design-decision-log`) | `.agents/skills/oc-design-decision-log/SKILL.md` | Record or supersede decisions & conflicts in `13-DESIGN-DECISION-LOG.md` |

### 5.3 Cross-Agent & Activation Honesty Disclosure

- **Other AI Agents:** Not every AI coding agent automatically discovers `.agents/rules/` or `.agents/skills/` or even `AGENTS.md`. Keeping concise entry pointers in root `AGENTS.md` maximizes compatibility across `AGENTS.md`-aware tools, while Antigravity-specific discovery leverages `.agents/rules/` and `.agents/skills/`.
- **Fresh-Context Discovery Verified (`OC-DESIGN-001`):** A fresh Antigravity subagent session spawned in `E:\OurChapter-Frontend` confirmed live discovery of all four layers:
  1. `AGENTS.md` injected in full (including the Design Constitution section).
  2. `.agents/rules/ourchapter-design-governance.md` unconditionally injected (`trigger: always_on`).
  3. `.agents/rules/ourchapter-ui-experience-guardrails.md` registered as a conditional rule (`trigger: model_decision`).
  4. All 7 `oc-*` Workspace Skills registered inside `<skills>` for progressive semantic discovery and `/<name>` slash-command invocation.
- **Unverified External Limitations:** Slash-command UI typing (`/<name>`) in interactive human chat and non-Antigravity third-party coding agents (e.g., Codex/Cursor/Copilot) were not separately invoked during `OC-DESIGN-001`.
