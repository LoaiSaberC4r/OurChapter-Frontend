# Experience Design Specification — Onboarding & Partner Invitation (`OC-DESIGN-004`)

- **Document Status:** `Approved & Implemented`
- **Execution Mode:** `Mode A — Major Experience Design`
- **Authority Tier:** Tier 7 (Page / Journey Experience Specification under [00-DESIGN-INDEX.md](../00-DESIGN-INDEX.md))

---

## 1. Experience Name

- **Experience Name:** **Authoring & Binding Your First Living Book & The Partner's Sealed Key** (*تأليف وتجليد كتابكما الأول ومفتاح الدعوة المختومة*) — Couple Space Onboarding & Partner Invitation Experience
- **Screen Inventory IDs:** `S07` (`/onboarding`), `S08` (`/invite/:token`, `/invite`), shared layout `AuthLayout`, and post-creation `PartnerInvitationPanel` continuity
- **Surface Tier:** `Tier 1 — Signature` (the emotional birth of the couple's shared sanctuary and the invited partner's personal key threshold)
- **Task / Ticket ID:** `OC-DESIGN-004`
- **Author & Date:** Antigravity Design & Engineering Agent (co-designed with Product Owner), 2027-01-01

---

## 2. Scope

- **In Scope:**
  - `src/app/layouts/auth-shell/auth-shell.ts` — Upgrade `AuthLayout` (exclusively wraps `/onboarding` and `/invite` in `src/app/app.routes.ts`) into the luminous Midnight Indigo Dreamscape Desk stage while keeping legacy `AuthShell` export untouched for `src/dev/proof/`.
  - `src/app/features/onboarding/` — Transform `OnboardingPage` (`S07 /onboarding`) into a true **Interactive 2-Page Living Book** you author page-by-page using our shared pure Canvas 2D `PageCurlOverlay` (`src/app/shared/motion/page-curl.ts`), expressive Arabic-safe `OcLivingText` motion, live opposite-page authoring canvas, 3D Binding Close Ceremony, and slide-out Partner Invitation Envelope.
  - `src/app/features/invitations/invite-landing.page.ts` — Transform `InviteLandingPage` (`S08 /invite/:token`, `/invite`) into **The Closed Keepsake Book & Wax-Sealed Envelope** waiting for the partner's key, strictly enforcing `ADR 003` zero-disclosure before auth/acceptance.
  - `src/app/features/invitations/partner-invitation-panel.ts` — Refine styling & post-confirmation wax-stamp feedback with clean `[variant]="'atelier' | 'workspace'"` support so Workspace Home (`S09`) and Space Settings (`S29`) stay harmonious.
  - Bilingual i18n keys in `public/i18n/{ar,en}/{onboarding,auth,workspace}.json` with 100% key and parameter parity.
- **Explicitly Out of Scope:**
  - `/auth/*` (`OC-DESIGN-002`), `/` & `/unavailable` (`OC-DESIGN-003`), `/app/home` (`S09`), `/app/settings/*` (`S27`–`S29`), `/admin/*` (`S32`).
  - Backend changes, generated contracts (`src/app/generated/`), global `tokens.scss` migration, or any new npm packages (`0` new deps).

---

## 3. Business References

- **Screen & State Contracts:**
  - [docs/ui-ux/screen-inventory.md](../../ui-ux/screen-inventory.md) — `S07 /onboarding` (`FE-006`, `FE-007`), `S08 /invite/:token` (`FE-008`).
  - [docs/ui-ux/interaction-states.md](../../ui-ux/interaction-states.md) — Global `UX-T14` rules and `S07–09 · UX-T01`.
- **API & Transport Contracts:**
  - `GET /api/v1/catalog`, `POST/GET/PUT/DELETE /api/v1/media/uploads`, `POST /api/v1/media/uploads/{id}/retry`, `POST /api/v1/space` (`version: 0`), `GET /api/v1/invitations`, `POST /api/v1/invitations`, `POST /api/v1/invitations/resend`, `DELETE /api/v1/invitations`, `POST /api/v1/invitations/accept`, `POST /api/v1/invitations/reject`.
- **Security & Architecture References:**
  - [docs/security/session-and-data-lifecycle.md](../../security/session-and-data-lifecycle.md) (`ADR 003`) & [docs/architecture.md](../../architecture.md).
