# Public Landing & Sanctuary Experience Specification — The Living Sanctuary Prologue

- **Experience Name:** **The Living Sanctuary Prologue** (*غرفة الذكريات المضيئة — العتبة الحية لـ OurChapter*)
- **Central Concept (Recommended):** **Concept A — The Living Keepsake Gallery & Story Walk** (*رحلة حسّية حيّة قبل فتح الكتاب*)
- **Screen Inventory IDs:** `S01` (`/` — Landing Page), `S02` (`/unavailable` and `**` — Neutral Recovery), and `PublicShell` header/navigation chrome
- **Surface Tier:** `Tier 1 — Signature Emotional Surface` (`S01 /`) · `Tier 3 — Utility / Neutral Recovery` (`S02 /unavailable`)
- **Task / Ticket ID:** `OC-DESIGN-003`
- **Execution Mode:** `Mode A — Major Experience Design`
- **Author & Date:** `Antigravity, 2026-12-31`
- **Status:** `Implemented — Ready for Product Owner Live Review` *(Implemented on `2027-01-01`; `DD-011`, `DD-012`)*

---

## 1. Experience Name

- **Experience Name:** *The Living Sanctuary Prologue* (*غرفة الذكريات المضيئة*)
- **Screen Inventory IDs:** `S01` (`/`), `S02` (`/unavailable`, `**`) from [docs/ui-ux/screen-inventory.md](../../ui-ux/screen-inventory.md)
- **Surface Tier:** Tier 1 — Signature Emotional Surface (`S01 /`); Tier 3 — Dignified Neutral Utility (`S02 /unavailable`)
- **Task / Ticket ID:** `OC-DESIGN-003`
- **Author & Date:** Antigravity, `2026-12-31`

## 2. Scope

- **In Scope:**
  - Full Mode A experience redesign of `S01 /` (`LandingPage` / `oc-landing`) as a living, subconsciously resonant sensory prologue to OurChapter's real couple experiences (`S07`–`S31`).
  - Visual & atmospheric alignment of `PublicShell` (`oc-public-shell`, header wordmark `oc-identity` inside public shell, language switcher, and auth/continue actions) with approved **Nostalgic Dreamscape** tokens (`DD-009`) and self-hosted typography (`DD-010`).
  - Cohesive, dignified neutral restyling of `S02 /unavailable` (`UnavailablePage` / `oc-unavailable`) inside the updated `PublicShell` without romantic theatrics or path disclosure.
  - Extracting the pure Canvas 2D cylindrical page-curl renderer from `src/app/features/auth/page-curl.ts` into a zero-auth shared visual primitive (`src/app/shared/motion/`) so both Authentication (`OC-DESIGN-002`) and Landing (`OC-DESIGN-003`) share one tested curved page-turn engine with zero duplicated code or layering violations.
  - Simultaneous Arabic (`public/i18n/ar/common.json`) and English (`public/i18n/en/common.json`) storytelling copy with matching keys and parameters.
- **Explicitly Out of Scope:**
  - Any backend changes, OpenAPI contract modifications, or anonymous API requests on `/`.
  - Modifying `/auth/*` behavior beyond optionally delegating its pure Canvas curl helper to `src/app/shared/motion/` with zero visual or behavioral regression.
  - Redesigning `/onboarding`, `/invite/:token`, `/qr/:id`, `/app/*`, or `/admin/*`, or globally mutating legacy `src/styles/tokens.scss` used by untouched workspace/admin pages.
  - Inventing unapproved product sections (pricing tiers, public feeds, social testimonials, guest links, marketing newsletters, or fake analytics counters).

## 3. Business References

- **Screen & State Contracts:** [docs/ui-ux/screen-inventory.md](../../ui-ux/screen-inventory.md) (`S01`, `S02`, and real represented journeys `S07`–`S31`), [docs/ui-ux/interaction-states.md](../../ui-ux/interaction-states.md) (`UX-T14`, `S01–02`).
- **API & Transport Contracts:** Strictly zero anonymous API fetches on `S01` / `S02` ([docs/api/transport.md](../../api/transport.md), enforced by [scripts/production-smoke.mjs](../../../scripts/production-smoke.mjs)).
- **Security & Architecture References:** [docs/security/session-and-data-lifecycle.md](../../security/session-and-data-lifecycle.md) (`ADR 003`), [docs/architecture.md](../../architecture.md), [docs/adr/001-stack-and-boundaries.md](../../adr/001-stack-and-boundaries.md), [docs/adr/004-localization.md](../../adr/004-localization.md).
- **Related Design Decisions:** `DD-001`–`DD-011`, `DD-R01`, `DD-R02`, `DD-P03` in [docs/design/13-DESIGN-DECISION-LOG.md](../13-DESIGN-DECISION-LOG.md); [01-AUTHENTICATION-EXPERIENCE.md](./01-AUTHENTICATION-EXPERIENCE.md).

## 4. Current-State Analysis

- **Current Implementation Files:**
  - [src/app/layouts/public-shell/public-shell.ts](../../../src/app/layouts/public-shell/public-shell.ts) (`PublicShell`, `LandingPage`, `UnavailablePage`)
  - [src/app/layouts/public-shell/landing.scss](../../../src/app/layouts/public-shell/landing.scss)
  - [src/app/layouts/identity.ts](../../../src/app/layouts/identity.ts) (`Identity`, `Language`)
  - [public/i18n/ar/common.json](../../../public/i18n/ar/common.json) & [public/i18n/en/common.json](../../../public/i18n/en/common.json)
  - [public/assets/book.svg](../../../public/assets/book.svg)
  - [tests/e2e/public.spec.ts](../../../tests/e2e/public.spec.ts) & [scripts/production-smoke.mjs](../../../scripts/production-smoke.mjs)
