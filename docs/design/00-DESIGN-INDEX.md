# OurChapter Design Index

- **Document Status:** `Draft — Ready for Product Owner Review` (Task `OC-DESIGN-001`)
- **Design Philosophy:** **OurChapter — Living Memories Experience**
- **Creative Direction:** **Nostalgic Dreamscape**
- **Scope:** Authoritative global design constitution, experience systems, workflow, governance, and AI Agent operating framework for `OurChapter-Frontend`.

> **Normative Language:** Throughout `docs/design/`, **MUST** denotes a mandatory requirement, **SHOULD** denotes a strong recommended practice with justified exceptions only, and **MAY** denotes an optional practice.

---

## 1. Entry Point & Mandatory Reading Order

Before starting any frontend experience, UI, styling, motion, or interaction work, read in the following order using **progressive context loading** (do not load every detailed specification unnecessarily):

### Tier 1 — Always Read First (Core Constitutional Baseline)

1. [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md) — Navigation, context-loading rules, and source-of-truth hierarchy.
2. [01-DESIGN-MANIFESTO.md](./01-DESIGN-MANIFESTO.md) — Official identity, Arabic manifesto, 12 constitutional principles, and product boundaries.
3. [14-AGENT-OPERATING-PROTOCOL.md](./14-AGENT-OPERATING-PROTOCOL.md) — Permanent AI Agent responsibilities, delegated authority, approval boundaries, and prohibited behaviors.
4. [10-MANDATORY-DESIGN-WORKFLOW.md](./10-MANDATORY-DESIGN-WORKFLOW.md) — Execution mode selection (`Mode A`, `Mode B`, `Mode C`), 17-step workflow, self-critique loop, and visual validation protocol.

### Tier 2 — Load by Task & Execution Mode

5. [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md) — Approved, proposed, pending, rejected, and superseded design decisions plus active conflict disclosures.
6. [11-DESIGN-QUALITY-GATES.md](./11-DESIGN-QUALITY-GATES.md) — Weighted evaluation dimensions, non-negotiable Hard Quality Gates, visual validation checklist, and Permanent Definition of Done.
7. [12-DESIGN-ANTI-PATTERNS.md](./12-DESIGN-ANTI-PATTERNS.md) — Rejected design practices, rationale, alternatives, and review checks.
8. Task-relevant **Experience System References** (`02` through `09` below) and any approved page specification under [experiences/README.md](./experiences/README.md).

---

## 2. Document Responsibilities