- **Related Design Decisions:** `DD-001`–`DD-012`, `DD-R01`, `DD-R02` in [13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md).

---

## 4. Current-State Analysis

- **Current Implementation Files:**
  - [src/app/layouts/auth-shell/auth-shell.ts](../../../src/app/layouts/auth-shell/auth-shell.ts) — Legacy light-theme shell.
  - [src/app/features/onboarding/onboarding.page.ts](../../../src/app/features/onboarding/onboarding.page.ts) (794 lines) — 4-step wizard (`Identity`, `Photo`, `Dates & Style`, `Review`), `PhotoUploadController`, catalog loading/retry, creation submit, post-creation success & `<oc-partner-invitation-panel>`.
  - [src/app/features/invitations/invite-landing.page.ts](../../../src/app/features/invitations/invite-landing.page.ts) (322 lines) — Token scrubbing (`/invite/:token`, `/invite#token=...`), anonymous handoff, already-paired, accept/reject with `<oc-modal>`, rejected recovery.
  - [src/app/features/invitations/partner-invitation-panel.ts](../../../src/app/features/invitations/partner-invitation-panel.ts) (490 lines) — Pending invite read (`GET /api/v1/invitations`), send, resend modal, cancel danger modal.
  - Shared primitives already built & approved: `PageCurlOverlay` (`src/app/shared/motion/page-curl.ts`) and `OcLivingText` (`src/app/shared/typography/living-text.ts`).
- **Preserved Capabilities & E2E Anchors:**
  - All `data-testid`s (`onboarding-name`, `onboarding-story`, `onboarding-since`, `onboarding-engagement`, `onboarding-wedding`, `onboarding-special`, `onboarding-theme`, `onboarding-color`, `onboarding-back`, `onboarding-next`, `onboarding-create`, `onboarding-success`, `onboarding-enter-workspace`, `invite-go-login`, `invite-go-register`, `invite-accept`, `invite-reject`, `invite-form`, `invite-email`, `invite-send`, `invite-resend`, `invite-cancel`), all 11 upload states, Pause/Resume/Cancel/Retry/Check controls, header Profile/Security/Sign-out actions, and `@axe` WCAG 2.2 AA zero-overflow compliance (`320px`–`1440px`, `ar` & `en`).
- **Experience Gaps Identified With PO:**
  1. Legacy flat white Phase-01 form card creates emotional whiplash right after `/auth/*`.
  2. Placing a form next to a detached preview box still feels like a conventional wizard; making **`/onboarding` itself a Living 2-Page Book you author page-by-page** with real `PageCurl`, photo developing, pen-drawn timeline, living text motion, and a 3D Binding Ceremony creates genuine emotional attachment while remaining distinctly innovative from `/auth/login`.
  3. Empty color picker swatch still falls back to legacy brown `#725448` (`DD-R01`).
- **Technical Constraints:**
  - Zero pre-auth couple disclosure on `/invite` (`ADR 003`).
  - Initial bundle raw size `717,299 B` (`750 kB` warn budget) → 100% of `OC-DESIGN-004` stays lazy-loaded (`0 B` added to initial main bundle), and every component stylesheet stays `< 10 kB`.

---

## 5. Emotional Objective

- **Intended User Feeling:** Deep **emotional ownership, warmth, anticipation, and personal attachment (*التعلّق العاطفي*)** — turning the 2 minutes of creating a couple space into a cherished ritual of authoring and binding your first shared keepsake book, and turning `/invite` into the personal honor of receiving the second key to your partner's book.
- **Why It Serves the Functional Goal:** Emotional co-authorship across the two facing book pages sustains delight through the required staged photo upload + ClamAV/FFmpeg scan and motivates finishing optional milestones and sending the partner invite immediately.
- **Emotional Boundaries:** Validation/errors appear instantaneously (`0ms`) with calm clarity; invalid/expired/already-paired states drop celebratory warmth into dignified stillness; zero premature celebration before server confirmation (`AP-13`).

---

## 6. Creative Concept