- **Existing User Journeys & Preserved Capabilities:**
  - Anonymous visitors arrive at `/` in Arabic RTL (`DD-008`), switch language in place via `[data-testid="language"]`, expand the native privacy explanation (`<details>`/`<summary>`), and navigate to `/auth/register` or `/auth/login`.
  - Already-authenticated users (`SessionCoordinator.membership()` with `'user' in member`) automatically see a direct destination CTA via `NavigationResolver.syncLandingRoute()` (`auth.continueToSpace` or `auth.continueToAdmin` when admin-only unpaired).
  - Unknown or private deep links (`**`, `/unavailable`) render `oc-unavailable` neutrally without echoing the attempted path and offer a clear link back to `/`.
  - Pre-bootstrap invalid configuration and missing locale error recovery remain completely untouched (`public.spec.ts`).
- **Identified Experience Gaps & Weaknesses:**
  - **Abrupt Visual Discontinuity:** `/` still renders in the deprecated Phase 0–05 brown/beige editorial theme (`#FAF7F2` / `#5d5149` / static `assets/book.svg`), jarring the user when they click Login and suddenly enter the Midnight Indigo Living Book (`OC-DESIGN-002`).
  - **Static & Flat Storytelling:** A single static headline + static SVG does not let the visitor *feel* what makes OurChapter emotionally distinct from cloud photo storage — failing `Principle 1`, `Principle 2`, `Principle 3`, and `Principle 6`.
  - **Missing Subconscious Connection to Core Services:** Visitors cannot sense or experience living photo memories (`S10–S12`), *On This Day* rediscovery (`S23`), interactive & printable Memory Books with private QR codes (`S15–S21`), or sealed Time Capsules (`S22`) before signing up.
- **Known Technical or Backend Limitations:**
  - Initial bundle raw size is currently `713.89 kB` against `angular.json`'s `750 kB` warning limit (`36 kB` headroom); therefore `OC-DESIGN-003` styles MUST stay strictly inside lazy-loaded route components (each `< 9 kB`, below `10 kB` component style warning) rather than bloating global `src/styles.scss`.
  - Zero anonymous backend calls and zero external assets/CDNs are permitted (`production-smoke.mjs` asserts `denied === 0`, `sessionStorage.length === 0`, and `Object.keys(localStorage) === ['oc.locale']`).

## 5. Emotional Objective

- **Intended User Feeling:** Quiet **warmth, nostalgic recognition, tactile intimacy, and unmistakable safety** — the subconscious feeling of stepping into a private moonlit room where two people's shared life is treated like a treasured heirloom rather than cloud files.
- **Why It Serves the Functional Goal:** A couple entrusts OurChapter with their most intimate photos, dates, letters, and milestones. Letting them *experience* miniature living moments — focusing a photograph, turning an actual curved book page, sensing the stillness of a wax-sealed time capsule, and reading the unambiguous privacy guarantee — builds organic emotional trust before they ever click *ابدأ حكايتكما* (`/auth/register`) or *تسجيل الدخول* (`/auth/login`).
- **Emotional Boundaries:** Returning users must reach Login/Register immediately above the fold without theatrical delays. `S02 /unavailable` stays calm, restrained, and strictly neutral — never playful, dramatic, or path-disclosing.

## 6. Creative Concept