| Document | Responsibility | When to Load |
| --- | --- | --- |
| [00-DESIGN-INDEX.md](./00-DESIGN-INDEX.md) | Entry point, reading order, progressive loading strategy, source-of-truth hierarchy, documentation status | Every frontend experience task |
| [01-DESIGN-MANIFESTO.md](./01-DESIGN-MANIFESTO.md) | Official identity, creative direction, core Arabic manifesto, product boundaries, 12 constitutional principles | Every frontend experience task |
| [02-EMOTIONAL-DESIGN.md](./02-EMOTIONAL-DESIGN.md) | Emotional connection, modern nostalgia, visual storytelling, meaningful retention, user autonomy | Mode A; Mode B when changing emotional/storytelling surfaces |
| [03-CREATIVE-INNOVATION.md](./03-CREATIVE-INNOVATION.md) | 13-dimension creative framework, multi-concept exploration, signature experiences, repeated-use ergonomics | Mode A; Mode B for signature interaction refinements |
| [04-VISUAL-DESIGN-SYSTEM.md](./04-VISUAL-DESIGN-SYSTEM.md) | Visual composition, emotional color philosophy, lighting & atmosphere, materials, depth & physicality | Mode A; Mode B visual/layout/theme/surface work |
| [05-MOTION-DESIGN-SYSTEM.md](./05-MOTION-DESIGN-SYSTEM.md) | 14 motion categories, choreography, timing, RTL/LTR motion direction, performance, reduced motion, POC rules | Mode A; Mode B motion/transition work |
| [06-LIVING-TYPOGRAPHY.md](./06-LIVING-TYPOGRAPHY.md) | 11 typography roles, kinetic text techniques, Arabic shaping protection, readability & accessibility | Mode A; Mode B typography/text-reveal work |
| [07-PHOTO-AND-MEDIA-EXPERIENCE.md](./07-PHOTO-AND-MEDIA-EXPERIENCE.md) | Photo-first hierarchy, composition, immersive viewing, media states, playback control, private media safety | Mode A/B touching photography, galleries, books, capsules, or media |
| [08-FEEDBACK-AND-INTERACTIONS.md](./08-FEEDBACK-AND-INTERACTIONS.md) | 14 global feedback states, unified toast/notification philosophy, pattern matrix, 16 micro-interactions, optional sound | Mode A/B touching forms, errors, loading, notifications, or micro-interactions |
| [09-RESPONSIVE-AND-ACCESSIBILITY.md](./09-RESPONSIVE-AND-ACCESSIBILITY.md) | Arabic First, RTL/LTR bilingual architecture, desktop/tablet/mobile adaptation, WCAG 2.2 AA hard requirements | Mode A/B/C touching layout, localization, keyboard, focus, or responsiveness |
| [10-MANDATORY-DESIGN-WORKFLOW.md](./10-MANDATORY-DESIGN-WORKFLOW.md) | 17-step workflow, execution modes (A/B/C), self-critique loop, browser visual validation protocol | Every frontend experience task |
| [11-DESIGN-QUALITY-GATES.md](./11-DESIGN-QUALITY-GATES.md) | Weighted evaluation criteria (100%), 12 Hard Quality Gates, visual checklist, 4-dimension Definition of Done | Mode A/B before delivery; Mode C for applicable gates |
| [12-DESIGN-ANTI-PATTERNS.md](./12-DESIGN-ANTI-PATTERNS.md) | 30 rejected design patterns with rationale, alternatives, exceptions, and review signals | Mode A design & critique; Mode B/C during design review |
| [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md) | Traceable decision register (Approved/Proposed/Pending/Rejected/Superseded) & active conflicts ledger | Every task before proposing changes or resolving ambiguity |
| [14-AGENT-OPERATING-PROTOCOL.md](./14-AGENT-OPERATING-PROTOCOL.md) | Permanent AI Agent duties, delegated scope, approval triggers, prohibitions, Antigravity activation reference | Every AI Agent session |

### Templates & Experience Specs

- [templates/EXPERIENCE-DESIGN-TEMPLATE.md](./templates/EXPERIENCE-DESIGN-TEMPLATE.md) — Mandatory blueprint for Mode A major experience specifications.
- [templates/DESIGN-REVIEW-TEMPLATE.md](./templates/DESIGN-REVIEW-TEMPLATE.md) — Structured self-critique and Product Owner review record.
- [templates/IMPLEMENTATION-REPORT-TEMPLATE.md](./templates/IMPLEMENTATION-REPORT-TEMPLATE.md) — Evidence-based delivery report template.
- [experiences/README.md](./experiences/README.md) — Organization, naming, and lifecycle rules for future page-specific experience specifications (none authored in `OC-DESIGN-001`).

---

## 3. Progressive Context Loading Strategy

AI Agents **MUST** minimize unnecessary token load while guaranteeing constitutional compliance:

| Execution Mode | Mandatory Reads | Conditional Reads (Load Only What Applies) |
| --- | --- | --- |
| **Mode A — Major Experience Design** | `AGENTS.md`, `00`, `01`, `02`, `03`, `10`, `11`, `12`, `13`, `14`, relevant screen/API contracts | Experience systems `04`–`09` relevant to the surface; `templates/EXPERIENCE-DESIGN-TEMPLATE.md` |
| **Mode B — Targeted UI Improvement** | `AGENTS.md`, `00`, `01`, `10`, `13`, `14` | Only the 1–3 relevant docs among `04`–`09`, `11`, `12`, plus any approved `experiences/*.md` for that page |
| **Mode C — Maintenance & Bug Fix** | `AGENTS.md`, `00`, `10` (Mode C section), `14` | Only the directly affected contract (`interaction-states.md`, `09`, `08`, or existing `experiences/*.md`) |

---

## 4. Source-of-Truth Hierarchy & Conflict Management

When requirements overlap, higher tiers govern lower tiers. **Creative ambition MUST NOT silently override tiers 1–4.**