- **Central Unifying Idea:** **Authoring & Binding Your First Living Book (`S07`) & The Partner's Sealed Key (`S08`)** (*تأليف وتجليد كتابكما الأول ومفتاح الدعوة المختومة*).
  - **Distinct Innovation vs. `/auth/*` (*The Opening Chapter*):**
    - In `/auth/*`, you *open* an existing book (static welcome spread + sign-in spread).
    - In **`S07 /onboarding`**, **the entire experience IS a real open 2-page Living Book on the Midnight Indigo desk that you actively author page-by-page**:
      - **The Authoring Page (Form Page):** Crisp warm Pure Paper page with generous Arabic typography, breathing ink chapter heading, and effortless semantic controls.
      - **The Living Mirror Page (Facing Page inside the SAME open book):** Dynamically transforms for each chapter so both pages converse across the center crease (where a real user-tinted **Silk Bookmark Ribbon** drapes smoothly):
        - **Chapter 1 (*صفحة الإهداء* — Identity & Story):** Live embossed `El Messiri` space name with expanding silver filigree rule, luminous ink-glow on typing, poetic dedication excerpt, and real today's Gregorian dedication signature (`i18n.civil()`).
        - **Chapter 2 (*صفحة الصورة الأولى* — Couple Photo):** Archival album page bearing **4 classic Photo Corners** with the couple's Chapter-1 space name already inscribed beneath! During real `staged` upload & ClamAV/FFmpeg processing, the photo undergoes a calm **Dawn Photo-Developing Awakening** inside a luminous silver verification ring; upon `ready`, the 4 corners settle warmly around the full-color un-filtered portrait and the poetic caption sweeps in ink below it!
        - **Chapter 3 (*خيط الزمن والطابع* — Milestones & Style):** A hand-drawn vertical **Living Paper Timeline** echoing the Landing Page's timeline language — each entered Gregorian date lights up a node along the thread; if `Together since` is entered (and in the past), an honest felt-time poetic reflection counts up smoothly (never fabricated when blank!). Changing Theme or Accent immediately drapes & sways the real **Center Silk Bookmark Ribbon** and subtly shifts page rim warmth.
        - **Chapter 4 (*ميثاق الكتاب* — Review & Binding Ceremony):** Facing page unites the framed portrait, embossed name, dedication, timeline nodes, and silk ribbon in one reverent opening-chapter keepsake spread beside the `<dl>` review list. Upon confirmed `POST /api/v1/space` success:
          1. The open book performs a graceful **3D Binding Close** into your finished **Velvet-Bound Keepsake Cover** (with warm golden-lavender awakening halo).
          2. From the book's inner pocket, the **Wax-Sealed Partner Invitation Envelope** slides out cleanly (`PartnerInvitationPanel` Atelier variant) — entering your partner's email and receiving server confirmation stamps the embossed wax seal down onto the envelope!
      - **Physical Book Navigation:** Moving between Chapters 1 ↔ 2 ↔ 3 ↔ 4 triggers our shared **Canvas 2D Cylindrical `PageCurlOverlay`** (via Back/Next buttons, protruding outer **Book Edge Tabs**, or the breathing folded page corner!).
  - **Partner's Side (`S08 /invite/:token` & `/invite`) — *The Partner's Sealed Key*:**
    - Presents a **Closed Midnight Indigo Keepsake Book tied with a silk ribbon, crowned by a gently breathing Wax-Sealed Envelope** (*«شريكك بدأ الحكاية… وترك لك مفتاح الصفحة الأولى»*) — turning `ADR 003` zero-disclosure privacy into a magnetic emotional threshold.
    - When authenticated as an eligible unpaired recipient, the **ribbon unties & the envelope opens smoothly** to present the crisp Pure Paper letter with recipient email badge (`<bdi>`) and equal-partner terms.
    - Upon confirmed `POST /api/v1/invitations/accept`, the **wax seal dissolves in warm golden-lavender light and the book opens** into `/app/home`!

---

## 7. Alternative Concepts