- **Central Unifying Idea (Concept A — Enriched Interactive Edition):** **«غرفة الذكريات المضيئة» (*The Living Sanctuary Prologue*)** — a 5-section living, interactive sensory journey set in the exact twilight Midnight Indigo world that opens into *The Opening Chapter* (`/auth/*`). Every core thing a couple can **create and relive** inside OurChapter gets its **own dedicated, tactile, interactive living section** designed to spark a subconscious sense of warmth, intimacy, and modern nostalgia:
  1. **المشهد 1 — العتبة المضيئة (*The Luminous Threshold*):** Immediate full-sanctuary atmosphere, directional moonlight glow, living poetic headline (`OcLivingText`: *«حكايتكما، ترويانها معًا»* + handwritten whisper *«مش مجرد ذكريات محفوظة… دي ذكريات لسه عايشة»*), a layered hero keepsake spread (open luminous book + breathing fine-art synthetic photo prints), zero-delay primary CTAs (`ابدأ حكايتكما` / `تسجيل الدخول` or `المتابعة إلى مساحتكما`), and gentle in-page anchor links (`الخط الزمني · كتاب الذكريات · كبسولة الزمن · الخصوصية`) so visitors immediately see what they can experience.
  2. **المشهد 2 — الخط الزمني الحي (*Create & Relive Your Living Timeline* — represents `S10–S12`, `S23`):** A dedicated **Interactive Living Timeline Section** showing how couples build a chronological timeline of their life together. A luminous celestial silver-lavender timeline thread connects real-feeling synthetic milestones across years (`أكتوبر 2023` — *أول مساء عند البحر*، `مارس 2024` — *قهوة الصباح الهادئة*، `ديسمبر 2025` — *ليلة الفوانيس*), paired with place chips, category tags, and a gentle *"في مثل هذا اليوم"* (On This Day) rediscovery echo. Clicking, tapping, or arrow-stepping along the timeline glides the glowing timeline orb to that year, shifts warm directional focus lighting onto its matte archival photograph, lifts it with a soft cast shadow, and unveils its handwritten Arabic/English memory line via `OcLivingText` — making the visitor subconsciously imagine *building their own timeline together*.
  3. **المشهد 3 — إنشاء وتقليب كتاب الذكريات (*Create & Turn Your Living Memory Book* — represents `S15–S21`):** A dedicated **Interactive Memory Book Creation & Reading Section** where visitors experience **both crafting and reliving a memory book**:
     - **Tactile Book Creation Preview:** Visitors can switch live between **3 book atmospheres/editions** (*فصل الذكريات المصورة* — Midnight Indigo classic / *فصل الرحلة والأماكن* — Twilight Lavender spread / *نسخة الطباعة مع رمز QR خاص* — Print-ready archival layout with private QR keepsake emblem) and watch the miniature book's spine, paper mood, and chapter layout transform in real time.
     - **Real Curved Page Turning:** Visitors can physically **turn real curved pages** (shared Canvas 2D cylindrical `PageCurlOverlay` + explicit RTL/LTR Next/Prev buttons + keyboard support + lifted outer corner) across 3 spreads — creating direct subconscious familiarity when the exact same Living Book opens full-size upon clicking Login or Register!
  4. **المشهد 4 — ختم كبسولة الزمن (*Create & Seal a Time Capsule* — represents `S22`):** A dedicated **Interactive Sealed Time Capsule Section** where visitors feel the solemn anticipation of saving a message/memory for a future date. Visitors can pick a future milestone (*ذكرى زواجنا القادمة* / *بعد عام من اليوم* / *ليلة رأس السنة*) and press *"جرّب ختم الكبسولة"* (purely in-memory demonstration, zero storage/API calls) to watch the embossed Royal Violet wax seal gently press onto the archival envelope, emit a serene silver aura, and lock with quiet dignity (*«مختومة بأمان — لا تُفتح قبل موعدها»*), with an unobtrusive reset control (*«اختيار مناسبة أخرى»*). Sealed contents are never peeked at, honoring `S22`.
  5. **المشهد 5 — ملاذ مغلق لاثنين فقط + جسر الفصل الأول (*Private Sanctuary for Two & Bridge to The Opening Chapter* — represents `S01`, `S07`, `S28`, `S30`):**
     - **The Sanctuary Promise:** Embossed silver Guardian Crest + calm architectural honesty (مساحة مغلقة لاثنين فقط، بلا صفحات عامة، بلا متابعين، بلا روابط للضيوف، حماية ثنائية وملكية كاملة للاستعادة والتصدير) + the preserved semantic `<details>`/`<summary>` privacy disclosure (`من يمكنه رؤية ذكرياتنا؟`).
     - **Bridge to The Opening Chapter:** A poised resting Midnight Indigo hardcover book with a Royal Violet silk ribbon bookmark (*«الفصل الأول ينتظركما»*) inviting visitors straight into `/auth/register` or `/auth/login` (or their workspace/admin route if already authenticated).
- **Why This Concept Fits This Specific Experience:** It is the only public threshold of OurChapter. Rather than explaining the product in cold software bullets, it gives every major capability a couple can create (Timeline, Memory Book, Time Capsule, Private Sanctuary) its own living interactive scene — letting visitors *feel* warmth, affection, nostalgia, and safety before ever creating an account.

## 7. Alternative Concepts

| Concept | Core Idea | Emotional Fit | Originality | Usability & Repeat Use | Feasibility & A11y | Why Selected / Rejected |
| --- | --- | --- | --- | --- | --- | --- |
| **Concept A — The Living Sanctuary Prologue (Recommended)** | 5 dedicated living interactive sections: Luminous Threshold → Interactive Living Timeline (`2023–2025` + `On This Day`) → Interactive Memory Book Creator & Curved Page-Turn Reader (3 editions/spreads + Print/QR) → Interactive Wax-Seal Time Capsule → Private Sanctuary & Bridge to `/auth/*` | **Exceptional** — evokes warmth, affection, nostalgia, ownership, and direct visual continuity with `OC-DESIGN-002` | **High** — visitors actively experience creating & reliving each real OurChapter service instead of reading SaaS cards | **High** — returning users have zero-delay top-bar + above-the-fold Login/Register; first-time visitors get effortless guided scroll | **High** — 100% native CSS/SVG/Canvas, lazy-loaded (`~0 B` initial bundle growth), full keyboard/RTL/mobile adaptation | **Recommended for Step 11 Approval** |
| **Concept B — The Interactive Keepsake Desk** | Single full-viewport top-down dark indigo desk scattering a book, photo stack, wax envelope, calendar card, and guardian key; clicking opens a side drawer | Good tactile novelty, weaker narrative flow | High on desktop | **Weak on repeat use & mobile** — requires hunting for objects; collapses into cramped grid on `< 640px` and `200%` zoom | Medium — risk of skeuomorphic desk clutter (`02-EMOTIONAL-DESIGN.md` §3) and focus-order complexity | **Rejected** — violates anti-clutter and mobile-first ergonomics |
| **Concept C — The Closed Book Cover Prologue** | Minimalist single-screen monumental closed hardcover book + headline + compact 4-tab preview box underneath | Calm and dignified, but emotionally understated | Moderate — close to an expanded card layout | Very fast for returning users | Very high, smallest code size | **Rejected** — fails to create deep subconscious sensory immersion across OurChapter's living services |

## 8. Page Personality

- **Intimate, moonlit, tactile, and unhurried** — feels like stepping into a private gallery-library kept exclusively for two people, where every light beam, shadow, photograph, and sheet of paper whispers quiet permanence rather than marketing hype.

