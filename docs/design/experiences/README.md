# Page & Journey Experience Specifications (`docs/design/experiences/`)

- **Directory Status:** `Active (First Mode A Experience Implemented — OC-DESIGN-002)`
- **Scope Rule (`OC-DESIGN-001` §17, §23):** Individual page specifications (Authentication, Home, Gallery, Timeline, Memory Books, Creative Studio, Admin Portal, etc.) are **explicitly out of scope** for `OC-DESIGN-001`. This directory MUST remain empty of page designs until the Global Design Constitution is approved by the Product Owner and individual Mode A tasks are authorized.

---

## 1. Purpose

This folder holds **approved and proposed page-level or journey-level Experience Design Specifications** that specialize the Global Design Constitution (`docs/design/00`–`14`) for specific OurChapter surfaces.

Page specifications sit at **Tier 7** of the Source-of-Truth Hierarchy ([00-DESIGN-INDEX.md](../00-DESIGN-INDEX.md)):

- They **MAY** define distinct page personality, creative concept, signature interactions, signature motion, living elements, and layout choreography.
- They **MUST NOT** silently contradict the Global Design Constitution, approved design decisions (`13-DESIGN-DECISION-LOG.md`), screen behavior contracts (`docs/ui-ux/interaction-states.md`), security rules (`ADR 003`), architecture rules (`docs/architecture.md`), or approved backend contracts.

---

## 2. File Naming & Organization Conventions

When a future **Mode A — Major Experience Design** task is authorized, organize specifications cleanly by coherent user journey rather than fragmenting tiny sub-views:

- **Naming Pattern:** `<kebab-case-journey-or-surface>.md`
  - Examples of future journeys (for illustration only — **none are started or scoped here**):
    - `authentication-experience.md` (`S03`–`S06`)
    - `public-entry-and-onboarding.md` (`S01`, `S07`–`S08`)
    - `workspace-home-experience.md` (`S09`)
    - `memories-explorer-and-detail.md` (`S10`–`S12`)
    - `journey-and-rediscovery.md` (`S23`)
    - `memory-books-and-reader.md` (`S15`–`S18`)
    - `time-capsules-experience.md` (`S22`)
- **Mandatory Starting Template:** Every specification **MUST** be authored from [templates/EXPERIENCE-DESIGN-TEMPLATE.md](../templates/EXPERIENCE-DESIGN-TEMPLATE.md) so all 13 creative dimensions, responsive/Arabic-first details, complete interaction states, privacy/security rules, and acceptance criteria are covered.
- **Screen Inventory Traceability:** Every specification **MUST** reference its exact `S01`–`S32` screen IDs from [docs/ui-ux/screen-inventory.md](../../ui-ux/screen-inventory.md) and state rules from [docs/ui-ux/interaction-states.md](../../ui-ux/interaction-states.md).

---

## 3. Lifecycle & Approval Rules

Every experience specification **MUST** display an explicit status at the top of the file:

| Status | Meaning | Implementation Permitted? |
| --- | --- | --- |
| `Draft` | In exploration / self-critique (Steps 04–10) | **No** |
| `Proposed` | Submitted for Product Owner approval at Step 11 | **No** |
| `Approved` | Explicitly approved by Product Owner (logged in `13-DESIGN-DECISION-LOG.md`) | **Yes** (within approved scope) |
| `Implemented` | Built, browser-validated, quality-gated, and delivered | Maintenance/Mode B refinements only |
| `Superseded` | Replaced by a newer PO-approved specification (retained for traceability) | No — follow replacement spec |

---

## 4. Index of Experience Specifications

*No page-specific experience specifications exist yet. Add rows here only as authorized Mode A tasks begin after Product Owner approval of `OC-DESIGN-001`.*