| Concept | Core Idea | Emotional Fit | Originality | Usability & Repeat Use | Feasibility & A11y | Why Selected / Rejected |
| --- | --- | --- | --- | --- | --- | --- |
| **Concept A v2 (Recommended): Authoring & Binding Your First Living Book + Partner's Sealed Key** | Full 2-page interactive Open Book authored chapter-by-chapter with real Canvas `PageCurl`, living text ink motion, photo developing ritual, pen-drawn timeline, 3D Binding Close + slide-out invite envelope; closed ribboned book + wax envelope on `/invite`. | Extraordinary emotional ownership & continuity across Landing → Auth → Onboarding → Invite. | High — uniquely transforms the book metaphor from *opening* (`/auth`) to *co-authoring & binding* (`/onboarding`) and *unsealing your key* (`/invite`). | High — clean Pure Paper form page, tactile book tabs, Mobile Living Pocket Book with 1-tap page-flip preview. | Reuses proven `PageCurlOverlay` + `OcLivingText`; `0` new deps; `< 10 kB` lazy SCSS; full WCAG 2.2 AA & reduced motion. | **Selected (PO-aligned direction)** — maximizes subconscious emotional attachment without sacrificing clarity or budgets. |
| **Concept A v1 (Earlier Draft): Detached Form Card + Side Cover Box** | Standard white form box beside a separate floating 3D cover card. | Warm, but still felt too close to a conventional wizard with a preview widget; lacked real page turns & deep living text choreography. | Medium. | High, but emotionally thinner. | Easy. | **Superseded** after PO discussion requested deeper Living Book innovation and stronger emotional attachment. |
| **Concept B: Single-Column Illuminated Card** | Narrow centered white stepper card over Midnight Indigo background. | Low — passive form filling (`AP-01`, `AP-03`). | Low. | High for speed, poor emotional memory. | Trivial. | **Rejected** — fails OurChapter Living Memories manifesto. |
| **Concept C: 4 Full-Viewport Theatrical Rooms (`100svh`)** | Four disconnected full-screen camera scenes. | Initially dramatic, quickly fatiguing. | High spectacle. | Poor on mobile keyboards, back/edit flows, and `200%` zoom (`AP-09`, `AP-11`). | High CSS/focus complexity. | **Rejected**. |

---

## 8. Page Personality

- **Tactile Authorship & Living Warmth:** Feels like sitting together at dusk over heavy cream-white archival pages and midnight-indigo velvet binding cloth — every keystroke, photograph, date, and ribbon choice visibly transforms the book in your hands.

---

## 9. Signature Experience

- **Onboarding (`S07`):** Open Book entry → 4 living spreads connected by real cylindrical `PageCurl` transitions + directional Arabic ink text sweeps → Photo-Developing Ritual inside 4 corners → Pen-drawn Timeline & Felt-Time count-up → 3D Book Binding Close + Slide-Out Wax-Sealed Invitation Envelope.
- **Invitation Landing (`S08`):** Closed Ribboned Book & breathing Wax-Sealed Envelope → Respectful privacy seal while anonymous → Ribbon unties & letter opens upon verified sign-in → Golden-lavender Wax Unseal & Book Opening into `/app/home`.

---

## 10. Signature Interaction

- **1. Co-Authoring Across Facing Pages (`S07`):** Typing, uploading, picking dates, or changing theme/accent immediately brings the facing page & center silk ribbon alive via Angular Signals (`computed()`).
- **2. Tactile Book Turning (`PageCurl` + Edge Tabs + Breathing Corner):** Users navigate chapters via semantic `Back`/`Next` buttons, protruding outer chapter tabs (for completed/current steps), or the breathing page corner — all sharing identical keyboard/pointer/touch outcomes (`AP-22`).
- **3. Mobile Living Pocket Book Flip (`< 1024px`):** Single comfortable authoring page with a top **"Peek Facing Page / عد للتأليف"** bar that flips smoothly via `PageCurl` to inspect your live authored spread anytime without cramping the virtual keyboard.

---

## 11. Signature Motion & Living Text Choreography