## 9. Signature Experience

- **Opening:** Calm twilight Midnight Indigo atmosphere with subtle directional light, immediate bilingual clarity, and a luminous floating keepsake spread.
- **Engagement:** Visitors touch a memory print and watch the room's warm spotlight move to illuminate its story; they turn actual curved pages of a miniature memory book; they sense the untouchable calm of a wax-sealed time capsule.
- **Closure:** A poised hardcover book threshold hands them straight into *The Opening Chapter* (`/auth/login` or `/auth/register`) with zero visual whiplash.

## 10. Signature Interaction

- **Interaction 1 — Interactive Living Timeline (`LandingTimelineSection`):** Selecting or stepping along the glowing chronological thread (`2023` → `2024` → `2025`) glides the luminous timeline orb to the chosen milestone, shifts warm directional focus light onto its matte archival print, displays its place/category chips and *"في مثل هذا اليوم"* badge, and reveals its handwritten memory whisper via `OcLivingText`.
- **Interaction 2 — Interactive Memory Book Creation & Page Turn (`LandingBookSection`):** Visitors can both customize the preview book's live style/edition (*ليلة منتصف الليل / فصل الرحلات / نسخة الطباعة + QR*) AND physically turn between 3 curated spreads using the shared high-DPI Canvas 2D cylindrical curved page curl (RTL `Left → Right` forward; LTR `Right → Left` forward) with spine shadow pinch and polite status announcement.
- **Interaction 3 — Interactive Wax-Seal Time Capsule (`LandingCapsuleSection`):** Visitors choose a future milestone occasion (*ذكرى زواجنا القادمة / بعد عام من اليوم / ليلة رأس السنة*) and press *"جرّب ختم الكبسولة"* to feel the embossed Royal Violet wax seal press and glow with a quiet silver halo while sealing solemnly (*«مختومة بأمان — لا تُفتح قبل موعدها»*), with an unobtrusive reversible reset button.
- **Pointer, Touch & Keyboard Equivalence:**
  - Every timeline milestone is a semantic `<button type="button">` (`aria-pressed` / `aria-current`) operable via Click, Tap, `Tab`, `Enter`, `Space`, and optional directional arrows.
  - The miniature book provides explicit labeled theme-edition tabs/buttons (`role="group"` / `aria-pressed`), labeled `السابق` / `التالي` (`Previous` / `Next`) turn buttons (`>= 44×44 px`), chapter dot indicators, and keyboard `ArrowLeft`/`ArrowRight` (mirrored for RTL/LTR) alongside interactive lifted outer page corner.
  - The Time Capsule occasion selector and seal/reset actions are native `<button type="button">` controls (`>= 44×44 px`) with polite `aria-live="polite"` feedback.

## 11. Signature Motion

- **Choreography & Motion Categories (`05-MOTION-DESIGN-SYSTEM.md`):**
  - *Continuous Scroll-Driven Atmosphere & Parallax (PC & Mobile — zero scroll-jacking):*
    - **Luminous Story Filament:** Subtle top hairline progresses smoothly (`scaleX(0→1)`) along reading direction (`RTL` right-to-left, `LTR` left-to-right) as the visitor travels through the story.
    - **Dynamic Chapter Atmosphere Shift:** Ambient room lighting interpolates gently across chapters (Twilight Violet → Warm Sunset Rose on Timeline → Soft Silver Moonlight on Memory Book → Royal Violet Stillness on Time Capsule → Calm Starry Sanctuary).
    - **Multi-Depth Parallax Memory Motes:** Lightweight Canvas/compositor dust-light motes drift smoothly and react gently to scroll velocity on both PC and Mobile (automatically paused when tab is hidden via `visibilitychange` or on reduced motion).
    - **Hero 3D Depth & Specular Light Sheen:** On PC pointer move, the hero keepsake stage tilts gently (`<= ±5.5deg` damped) with a soft specular sheen; on both PC and Mobile scroll, the two archival photo prints glide apart at layered parallax depths with subtle ambient breathing.
    - **Scroll-Drawn Living Timeline Thread:** As the user scrolls through Section 2, the vertical luminous timeline filament draws downward (`scaleY`), the active memory card floats gently in parallax, and milestones smoothly synchronize with scroll position until the user explicitly selects a milestone by click/tap/keyboard.
    - **3D Scroll-Awakening Living Book:** As Section 3 enters view, the miniature hardcover book smoothly unfolds out of subtle 3D perspective (`rotateX(15deg → 0deg)`), a warm diagonal light sheen sweeps across the paper, the Royal Violet silk ribbon sways gently, and the lifted outer corner breathes softly to invite a page turn.
    - **Scroll-Responsive Wax-Seal Halo:** As Section 4 approaches viewport center, the archival capsule lifts gently in depth and the silver-violet halo behind the wax seal swells softly.
  - *Signature Interactive Motion:* Shared Canvas 2D cylindrical page curl (`520ms` desktop, `420ms` mobile) + directional spotlight glide on the Living Timeline + wax-seal stamp & envelope flap fold on Time Capsule.
  - *Scroll-Driven Section Reveals:* One-shot `IntersectionObserver` chapter arrivals (`opacity` + `26px` rise, capped `60–70ms` stagger on privacy pillars, zero scroll-jacking).
  - *Micro-interactions:* Crisp `140ms–200ms` button depress/sheen, wax-seal silver aura pulse, and smooth `<details>` chevron rotation.
