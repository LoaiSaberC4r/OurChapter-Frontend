# Experience Design Specification — Seven-Page Full-Twilight Sanctuary Wave (`OC-DESIGN-009`)

- **Document Status:** `Approved & Implemented` *(Authorized end-to-end by Product Owner on `2027-01-01` from up-to-date `main`; builds on `DD-009`, `DD-011`, `DD-014`, `DD-016`, `DD-017`, and `DD-018`)*
- **Execution Mode:** **Mode A — Major Experience Design**
- **Target Screens & Surfaces:**
  - `S15` `/app/books` — *The Velvet Keepsake Library* (`Library`, `LibraryEmblem`)
  - `S23` `/app/journey` — *The Celestial Story Observatory & Living Atlas* (`JourneyPage`, `JourneyEmblem`)
  - `S24` `/app/notifications` — *The Starlight Lantern Dispatch* (`NotificationsPage`, `NotificationSettings`, `NotificationsEmblem`)
  - `S22` `/app/capsules` (`/new`, `/:id`, `/:id/edit`) — *The Wax-Sealed Time Vault* (`CapsulesPage`, `CapsulesEmblem`)
  - `S25` `/app/recovery` — *The Sanctuary Restoration Hearth* (`RecoveryPage`, `RecoveryEmblem`)
  - `S27` `/app/settings/profile` — *Full-Twilight Celestial Observatory Upgrade* (`ProfileSettingsPage`, `ProfileEmblem`)
  - `S28` `/app/settings/security` — *Full-Twilight Concentric Guardian Vault Upgrade* (`SecuritySettingsPage`, `SecurityEmblem`)
  - `WorkspaceLayout` + `NavigationFrame` (`twilight` opt-in expansion + Full-Twilight mobile drawer + Twilight switch/select option polish in `themes.scss`)
- **Decision Log Reference:** `DD-019` in [13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md)

---

## 1. Per-Page Creative Identity & Bespoke Animated SVG Emblems

Every surface expresses its own unmistakable emotional metaphor and animated SVG emblem vocabulary inside the unified **Midnight Indigo Full-Twilight Sanctuary** (`DD-009`, `DD-016`):

| Screen | Route | Creative Identity | Bespoke Animated SVG Emblems | Signature Living Experience |
| --- | --- | --- | --- | --- |
| **`S15` Our Library** | `/app/books` | **The Velvet Keepsake Library** (*مكتبتنا المضيئة*) | `LibraryEmblem`: `library`, `chronicle`, `draft`, `shelf` | Candlelit Chronicle Pedestal with tilting 3D Ambilight cover & live emerald dot, Studio Desk resume bookmark, velvet-indigo gilded book volumes (`oc-cover`), and smooth Grid ↔ List shelf transition. |
| **`S23` Our Journey** | `/app/journey` | **The Celestial Story Observatory & Living Atlas** (*مرصد رحلتنا وأطلس الذكريات*) | `JourneyEmblem`: `observatory`, `milestones`, `compass`, `atlas`, `chronicle` | Starlight stat domes, luminous Year-in-Review arcs, Discovery Lens navigation pills, nocturnal illuminated interactive World Atlas (`.atlas`) with glowing star pins, and photo-first Memory Echo cards (`a.sheet`). |
| **`S24` Notifications** | `/app/notifications` | **The Starlight Lantern Dispatch** (*فوانيس الرسائل والتنبيهات*) | `NotificationsEmblem`: `lantern`, `tuner`, `dispatch` | Calm glowing lantern stream with breathing golden unread beacons, smoked-glass Harmonic Preferences accordion (`<details>` / `<summary>`), twilight channel toggle pills, and `ToastService` confirmations. |
| **`S22` Time Capsules** | `/app/capsules*` | **The Wax-Sealed Time Vault** (*خزانة كبسولات الزمن المختومة*) | `CapsulesEmblem`: `vault`, `seal`, `quill`, `unveil` | Tri-state atmospheric cards (`draft` indigo parchment, `sealed` crimson-gold wax seal + live countdown, `available` radiant emerald-gold unlock), velvet letter-writing studio with Voice Recorder, and strict `ADR 003` sealed-payload privacy. |
| **`S25` Recovery Center** | `/app/recovery` | **The Sanctuary Restoration Hearth** (*مرفأ الاستعادة وحفظ الأمانات*) | `RecoveryEmblem`: `hearth`, `filter`, `hourglass`, `dualkey` | Calm 30-day safety-net cards distinguishing recoverable items from dual-partner permanent deletion approvals, integrated bulk restore panel, and `ToastService` feedback. |
| **`S27` Profile Settings** | `/app/settings/profile` | **Full-Twilight Celestial Observatory** | `ProfileEmblem`: `observatory`, `signature`, `mailbox` | Unified Full-Twilight smoked-glass identity & email cards paired with the live sticky `CelestialTimepiece`, Twilight `SettingsNav`, and full `DD-017` choreography across all blocks. |
| **`S28` Account Security** | `/app/settings/security` | **Full-Twilight Concentric Guardian Vault** | `SecurityEmblem`: `vault`, `password`, `totp`, `devices`, `ledger` | Unified Full-Twilight vault sections (`Password`, `TOTP`, `Active Sessions`, `Security History`) paired with the live `SecurityVaultLock`, luminous local offline QR frame, and complete `DD-017` choreography. |

---

## 2. Constitutional & Engineering Guardrails

1. **Permanent Motion Law (`DD-017`):** Every page opens with a poetic handwritten whisper (`1600ms–1650ms` ink reveal with golden pen-tip glow), cinematic display heading (`1350ms` curtain focus-pull), and smooth narrative subtitle, while every section below the fold waits via `[ocScrollAwaken]` and performs bi-directional Enter (`↓` / `↑`) and Exit (`is-departing-top` / `is-departing-bottom`) choreography with resting `opacity: 1` and full `prefers-reduced-motion: reduce` parity.
2. **Scoped Protection of Un-Refactored Routes:** `WorkspaceLayout.twilight` opts in strictly for these 7 surfaces (and the prior 5) while leaving `/app/memories/new`, `/app/memories/:id`, `/app/books/new`, `/app/books/:id/*`, and `/app/journey/linked-book/:id` cleanly on their existing light/bookspace styles with zero contrast regression.
3. **Privacy, Security & Budgets:** Zero new npm dependencies (`DD-P03`), zero hand-edits to `src/app/generated/`, strict `ADR 003` capsule sealing & local offline QR guarantees, CSS logical properties throughout, and all component SCSS files well below Angular's `10 kB` warn budget.