- **Motion Categories ([05-MOTION-DESIGN-SYSTEM.md](../05-MOTION-DESIGN-SYSTEM.md)):**
  - *Cylindrical Page Curl:* Reuses pure Canvas 2D `PageCurlOverlay` (`~460ms` silky curl) between Chapters 1–4 and on mobile spread peek.
  - *Living Text Motion (Arabic-Safe, Whole-Element Ink Choreography — Zero Per-Character Splitting!):*
    1. **Ink-Nib Directional Sweep (`OcLivingText`):** Chapter headings (`El Messiri`), poetic whispers (`Aref Ruqaa`), and dedication signatures sweep cleanly across the reading axis (`clip-path: inset(0 0 0 100%) → inset(0)` in RTL, mirrored in LTR) accompanied by a subtle moving ink-light sheen along the sweep edge!
    2. **Staggered Poetic Line Cascade:** Upon each page turn, binding ceremony, or wax unseal, headline → whisper → reflection settle in a disciplined `0ms / 110ms / 220ms` rhythm (`translate3d(0, 12px, 0)` + gentle `opacity` — always ending at `opacity: 1`).
    3. **Live Authorship Ink Pulse:** Typing the couple's name softly pulses ink luminescence on the facing Dedication Page and fluidly expands the ornamental silver divider beneath the title; photo verification completion sweeps the space name beneath the 4 corners; adding `Together since` gently counts up the felt-time days (`0 → N`, `520ms` ease-out).
    4. **Instant Utility & Error Zero-Delay (`AP-11`):** Form labels, inputs, buttons, and validation/server alerts render at `0ms` with zero animation delay.
  - *Photo Developing Awakening:* Smooth grayscale/luminance veil lifting (`opacity` overlay, never destructive CSS filter on final photo) paired with circular SVG progress ring and soft 4-corner settle (`320ms`).
  - *3D Binding Close & Slide-Out Envelope:* Post-confirmation `680ms` graceful close into the bound cover + `460ms` smooth slide-out of the invitation envelope; stamping the wax seal upon confirmed invite send (`420ms` spring settle).
  - *Ambient Desk Atmosphere:* 12–16 subtle slow-drifting silver & warm-gold motes + gentle `<= ±1.8deg` desktop pointer specular light (paused while typing!).
- **Direction-Aware (RTL/LTR):** Book spine (`inset-inline-start`), outer edge tabs (`inset-inline-end`), `PageCurl` direction, ink-sweep axis, and ribbon sway all mirror authentically between Arabic RTL and English LTR.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Skips Canvas `PageCurl`, ambient motes, 3D cover close, day count-up animation, and ink sweeps — replacing them with crisp instant/sub-100ms transitions while preserving every piece of live content.

---

## 12. Living Elements

- **Words / Typography:** Living Arabic ink sweeps (`El Messiri` + `Aref Ruqaa`), luminous keystroke dedication resonance, felt-time poetic reflection, and crisp `Tajawal` functional clarity.
- **Photography:** Archival 4-corner photo mounting, dawn developing progress, un-filtered full-color presentation upon `ready`, subtle breathing glow.
- **Lighting & Atmosphere:** Twilight Midnight Indigo desk sky warming subtly with golden moonlight upon space creation (`S07`) or invitation acceptance (`S08`).
- **Materials, Shadows & Depth:** Heavy warm archival book pages (`#FFFFFF` / `#FAF8FF`) with soft center gutter crease shadow, deep midnight velvet book cover (`#1B163A` → `#292449`), hanging silk bookmark ribbon tinted by user accent, and embossed metallic-violet wax seal.
- **Motion & Tactile Response:** Coordinated sequential rhythm (curl → ink sweep → subtle settle) — never competing noise (`AP-09`).

---

## 13. Visual Storytelling

- **S07 Narrative Arc:** Desk Orientation → Open Book Chapter 1 (Dedication) → *PageCurl* → Chapter 2 (First Photo Awakening) → *PageCurl* → Chapter 3 (Pen-Drawn Timeline & Silk Ribbon) → *PageCurl* → Chapter 4 (Opening Chapter Charter) → *Confirmed Creation* → **3D Binding Close into Your Velvet Cover** → **Slide-Out Wax-Sealed Invitation Envelope** → Enter `/app/home`.
- **S08 Narrative Arc:** Twilight Desk → Closed Ribboned Keepsake Book + Breathing Wax-Sealed Envelope → Authenticated Sign-In → Ribbon Unties & Letter Rises → Equal-Partner Pledge → *Confirmed Accept* → **Wax Unseals in Warm Light & Book Opens** into `/app/home`.

---

## 14. Typography

- **Approved `DD-011` Self-Hosted Stack:** `El Messiri Variable` / `Lora Variable` (`--display`), `Tajawal` / `Inter Variable` (`--body`), `Aref Ruqaa` / `Caveat` (`--handwritten` strictly for decorative bookplate whispers & seal captions, never labels/errors/emails).
- **Arabic Shaping Protection (`HQG-07`, `HQG-11`):** Zero per-character DOM spans, `letter-spacing: 0` on Arabic, generous `1.65–1.8` line-height, `<bdi>` / `dir="auto"` around user space name, story, and emails.