- **Direction-Aware Behavior (RTL/LTR):** Story filament growth, page curls, directional chevrons, inline-start/end reveal masks (`OcLivingText`), and arrow-key stepping mirror cleanly between Arabic (`dir="rtl"`) and English (`dir="ltr"`). Photographs and book illustrations NEVER mirror.
- **Interruptibility & Repeated-Use Behavior:** All hero CTAs and header links are immediately interactive from frame `0` (zero splash screen, zero lockouts). Clicking any Timeline milestone immediately takes priority over scroll sync; rapid page-turn clicks cancel active `RAF` frames cleanly.
- **Reduced Motion Fallback (`prefers-reduced-motion: reduce`):** Disables Canvas motes, scroll-parallax transforms, 3D tilt, perspective book unfold, paper light sweep, ambient breathing, Canvas page curl, and `OcLivingText` clip sweeps; renders all chapters immediately visible at `opacity: 1` with `transform: none` and crisp instant state swaps.

## 12. Living Elements

- **Words / Typography:** Expressive editorial headings (`El Messiri Variable` / `Lora Variable`) paired with selective `OcLivingText` directional ink sweeps on handwritten captions (`Aref Ruqaa` / `Caveat`); warm, smooth `Tajawal` / `Inter Variable` for body copy, CTAs, privacy text, and controls (`DD-011`).
- **Photography / Visuals:** Existing licensed synthetic fine-art WebP photographs (`public/assets/auth/memory-sunset.webp`, `memory-morning.webp`, `memory-lanterns.webp` — zero real faces, zero private user media, `0 KB` extra asset bloat) paired with original silver-foil/indigo inline SVGs (wax-sealed capsule, printable QR keepsake badge, guardian crest, closed book emblem).
- **Lighting & Atmosphere:** Layered Midnight Indigo radial atmosphere (`#241F46` → `#141129` → `#0C0A1B`) with gentle pointer-responsive ambient sheen on desktop (`--oc-lx`, `--oc-ly`) and calm fixed spotlight on touch/reduced motion.
- **Materials, Shadows & Depth:** Matte archival paper cards (`#FFFFFF` / `#FCFBFF`) with subtle silver hairline borders, embossed wax seal gradient, translucent frosted indigo sticky top bar, and multi-layered page stack edges echoing `OC-DESIGN-002`.
- **Motion & Tactile Response:** One focal zone moves at a time (either the selected memory spotlight OR the turned book page OR the illuminated wax seal) — resting scenes stay serene and calm (`AP-09` prevented).

## 13. Visual Storytelling

1. **Orientation (`The Luminous Threshold`):** Immediately communicates *"Private couple sanctuary for living memories"* + immediate Sign In / Create Account / Continue actions + quiet chapter jump cues.
2. **Chronological Warmth (`Your Living Timeline`):** Shows how couples create a living chronological timeline with photos, dates, places, categories, and *"في مثل هذا اليوم"* rediscovery.
3. **Tactile Craftsmanship (`Create & Turn Your Living Memory Book`):** Lets visitors switch book edition styles and physically turn curved pages of a printable OurChapter memory book with private QR emblem.
4. **Future Promise (`Seal a Time Capsule`):** Lets visitors pick a future occasion and feel the solemn wax-seal press that keeps a shared memory locked until its chosen moment.
5. **Trust & Natural Action (`Private Sanctuary & Bridge to The Opening Chapter`):** Answers the #1 rational concern (absolute privacy for two only, with expandable `<details>`/`<summary>`) and invites them effortlessly across the threshold into `/auth/register` or `/auth/login`.

## 14. Typography

- **Roles Used (`DD-011` / `06-LIVING-TYPOGRAPHY.md`):**
  - *Cinematic Headings:* `--display` / `--editorial` (`Lora Variable`, `El Messiri Variable`, `Amiri`), `text-wrap: balance`, Arabic `line-height: 1.42–1.5`.
  - *Handwritten Notes & Photo Captions:* `--handwritten` (`Aref Ruqaa`, `Caveat`) used strictly on brief emotional epigraphs, memory print notes, and sample book whispers — NEVER on buttons, navigation, or privacy explanations.
  - *Functional Interface Text, Navigation, Buttons & Privacy Disclosure:* `--body` (`Inter Variable`, `Tajawal`, `Noto Sans Arabic Variable`), zero animation delay.
  - *Dates & Sample Milestones:* Gregorian civil date format wrapped with `<bdi>` where needed, tabular rhythm.
- **Kinetic Text Usage & Guardrails:** Uses existing `OcLivingText` (`src/app/shared/typography/living-text.ts`) single-text-node directional `clip-path` only; ZERO per-character `<span>` splitting (`AP-20`).
- **Arabic Shaping & Diacritic Verification Plan:** Browser verification in `dir="rtl"` (`lang="ar"`) across `1440px`, `768px`, `390px`, `320px`, and `200%` zoom confirming intact ligatures (`لا`), connected glyphs, and unclipped diacritics.

## 15. Color Direction

- **Approved Token Alignment:** Directly implements approved **`DD-009`** (*Nostalgic Dreamscape*):
  - Backdrop & Linen Surfaces: `#0C0A1B`, `#141129`, `#1E193D`, `#292449` (Midnight Indigo)
  - Paper & Light Archival Cards: `#FFFFFF`, `#FCFBFF`, `#F4F2FC`
  - Primary & Expressive Accents: `#4338CA` (Deep Indigo), `#7C3AED` (Royal Violet), `#A5B4FC` (Dream Lavender), `#E0E7FF` (Silver Mist)
  - Text Ink on Dark: `#F8F7FF` (`> 14:1`), `#D5D2EE` (`> 9.5:1`)
  - Text Ink on Paper: `#111827` (`17.7:1`), `#52525B` (`7.5:1`)
  - Focus Ring: High-contrast `#A5B4FC` on dark surfaces and `#4338CA` on light paper surfaces (`>= 3:1` WCAG 2.2 AA).
