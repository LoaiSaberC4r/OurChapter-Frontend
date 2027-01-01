# Experience Design Specification — Personal Profile & Account Security (`OC-DESIGN-005`)

- **Document Status:** `Approved & Implemented`
- **Execution Mode:** `Mode A — Major Experience Design`
- **Authority Tier:** Tier 7 (Page / Journey Experience Specification under [00-DESIGN-INDEX.md](../00-DESIGN-INDEX.md))

---

## 1. Experience Name

- **Experience Name:** **The Living Celestial Timepiece & Concentric Vault Lock** (*مرصد توقيتك الحيّ وقفل الخزانة الفلكي*) — Personal Profile (`S27`) & Account Security (`S28`) Experience
- **Screen Inventory IDs:** `S27` (`/app/settings/profile`), `S28` (`/app/settings/security`), and shared `SettingsNav`
- **Surface Tier:** `Tier 2 / Tier 3` — Personal Account Identity & High-Trust Security Sanctuary reachable both during the unpaired Onboarding flow and from inside an active Couple Workspace
- **Task / Ticket ID:** `OC-DESIGN-005`
- **Author & Date:** Antigravity Design & Engineering Agent (co-designed with Product Owner), 2027-01-01

---

## 2. Scope

- **In Scope:**
  - `src/app/features/settings/settings-nav.ts` — Elevated Nostalgic Dreamscape pill navigation tabs.
  - `src/app/features/settings/celestial-timepiece.ts` + `.scss` — Signature *Living Celestial Timepiece & Personal Sky* observatory component driven live by display name, language, IANA timezone, email-notification switch, and post-save confirmation signal.
  - `src/app/features/settings/profile-settings.page.ts` + `.scss` — Two-column adaptive layout pairing Pure Paper preference/email-change cards with the sticky Celestial Timepiece observatory and `LivingText` header.
  - `src/app/features/settings/security-vault-lock.ts` + `.scss` — Signature *Living Concentric Vault Lock* SVG dial (3 concentric rings bound live to real active device sessions, 2FA engagement, and security signals) + Vault Quick-Jump Chapter Rail.
  - `src/app/features/settings/security-settings.page.ts` + `.scss` — Integrates the Concentric Vault Lock, Golden Vault Plate for one-time 10 recovery codes, crisp indigo local QR frame (`0` external requests), and hover/focus-linked active session cards.
  - Bilingual i18n keys in `public/i18n/{ar,en}/settings.json`.
- **Explicitly Out of Scope:**
  - `S29 /app/settings/space`, `WorkspaceLayout` / `NavigationFrame` global shell redesign, backend APIs, generated files, and any new npm packages (`0` new deps).

---

## 3. Creative Concept & Distinct Innovations

- **Profile (`S27`) — *The Living Celestial Timepiece* (`oc-celestial-timepiece`):**
  - Translates real personal account preferences (`displayName`, `zone`, `language`, `notifyEmail`) into an interactive celestial twilight dome whose sky phase (`dawn`, `day`, `dusk`, `night`) and sun/moon orbital position update mathematically from the exact local time in the selected IANA timezone (`Intl.DateTimeFormat`).
  - Live ticking clock + civil date, embossed `El Messiri` author signature, lit/quiet email-update star, and a strict post-server-confirmation emerald-gold sweep sheen upon save.
- **Security (`S28`) — *The Living Concentric Vault Lock* (`oc-security-vault-lock`):**
  - Three concentric mechanical-light SVG rings bound strictly to real server state:
    1. **Outer Ring (Active Devices Orbit):** Renders glowing orbs matching `sessions().length`; current session glows emerald; hovering/focusing any device card below illuminates & scales that exact orb in the ring; revoking a device extinguishes its orb.
    2. **Middle Ring (2FA Lock):** Rests parted when 2FA is off; engages into an emerald-silver seal when `twoFactor === true`.
    3. **Inner Core (Identity & Signals):** Shifts smoothly to warm amber when server `signals.length > 0`.
  - **One-Time Recovery Codes Vault Plate:** Solemn Midnight Indigo & gold-bordered vault displaying the 10 single-use codes with fast staggered entrance (`35ms`) and Copy / Download / Done controls.
  - **Vault Quick-Jump Rail:** Smooth-scrolls to Password, 2FA, Active Devices, or Security History while keeping all 4 sections mounted for immediate access and zero E2E regressions.

---

## 4. Accessibility, Privacy & Engineering Guardrails

- **WCAG 2.2 AA (`HQG-07`):** Verified `0` `@axe` violations in `ar` and `en` across `375px` and `1440px`; `>= 44×44 px` controls; `0ms` delay on password/OTP inputs, validation, and confirmation modals; complete `prefers-reduced-motion: reduce` parity.
- **Privacy & Security (`ADR 003`):** Local offline SVG QR generation with `0` external network calls; sensitive password/OTP/secret inputs cleared on completion/destroy; full `mergePreferences` preservation of `muted` channels; `unsavedChangesGuard` modal preserved intact.
- **Performance & Architecture:** `0` new dependencies; lazy-loaded under `/app/settings/*`; all component `.scss` files well below `10 kB`; `1s` timepiece interval cleaned up via `DestroyRef`.

---

## 5. Approval Status & Verification Ledger

- **Current Status:** `Approved & Implemented`
- **Approval Source & Date:** Product Owner explicit approval on `2027-01-01` (`DD-014`).
- **Verification Summary:**
  - `format:check`, `lint --max-warnings 0`, `check:architecture`, `check:i18n`, `test:checks` (`14/14`), `contracts:check`, `test:unit` (`27/27` files, `145/145` tests), `build:prod` + `budget.mjs` (`720,214 B` raw / `134,784 B` gzip, `0` warnings), `test:production`, Playwright `phase01.spec.ts` (`9/9` including local QR zero-external-requests test, `@axe` AR & EN, and `OC-DESIGN-005` Celestial Timepiece + Vault Lock test), both production `npm audit` checks (`0` vulnerabilities), and real browser visual inspection across AR RTL & EN LTR (`0` runtime errors).
  - `check:toolchain` (`Not verified locally` due to local Node `22.24.0` vs CI pin `24.24.0`); live backend `test:live` (`Not verified`).