| Priority | Authority Layer | Authoritative Repository References |
| --- | --- | --- |
| 1 | **Approved Business Requirements & Business Rules** | Backend baseline & reviewed contracts ([docs/baseline.md](../baseline.md), [contracts/baseline.json](../../contracts/baseline.json), [docs/api/operation-coverage.csv](../api/operation-coverage.csv), [docs/api/integration-gaps.md](../api/integration-gaps.md)) |
| 2 | **Privacy, Security & Data Lifecycle Requirements** | [docs/security/session-and-data-lifecycle.md](../security/session-and-data-lifecycle.md) (ADR 003), [docs/api/transport.md](../api/transport.md) |
| 3 | **Approved Engineering Architecture & ADRs** | [docs/architecture.md](../architecture.md), [docs/adr/001-stack-and-boundaries.md](../adr/001-stack-and-boundaries.md), [docs/adr/004-localization.md](../adr/004-localization.md), [docs/adr/008-realtime.md](../adr/008-realtime.md), [docs/adr/009-studio.md](../adr/009-studio.md), [docs/adr/contract-generation.md](../adr/contract-generation.md), [AGENTS.md](../../AGENTS.md) |
| 4 | **Approved Screen Behavioral & State Contracts** | [docs/ui-ux/screen-inventory.md](../ui-ux/screen-inventory.md), [docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md) |
| 5 | **Global Design Constitution** | `docs/design/00` through `14` (governs all experience design once approved by Product Owner) |
| 6 | **Approved Design Decisions** | Entries marked `Approved` in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md) |
| 7 | **Approved Page-Specific Experience References** | Future approved files under `docs/design/experiences/` (may specialize global principles; MUST NOT silently contradict them) |
| 8 | **Current Task Instructions** | Scoped prompt/ticket approved for the active task (cannot silently alter constitutional or business rules without explicit authorization) |
| 9 | **Existing Implementation & Historical Visual Baseline** | Current `src/` code, [docs/ui-ux/design-system.md](../ui-ux/design-system.md), [docs/adr/editorial-ui.md](../adr/editorial-ui.md) — **represents current runtime reality, NOT automatic design quality approval** |

### Mandatory Conflict Resolution Procedure

If an agent discovers a contradiction between any layers (for example, between the new Arabic-first constitution and `ADR 004`, or between a creative concept and `ADR 003` CSP/storage constraints), the agent **MUST**:

1. Identify the exact conflict and quote both sources.
2. List all affected documents, screens, and technical surfaces.
3. Explain the concrete product, security, accessibility, or implementation impact.
4. Preserve all higher-priority approved requirements (business, privacy, security, architecture) without silently overriding them.
5. Record the conflict in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md) and request explicit Product Owner clarification.
6. Update affected documentation and mark superseded records only **after** Product Owner approval.

---

## 5. Relationship to Existing `docs/ui-ux/` & Persistent Agent Customizations

### Coexistence with `docs/ui-ux/`

- [docs/ui-ux/screen-inventory.md](../ui-ux/screen-inventory.md) and [docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md) remain authoritative functional, permission, API, and state-transition references for screens `S01`–`S32`.
- [docs/ui-ux/design-system.md](../ui-ux/design-system.md) ("Modern Editorial") and [docs/adr/editorial-ui.md](../adr/editorial-ui.md) document the **existing Phase 0–05 runtime visual tokens and shared component map**. They are preserved intact so current engineering behavior stays accurately documented, and are designated as **Current Implemented Baseline (Pending Superseding)** once future color tokens, typography, and redesign phases are approved under `docs/design/`.

### Persistent Agent Rules & Reusable Workflows

- **Cross-agent entry point:** [AGENTS.md](../../AGENTS.md) (always-active root rules for Antigravity and compatible coding agents).
- **Antigravity workspace rules:**
  - `.agents/rules/ourchapter-design-governance.md` (`trigger: always_on`)
  - `.agents/rules/ourchapter-ui-experience-guardrails.md` (`trigger: model_decision`)
- **Antigravity reusable workflows (Workspace Skills):** Implemented under `.agents/skills/<name>/SKILL.md` (modern Antigravity standard replacing deprecated `.agents/workflows/*.md`; see [14-AGENT-OPERATING-PROTOCOL.md](./14-AGENT-OPERATING-PROTOCOL.md) for full catalog and activation details).

---

## 6. Current Documentation Status