- **Surface, Contrast & Photography Harmony:** Zero brown-and-beige or sepia clichés (`DD-R01`); real photography sits on crisp pure-white matte archival frames with clean dark-indigo contrast scrims behind any caption overlays.

## 16. Photography

- **Hierarchy & Framing:** Photographs anchor the Hero Spread, Living Memory Wall, and Living Book Preview using preserved aspect ratios (`4:3` / `3:2`), matte archival white framing, and zero destructive filters (`07-PHOTO-AND-MEDIA-EXPERIENCE.md`).
- **Loading, Placeholders & Neutral Errors:** Explicit `width`/`height` attributes and reserved `aspect-ratio` frames eliminate `CLS`; hero image uses `fetchpriority="high"`, below-the-fold images use `loading="lazy"` with calm indigo tonal placeholder backing (`#1E193D`).
- **Privacy & Synthetic Demonstration Assets:** Exclusively uses existing verified original synthetic WebP assets (`public/assets/auth/memory-sunset.webp`, `memory-morning.webp`, `memory-lanterns.webp`; license notice in `public/licenses/ourchapter-auth-art.txt`). Zero private couple data ever touches `/`.

## 17. Lighting

- Layered CSS radial moonlight gradients + subtle pointer-driven sheen (`--oc-lx`, `--oc-ly`) throttled cleanly and disabled on touch/reduced motion; focus spotlight over the active Memory Wall print; zero animated full-screen `backdrop-filter` sweeps to protect mobile GPU performance; graceful simplification under `prefers-reduced-transparency` and `forced-colors: active`.

## 18. Materials

- Midnight Indigo woven linen hardcover book, pure white matte fine-art photographic prints with delicate drop shadows, soft frosted dark-indigo glass header, silver-foil line accents, and embossed Royal Violet wax seal — all proportional to Tier 1 Landing (`S01`) and stripped back to crisp restrained archival paper/indigo for Tier 3 `S02 /unavailable`.

## 19. Interaction States

| State | Visual & Emotional Treatment | Copy / Feedback Mechanism | Accessibility & Safety Rule |
| --- | --- | --- | --- |
| Default | Moonlit Midnight Indigo threshold; memory #1 focused; book on page 1; capsule sealed; privacy `<details>` closed | Bilingual Arabic-first copy; immediate Login/Register CTAs (or Continue to Space/Admin when authenticated) | Semantic landmarks (`header`, `main`, `section`, `footer`), single `<h1>`, skip link |
| Hover / Focus / Active | Crisp tonal highlight, subtle print lift, unmistakable `:focus-visible` ring (`2px–3px` offset) | Instant interactive feedback (`140–200ms`) | All targets `>= 44×44 px`; no hover-only essential content |
| Disabled | Book Prev button on first chapter / Next on last chapter clearly dimmed (or wraps with explicit label) | Clear localized button state (`aria-disabled` / native `disabled`) | No confusing focus traps |
| Loading / Busy | Reserved image aspect frames on soft indigo surface; zero blocking page loader | Immediate text and controls without waiting for imagery | `CLS ~ 0`; zero anonymous API calls |
| Empty | Not applicable to static public storytelling (`S01`); zero fake empty feeds | — | — |
| Success | Turning a book page, focusing a memory print, or inspecting the sealed capsule updates the stage cleanly | Polite screen-reader status announcement on book chapter change (`aria-live="polite"`) | No noisy ARIA spam on scroll |
| Error / Asset Fallback | If an image fails to load, calm Midnight Indigo archival frame preserves layout gracefully | Meaningful localized `alt` text | Zero broken layout or raw errors |
| Validation / Conflict (`409`) | Not applicable on `S01`/`S02` (zero forms/mutations) | — | — |
| Offline / Startup Config Error | Existing pre-bootstrap `startup-error` recovery remains untouched (`public.spec.ts`) | Existing localized retry button | Preserved 100% |
| Restricted / Unavailable (`S02`) | Calm, dignified neutral Midnight Indigo archival card (`oc-unavailable`), zero theatrics | Neutral bilingual copy (`common.unavailable`, `common.neutral`) + Home link (`common.home`) | Never echoes attempted private path; zero resource probe |

## 20. User Journeys

- **First-Time Couple Visitor:** Arrives at `/` in Arabic RTL → feels the twilight sanctuary & reads the living manifesto → scrolls or clicks through a living memory print, turns a curved page in the miniature Living Book, inspects the sealed Time Capsule & expands the privacy promise → clicks *ابدأ حكايتكما* (`/auth/register`) or *تسجيل الدخول* (`/auth/login`) and seamlessly enters *The Opening Chapter*.
- **Returning Couple / Admin Visitor:** Opens `/` → immediately sees *تسجيل الدخول* (or *المتابعة إلى مساحتكما* / *المتابعة إلى لوحة الإدارة* if session is active) in the top header and above-the-fold hero with zero waiting → enters in 1 click.
- **Language Switcher & Deep-Link Recovery:** Switches AR ↔ EN via `[data-testid="language"]` in place with preserved focus and scroll; visiting an unknown route (`/unknown-private-id`) renders dignified neutral `S02 /unavailable` and returns smoothly to `/`.