---

## 15. Color Direction

- **Approved `DD-009` Nostalgic Dreamscape:** Midnight Indigo (`#0C0A1B` / `#141129` / `#292449`), Pure Archival Paper (`#FFFFFF` / `#FAF9FF`), Deep Indigo (`#4338CA` primary, `8.04:1`), Royal Violet (`#7C3AED`), Dream Lavender (`#A5B4FC`), Silver Mist (`#E0E7FF` on dark header `--primary: #E0E7FF`), Primary Ink (`#111827`), Muted Ink (`#52525B`), WCAG AA semantic tones (`#19704B`, `#B42318`, `#925B08`).
- **User Accent Contrast Protection:** Custom user hex color (`#RRGGBB`, default preview `#4338CA` replacing legacy `#725448`) tints ONLY the silk bookmark ribbon, subtle timeline glow, and cover rim aura — text always sits on Pure Paper (`>= 7.3:1`) or dark indigo scrim (`>= 10:1`).

---

## 16. Photography

- **Framing & Protection:** `aspect-ratio: 4/3`, `object-fit: cover`, 4 archival decorative corner brackets positioned outside photo center, zero permanent filters on `ready` photos, `blob:` preview managed and revoked by `PhotoUploadController` + `Lifecycle`.
- **Synthetic Demo Media:** Uses exclusively verified synthetic assets (`public/assets/auth/memory-*.webp`) in prototypes and browser tests; zero real user media.

---

## 17. Lighting

- Directional twilight moonbeam from top inline-start (`radial-gradient`), warm candle-gold awakening wash strictly post-confirmation, crisp input focus halos, zero continuous full-screen `blur()` GPU drain, clean fallbacks for `prefers-reduced-transparency` and `forced-colors`.

---

## 18. Materials

- Velvet-cloth Midnight Indigo cover, warm archival cotton paper with realistic center gutter shadow, braided silk bookmark ribbon with notched tail, and concentric embossed wax crest SVG.

---

## 19. Interaction States

| State | Visual & Emotional Treatment | Copy / Feedback Mechanism | Accessibility & Safety Rule |
| --- | --- | --- | --- |
| **Default** | Open 2-Page Living Book (`S07`) or Closed Ribboned Book + Wax Envelope (`S08`) on Midnight Indigo desk. | Bilingual `| t` headings, poetic ink whispers, clear labels. | Semantic landmarks, single `<h1>`, skip link. |
| **Hover / Focus / Active** | Tactile button sheen, breathing page corner lift, crisp `2px` high-contrast `:focus-visible`. | Visible focus ring & press state. | `>= 44×44 px` targets everywhere. |
| **Disabled** | Softened opacity, flat shadow (e.g., Next before photo `ready`, Submit while busy). | Inline helper copy explaining requirement. | Native `[disabled]`; zero focus traps. |
| **Loading / Busy** | Serene paper shimmer (`catalogLoading`, `revalidating`); live photo-developing ring (`uploading`/`processing`); disabled button status during mutations. | Determinate `%` + polite `role="status"` updates. | Blocks duplicate submission; zero existence leaks. |
| **Empty** | Poetic unfilled dedication lines; 4 empty Photo Corners; honest empty timeline message (*zero fabricated days!*); ready-to-invite envelope form. | `onboarding.photoEmpty`, `onboarding.reviewNoDates`, `workspace.invitePendingLead`. | Never fabricates unentered dates or unconfirmed states. |
| **Success** | Strictly post-server-confirmation: 3D Binding Close + golden awakening (`S07`); wax-stamp seal (`POST invitations`); wax unseal & book open (`S08` → `/app/home`). | `onboarding.createdTitle`, `workspace.inviteSentBanner`, `auth.bannerInvitationAccepted`. | Never optimistic before server `200`. |
| **Error / Partial Failure / Retry** | Warm aura dims immediately; crisp danger banner inside book page with Retry (`catalogLoadError`, upload retry, invite errors). | Mapped localized `errors.format(err)` / `auth.invite*` copy. | Preserves valid form inputs; zero raw technical errors (`AP-15`). |
| **Warning / Conflict (`409` / `space.exists`)** | Calm amber-indigo notice (`!hasDefaultCategories()`, `alreadyPaired()`, `space.exists`). | Clear next-step buttons (`/app/home` or Switch Account). | No silent overwrite. |
| **Validation** | Instant `0ms` crimson border & inline `<small role="alert">` + focus first invalid control. | `onboarding.validation*`, `workspace.inviteSameEmail`. | `0ms` zero-delay display, `aria-invalid`, `aria-describedby`. |
| **Offline / Network** | Recoverable inline alert + Pause/Resume/Retry for chunked upload; manual retry for reads. | Curated bilingual offline guidance. | Never queues private mutations in browser storage. |
| **Restricted / Invalid Token** | Dignified neutral closed-book twilight notice (`!tokenValid()`, denied upload). | `auth.inviteTokenInvalid`, `auth.inviteInvalid`. | Zero existence cues, zero echoed token. |