| Area | Status | Notes |
| --- | --- | --- |
| Design Constitution & Governance (`docs/design/00`–`14`, templates) | `Approved` (`DD-P06`, PR #11 merged on `main`) | Approved baseline governing all Mode A/B/C frontend experience work. |
| Authentication Experience (`01-AUTHENTICATION-EXPERIENCE.md`) | `Approved & Implemented` (`DD-007`, PR #12 merged on `main`) | First practical Mode A expression (*The Opening Chapter — The Living Book*) visually approved by Product Owner on `2026-12-31`. |
| Public Landing Experience (`02-LANDING-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-003`, PR #13 merged, `DD-011`, `DD-012`) | Mode A *The Living Sanctuary Prologue* across `S01 /`, `PublicShell`, and `S02 /unavailable` + global `El Messiri`/`Tajawal` typography (`DD-011`) + Auth living motion polish. |
| Onboarding & Partner Invitation (`03-ONBOARDING-AND-INVITE-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-004`, PR #14 merged, `DD-013`) | Mode A *Authoring & Binding Your First Living Book & The Partner's Sealed Key* across `S07 /onboarding`, `S08 /invite/:token`, `AuthLayout`, and `PartnerInvitationPanel`. |
| Profile & Account Security (`04-PROFILE-AND-SECURITY-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-005`, PR #14 merged, `DD-014`) | Mode A *The Living Celestial Timepiece & Concentric Vault Lock* across `S27 /app/settings/profile`, `S28 /app/settings/security`, and `SettingsNav`. |
| Workspace Sanctuary Shell & Home (`05-WORKSPACE-HOME-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-006`, `DD-015`; Full-Twilight upgrade `OC-DESIGN-007`, `DD-016`) | Mode A *The Living Memory Sanctuary & Velvet Sanctuary Shell* across `S09 /app/home` and non-admin `WorkspaceShell`. |
| Living Space Settings Atelier & Canopy Header v2 (`06-SPACE-SETTINGS-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-007`, `DD-016`, `DD-017`) | Mode A *The Living Sanctuary Atelier* (`S29 /app/settings/space`), Full-Twilight `S09 /app/home` upgrade, Velvet Canopy Header v2 (`WorkspaceShell`), and permanent `DD-017` slow calligraphic Enter/Exit motion rule. |
| Living Memory Gallery, Illuminated Archive & Luminous Darkroom (`07-MEMORIES-CATEGORIES-MEDIA-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-008`, `DD-018`) | Mode A Full-Twilight trio across `S10 /app/memories`, `S13 /app/categories`, and `S14 /app/media` with distinct per-page creative metaphors, bespoke animated SVG emblems per block, and `DD-017` slow writing & Enter/Exit scroll choreography. |
| Seven-Page Full-Twilight Sanctuary Wave (`08-LIBRARY-JOURNEY-INBOX-CAPSULES-RECOVERY-SETTINGS-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-009`, `DD-019`) | Mode A Full-Twilight experiences across `S15 /app/books`, `S23 /app/journey`, `S24 /app/notifications`, `S22 /app/capsules*`, `S25 /app/recovery`, plus Full-Twilight + `DD-017` upgrade of `S27 /app/settings/profile`, `S28 /app/settings/security`, and `NavigationFrame` Twilight mobile drawer. |
| Memory Sub-Pages, Linked Book & Books Ecosystem (`09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md`) | `Approved & Implemented` (`OC-DESIGN-010`–`012`, `DD-020`–`022`) | Completes 100% couple-facing Full-Twilight coverage across `S11`–`S12` (flippable Warm-Paper Living Books + uncropped velvet memory folios), Linked Book, `S15b`–`S19` (direct Review & Finalize UX, hardened PDF export, Canva-simple Studio with handles & visual font picker, Twilight modal host), `S21`, `S26`, universal `[ocBookSwipe]`, export notification downloads, and proactive in-memory session refresh. |
| Global Color Tokens & Font Families | `Approved` (`DD-009`, `DD-011`) | Midnight Indigo / Deep Indigo / Royal Violet / Pure Paper palette (`DD-009`) and creative bilingual font stack `El Messiri Variable` + `Tajawal` + `Aref Ruqaa` / `Lora Variable` + `Inter Variable` + `Caveat` (`DD-011`) approved globally. |
| Motion Engine / Animation Libraries | `Approved (Native-First)` (`DD-P03`) | Native CSS 3D + WAAPI + Canvas 2D curved page curl validated with zero external animation libraries. |
| Active Conflicts Requiring PO Decision | `Resolved: CONFLICT-01 (DD-008), CONFLICT-02 direction (DD-009/DD-010)` / `Open: CONFLICT-03..06` | Remaining items tracked in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md). |