## 21. Responsive Behavior

- **Desktop (`>= 1024px`):** Editorial asymmetric hero composition (story & CTAs inline-start, luminous keepsake spread inline-end); asymmetric 3-print Memory Wall with spotlight depth; realistic two-page open miniature book spread with curved page curl; side-by-side Sealed Capsule & Sanctuary Promise.
- **Tablet (`640px – 1023px`):** Balanced stacked hero maintaining reading order; horizontal/wrapped 3-print selector with prominent active memory card; single-column framed book spread with clear curl & buttons; stacked Capsule & Sanctuary cards.
- **Phone (`< 640px`):** Intentional **Pocket Story** vertical flow — compact translucent header (brand + language + primary Login/Continue action cleanly wrapped or sized `>= 44px` with zero overflow down to `320px`), clean vertical hero with immediate CTAs above the fold, touch-friendly memory print chips + active photo card, single-page miniature Pocket Book with `420ms` curl & full-width Prev/Next controls, compact Sealed Capsule & Privacy card, ambient motes reduced for battery/GPU smoothness.

## 22. Arabic and English

- **Arabic RTL (`dir="rtl"`):** First-class default (`DD-008`), written originally in natural warm Arabic (Egyptian/modern-standard poetic balance matching `OC-DESIGN-002` — warm, dignified, never robotic literal translation), 100% CSS logical properties, mirrored directional icons and book-turn directions (`Left → Right` forward).
- **English LTR (`dir="ltr"`):** Complete dictionary parity in `public/i18n/en/common.json` with matching keys; instant in-place switching via `[data-testid="language"]` preserving route and focus.
- **User Text & Dates:** Zero user-generated content on public routes; synthetic sample dates use Gregorian calendar formatting wrapped cleanly with `<bdi>` where mixed direction applies.

## 23. Accessibility

- Full **WCAG 2.2 AA** conformance (`HQG-07`) verified via automated `@axe-core/playwright` (`public.spec.ts` in both `ar` and `en`) AND manual browser inspection:
  - `>= 4.5:1` text contrast and `>= 3:1` UI/focus contrast across every dark-indigo and light-paper region.
  - Logical heading hierarchy (`<h1>` → `<h2>` → `<h3>`), skip link (`a.oc-skip`), clear landmarks (`header`, `main`, `footer`).
  - Full keyboard operability for memory print switching, book page turns, sealed capsule inspection, privacy `<details>`/`<summary>`, language toggle, and CTAs.
  - `>= 44×44 px` interactive target sizing, `200%` zoom reflow with `0px` horizontal overflow, `forced-colors: active` borders/focus preservation, and complete `prefers-reduced-motion: reduce` parity.

## 24. Privacy and Security

- Strict **`ADR 003`** compliance:
  - Zero anonymous API requests (`production-smoke.mjs` `denied === 0`).
  - Zero additions to `localStorage` (`['oc.locale']` only) or `sessionStorage` (empty).
  - Zero external fonts, scripts, images, analytics, or CDNs (`font-src 'self'`, same-origin static assets only).
  - Zero private user memories, real faces, or session tokens exposed; `S02 /unavailable` never echoes private URLs.
  - Clean `DestroyRef` teardown for any `IntersectionObserver`, `RAF` page curl, or `visibilitychange` listeners.

## 25. Performance

- **Initial Bundle Protection:** All `OC-DESIGN-003` components and stylesheets stay strictly inside the lazy-loaded `PublicShell` / `LandingPage` route chunk (`~0 B` added to initial raw bundle, protecting the `713.9 kB / 750 kB` headroom!).
- **Component Style Budgets:** Modular sub-components (`LandingPage`, `LandingTimelineSection`, `LandingBookSection`, `LandingCapsuleSection`, `LandingSanctuarySection`, `LandingArtwork`) keep every individual `.scss` file comfortably below `< 8–9 kB` (under `10 kB` warning).
- **Rendering:** Compositor-only animations (`transform`, `opacity`, `clip-path`, high-DPI Canvas 2D on demand during turn only — `0` idle `RAF` loops), `loading="lazy"` on below-the-fold images, and reused existing WebP assets (`0 KB` added non-code asset weight).

## 26. Technical Feasibility

- **Angular Architecture Fit (`docs/architecture.md`):**
  - `PublicShell` (`src/app/layouts/public-shell/`) is a `Layout` layer: permitted to import `Layouts`, `core`, `shared`, and domain indexes when necessary.
  - Extracting the pure Canvas 2D page-curl primitive into `src/app/shared/motion/page-curl.ts` (zero Auth/Session dependencies, accepting a signal input trigger `{ seq, direction }`) obeys `Layout → Shared` and `Feature → Shared` boundaries cleanly with zero duplication (`AP-28`).
  - All components use strict standalone Angular, `ChangeDetectionStrategy.OnPush`, Angular Signals for synchronous interactive state, and zero RxJS leaks.
- **Dependencies:** **Zero new animation/UI dependencies** (`DD-P03` native-first). Adds only the two PO-approved `OFL-1.1` self-hosted font packages (`@fontsource-variable/el-messiri` and `@fontsource/tajawal` per `DD-011`, adding `~46 KB` lazy `.woff2` non-code assets and `0 B` to initial JS bundle, with SIL OFL license files archived in `public/licenses/`).
- **Cross-Browser Risks:** Tested across Chromium, Firefox, and WebKit via Playwright (`public.spec.ts`), verifying Canvas 2D high-DPI scaling, CSS `clip-path` Arabic shaping, and `<details>`/`<summary>` behavior.