---

## 20. User Journeys

- **Founder (`S07`):** Enter `/onboarding` → Author Chapter 1 (Dedication) → *PageCurl* → Chapter 2 (Photo Developing & 4-Corner Mounting) → *PageCurl* → Chapter 3 (Pen-Drawn Timeline, Felt Time & Silk Ribbon) → *PageCurl* → Chapter 4 (Charter Review) → `Create couple space` → *3D Binding Close* → Slide-Out Wax-Sealed Invitation Envelope (Send/Resend/Cancel) OR Enter `/app/home`.
- **Invited Partner (`S08`):** Open `/invite/:token` or `/invite#token=...` (URL immediately scrubbed to `/invite`) → Closed Ribboned Book + Wax Envelope → Sign in / Register carrying memory-only token → Return to `/invite` → Ribbon unties & letter opens → Accept (Wax Unseal → `/app/home`) OR Decline (Modal → Peaceful closed book + Create Own Space) OR Switch Account.

---

## 21. Responsive Behavior

- **Desktop (`>= 1024px`):** Full Open 2-Page Living Book (`max-inline-size: 70rem`) with authentic reading-edge spine, center gutter crease, hanging silk ribbon, and outer edge chapter tabs (`S07`); sculptural Closed Book + Wax Envelope (`max-inline-size: 38rem`) on `S08`.
- **Tablet (`640–1023px`):** Compact Open Book spread or Pocket Book with clean 1-tap facing-page flip depending on available width (`>= 900px` 2-page, `< 900px` Living Pocket Book).
- **Phone (`< 640px`, down to `320px`):** **Living Pocket Book** — full comfortable authoring page above virtual keyboard + sleek top **«شاهد الصفحة المقابلة»** flip bar triggering real `PageCurl` to admire your authored dedication/photo/timeline page and flip right back, with `0px` horizontal overflow.

---

## 22. Arabic and English

- Arabic First (`dir="rtl"`, book spine on right, right-to-left ink sweeps, Arabic `PageCurl`), complete English LTR parity (`dir="ltr"`, spine on left, mirrored sweeps & curl), live mid-step language toggle preserving every signal/upload/token, `<bdi>` around user text, Gregorian civil dates via `i18n.civil()`.

---

## 23. Accessibility