| Experience Spec | Screen IDs | Surface Tier | Status | Decision Log ID |
| --- | --- | --- | --- | --- |
| [01-AUTHENTICATION-EXPERIENCE.md](./01-AUTHENTICATION-EXPERIENCE.md) — *The Opening Chapter (The Living Book)* | `S03`–`S06` (`/auth/*`) | Tier 1 — Signature | `Approved & Implemented` | `DD-007`, `DD-009`, `DD-010` |
| [02-LANDING-EXPERIENCE.md](./02-LANDING-EXPERIENCE.md) — *The Living Sanctuary Prologue (غرفة الذكريات المضيئة)* | `S01` (`/`), `S02` (`/unavailable`), `PublicShell` | Tier 1 — Signature (`S01`) / Tier 3 — Utility (`S02`) | `Approved & Implemented` | `DD-011`, `DD-012` |
| [03-ONBOARDING-AND-INVITE-EXPERIENCE.md](./03-ONBOARDING-AND-INVITE-EXPERIENCE.md) — *Authoring & Binding Your First Living Book & The Partner's Sealed Key* | `S07` (`/onboarding`), `S08` (`/invite/:token`), `AuthLayout`, `PartnerInvitationPanel` | Tier 1 — Signature | `Approved & Implemented` | `DD-013` |
| [04-PROFILE-AND-SECURITY-EXPERIENCE.md](./04-PROFILE-AND-SECURITY-EXPERIENCE.md) — *The Living Celestial Timepiece & Concentric Vault Lock* | `S27` (`/app/settings/profile`), `S28` (`/app/settings/security`), `SettingsNav` | Tier 2 / Tier 3 — Account & Trust Sanctuary | `Approved & Implemented` | `DD-014` |
| [05-WORKSPACE-HOME-EXPERIENCE.md](./05-WORKSPACE-HOME-EXPERIENCE.md) — *The Living Memory Sanctuary & Velvet Sanctuary Shell* | `S09` (`/app/home`), `WorkspaceShell` (`NavigationFrame` non-admin + `NotificationBell`) | Tier 1 — Signature (`S09`) / Tier 2 — Workspace Frame | `Approved & Implemented` | `DD-015`, `DD-016` |
| [06-SPACE-SETTINGS-EXPERIENCE.md](./06-SPACE-SETTINGS-EXPERIENCE.md) — *The Living Sanctuary Atelier & Velvet Canopy Header v2* | `S29` (`/app/settings/space`), `S09` (`/app/home` Full-Twilight), `WorkspaceShell` Header v2 | Tier 1 — Signature (`S29`, `S09`) / Tier 2 — Workspace Frame | `Approved & Implemented` | `DD-016`, `DD-017` |
| [07-MEMORIES-CATEGORIES-MEDIA-EXPERIENCE.md](./07-MEMORIES-CATEGORIES-MEDIA-EXPERIENCE.md) — *The Living Memory Gallery, Illuminated Archive & Luminous Darkroom* | `S10` (`/app/memories`), `S13` (`/app/categories`), `S14` (`/app/media`) | Tier 1 — Core Workspace Trio | `Approved & Implemented` | `DD-018`, `DD-017` |
| [08-LIBRARY-JOURNEY-INBOX-CAPSULES-RECOVERY-SETTINGS-EXPERIENCE.md](./08-LIBRARY-JOURNEY-INBOX-CAPSULES-RECOVERY-SETTINGS-EXPERIENCE.md) — *Velvet Library, Celestial Observatory, Starlight Lantern Inbox, Wax-Sealed Vault, Restoration Hearth & Full-Twilight Profile/Security* | `S15` (`/app/books`), `S23` (`/app/journey`), `S24` (`/app/notifications`), `S22` (`/app/capsules*`), `S25` (`/app/recovery`), `S27` (`/app/settings/profile`), `S28` (`/app/settings/security`) | Tier 1–3 — Seven-Page Sanctuary Wave | `Approved & Implemented` | `DD-019`, `DD-017` |
| [09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md](./09-MEMORIES-SUBPAGES-AND-BOOKS-ECOSYSTEM-EXPERIENCE.md) — *Memory Craft Desk, Exhibition Room, Linked Book, Books Ecosystem (`S15b`–`S19`, `S26`), QR Portal (`S21`) & Unified Twilight Shell* | `S11`, `S12`, `/app/journey/linked-book/:id`, `S15b`, `S16`, `S17`, `S18`, `S19`, `S21`, `S26` | Tier 1–3 — Complete Couple Sanctuary | `Approved & Implemented` | `DD-020`, `DD-017` |