## 27. Required POCs

- **None required as separate throwaway experiments** — all technical mechanisms used by Concept A (high-DPI Canvas 2D curved page curl, `OcLivingText` Arabic directional `clip-path`, layered Midnight Indigo radial lighting, and `MotionPreferencesService`) were already POC-validated and shipped in `OC-DESIGN-002` (`POC-01` through `POC-06`).

## 28. Acceptance Criteria

- **Creative Done:** Concept A approved by Product Owner; all 5 sensory chapters map exclusively to real OurChapter capabilities with authentic Modern Nostalgia and seamless continuity into `/auth/*`.
- **Visual Done:** Browser-validated across Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844` and `320px`), Arabic RTL and English LTR, `200%` zoom, keyboard navigation, `prefers-reduced-motion: reduce`, interactive Memory Wall / Book Curl / Sealed Capsule / Privacy `<details>` states, `S02 /unavailable`, and synthetic screenshot evidence with zero console/network errors.
- **Functional Done:** `npm run verify` green (`format:check`, `lint`, `check:architecture`, `check:i18n`, `test:checks`, `test:unit`, `build:prod` within `750 kB` initial & `10 kB` component style budgets, `test:production` with `denied === 0`, `test:e2e` including `public.spec.ts` `@axe` WCAG 2.2 AA in `ar` and `en`), preserving authenticated Continue-to-Space/Admin routing and neutral unavailable recovery.
- **Documentation Done:** `02-LANDING-EXPERIENCE.md` updated to `Implemented`, `13-DESIGN-DECISION-LOG.md` updated with approved concept decision ID, and honest evidence-based final delivery report submitted.

## 29. Approval Status

- **Current Status:** `Implemented — Ready for Product Owner Live Review`
- **Approval Source & Date:** Concept, Scroll-Driven Choreography, and Typography (`DD-011`, `DD-012`) approved by Product Owner on `2027-01-01`; final live browser sign-off pending Product Owner inspection.

## 30. Pending Decisions

- Final Product Owner visual inspection of live `http://localhost:4200/` and upgraded `http://localhost:4200/auth/login` (`El Messiri` + `Tajawal` + enriched living animations).

## 31. Verification Ledger & Honest Boundaries

| Check / Gate | Status | Observed Evidence |
| --- | --- | --- |
| `contracts:check` | **Verified** | 224 reviewed REST operations, 143 schemas unchanged (`src/app/generated/` untouched). |
| `format:check` & `lint` (`--max-warnings 0`) | **Verified** | Prettier clean; ESLint 0 errors, 0 warnings. |
| `check:architecture`, `check:i18n`, `test:checks` | **Verified** | Architecture rules passed (pure `PageCurlOverlay` extracted to `src/app/shared/motion/page-curl.ts`); both `ar` & `en` dictionaries and all templates verified; `14/14` script tests passed. |
| `test:unit` (Vitest) | **Verified** | `27/27` test files, `145/145` unit tests passed. |
| `build:prod` & `scripts/budget.mjs` | **Verified** | `717,291 B` initial raw (`134,840 B` gzip), `public-shell` lazy chunk `16.57 kB` transfer, 0 bundle or component-style budget warnings. |
| `test:production` (`production-smoke.mjs`) | **Verified** | Arabic-first default (`rtl`), locale switch (`rtl` → `ltr` → `rtl`), neutral `/dev/*` & `/admin/nonexistent` recovery, `sessionStorage` empty, `localStorage` = `['oc.locale']`, `denied === 0`. |
| Playwright E2E + `@axe` WCAG 2.2 AA (`public.spec.ts` + `phase01.spec.ts`) | **Verified** | `16/16` passed across Chromium, Firefox, and WebKit including `@axe` WCAG 2.2 AA in both `ar` & `en` and new interactive Landing E2E test (`timeline`, `book`, `capsule`, `/auth/login` bridge). |
| Browser Visual Validation (11 synthetic screenshots) | **Verified** | Inspected Desktop (`1440×900` AR RTL & EN LTR across all 5 sections, `/auth/login`, `/unavailable`), Tablet (`768×1024`), Mobile (`390×844` & `320px`), and `200%` zoom + `prefers-reduced-motion: reduce`; verified all 7 self-hosted fonts loaded (`El Messiri Variable`, `Tajawal` 400/700, `Aref Ruqaa`, `Lora Variable`, `Inter Variable`, `Caveat`), `0px` horizontal overflow everywhere, `0` console errors, `0` failed requests; caught and fixed 3 visual polish items (dark header language contrast, EN polaroid ISO date wrapping, and `200%` zoom chapter pill overlap) and re-verified screenshots. |
| `npm audit --omit=dev` & `npm audit --prefix scripts/generator` | **Verified** | `0` runtime vulnerabilities; `0` generator vulnerabilities (root full audit retains 1 pre-existing transitive dev advisory unrelated to font packages). |
| `check:toolchain` | **Not verified locally** | Local machine runs `Node v22.24.0` / `npm 11.10.1` vs CI pin `Node 24.24.0` / `npm 11.21.3`; exact pins in `package.json` preserved intact. |
| `test:live` (live backend suite) | **Not run** | Frontend-only task (`Backend Changes: Not Allowed`); no live backend started. |
| Real physical iOS/Android touch hardware | **Not verified** | Validated across Chromium/Firefox/WebKit and Chromium mobile/tablet emulation (`390×844`, `768×1024`, `320px`), not on physical handheld devices. |