- Full WCAG 2.2 AA (`HQG-07`), `>= 4.5:1` contrast, logical tab order (facing decorative book page marked `aria-hidden="true"` on desktop so screen readers aren't read duplicate draft text while keeping mobile flip button cleanly accessible), focus management on step transitions & validation, `<oc-modal>` focus trap & Escape return, `200%` zoom reflow, `forced-colors: active`, and complete `prefers-reduced-motion: reduce` parity.

---

## 24. Privacy and Security

- Strict `ADR 003` compliance: immediate `location.replaceState('/invite')` scrubbing, memory-only invite token, zero pre-auth couple disclosure, `staged` ClamAV+FFmpeg photo verification, automatic `blob:` revocation via `Lifecycle`, zero `[innerHTML]`, CSP-safe self-hosted fonts & inline SVG.

---

## 25. Performance

- `0 B` added to initial main bundle (lazy routes); Canvas 2D `PageCurlOverlay` runs strictly during the `~460ms` page turn and stops idle (`0` continuous RAF when still); component stylesheets kept `< 10 kB` each by splitting `auth-shell`, `onboarding.page`, `onboarding-mirror-page`, `onboarding-bound-cover`, `invite-landing.page`, and `partner-invitation-panel`.

---

## 26. Technical Feasibility

- 100% standalone `OnPush` Angular components + Signals + RxJS + existing shared `PageCurlOverlay` (`src/app/shared/motion/page-curl.ts`) and `OcLivingText` (`src/app/shared/typography/living-text.ts`); **0 new npm dependencies**; compliant with `docs/architecture.md` import boundaries (`npm run check:architecture`).

---

## 27. Required POCs

- **Updated Live Interactive UX Prototype (Ready for Step 11 Sign-Off):** [ourchapter-onboarding-invite-ux-prototype.html](file:///C:/Users/louay/.gemini/antigravity/brain/b02af84e-934b-408a-8d38-8cb60d9f89c6/ourchapter-onboarding-invite-ux-prototype.html) — validates real Canvas 2D `PageCurl`, Living Text ink-sweep choreography, Photo-Developing 4-corner ritual, Pen-Drawn Timeline & Felt-Time counter, 3D Binding Close + Slide-Out Wax-Sealed Envelope, and all 5 `/invite` states in AR RTL & EN LTR.

---

## 28. Self-Critique & Anti-Patterns Check (Steps 09–10)

- **Bounded Refinement Applied (v1 → v2):** Replaced detached form+preview layout with a unified Open 2-Page Living Book with real `PageCurl` transitions, deeper Arabic-safe Living Text motion, photo-developing ritual, felt-time reflection, 3D binding ceremony + slide-out envelope, and closed-book ribboned invite metaphor — directly fulfilling PO emotional attachment objectives while passing all 30 anti-patterns (`AP-01`–`AP-30`) in design review.

---

## 29. Acceptance Criteria (4-Dimension Definition of Done)

- **Creative Done:** Unmistakably realizes *Authoring & Binding Your First Living Book* (`S07`) and *The Partner's Sealed Key* (`S08`) with rich Arabic-safe Living Text motion and genuine emotional continuity.
- **Visual Done:** Real browser inspection across Desktop (`1440×900`), Tablet (`768×1024`), Phone (`390×844`, `320px`), `200%` zoom, AR RTL + EN LTR, `prefers-reduced-motion: reduce`, and all major states using synthetic data only.
- **Functional Done:** `npm run verify` green, Playwright `phase01.spec.ts` (`@axe` AR & EN, fragment scrubbing, zero overflow) + targeted onboarding/invite E2E tests passing, `0` prod vulnerabilities.
- **Documentation Done:** `DD-013` recorded in [13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md), verification ledger populated honestly (`Implemented / Verified / Not verified / Pending / Blocked / Proposed`).

---

## 30. Approval Status & Verification Ledger

- **Current Status:** `Approved & Implemented`
- **Approval Source & Date:** Product Owner explicit approval on `2027-01-01` after iterative v2 Living Book & Motion design review (`DD-013`).
- **Verification Summary:**
  - `format:check`, `lint --max-warnings 0`, `check:architecture`, `check:i18n`, `test:checks` (`14/14`), `contracts:check` (`224` REST ops, `143` schemas), `test:unit` (`27/27` files, `145/145` tests), `build:prod` + `budget.mjs` (`720,214 B` raw / `134,784 B` gzip, `0` warnings), `test:production` (`passed`), Playwright `tests/e2e/phase01.spec.ts` (`9/9` including `@axe` WCAG 2.2 AA in `ar` and `en`, zero overflow at `320px`–`1440px`), `npm audit --omit=dev` (`0` vulnerabilities) & generator audit (`0` vulnerabilities), plus 14-frame real browser visual validation (`0` runtime/console errors) with visual inspection of Onboarding Steps 0–3, 3D Bound Cover + Slide-Out Envelope, Invite Anonymous & Ready, Phone Pocket Book flip, and English LTR parity.
  - `check:toolchain` (`Not verified locally`: host runs Node `v22.24.0` / npm `11.10.1` vs CI pin `24.24.0` / `11.21.3`; `package.json` pins preserved unchanged).
  - Live backend E2E (`test:live`): `Not verified` (requires live authorized backend environment).
