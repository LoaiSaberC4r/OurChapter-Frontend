# Living Typography System

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Typography role architecture, emotional and kinetic text techniques, Arabic script shaping protection, and accessibility constraints (§8.3).
- **Font Selection Notice (`DD-P02`):** **NO final font families are approved by `OC-DESIGN-001`.** Existing self-hosted Fontsource fonts (`Inter Variable`, `Lora Variable`, `Noto Sans Arabic Variable`, `Noto Naskh Arabic Variable`, `Noto Sans`, `Amiri` in [package.json](../../package.json) and [src/styles/typography.scss](../../src/styles/typography.scss)) remain the current runtime baseline until a dedicated typography decision is approved. All future fonts **MUST** remain self-hosted (per `ADR 003` CSP `font-src 'self'`) with verified open/commercial licenses and preserved license notices.

---

## 1. Typography as a Living Expressive Medium

In OurChapter, typography carries both **quiet operational precision** and **emotional voice** — the difference between a cold system label and a line that feels written in a shared keepsake.

Typography **MUST** clearly separate **functional clarity** from **emotional expression** so expressive styling never undermines form usability, validation speed, or screen-reader reliability.

---

## 2. Typography Role Architecture (11 Governed Roles)

Every future typography scale and font pairing **MUST** define explicit treatment for all 11 roles across both Arabic and English:

| # | Role | Primary Purpose | Expressive vs. Functional Rule |
| --- | --- | --- | --- |
| 1 | **Functional Interface Text** | Body copy, descriptions, settings explanations, help text | **Functional-first:** high legibility, generous line-height (especially for Arabic), zero decorative motion |
| 2 | **Navigation** | Primary destinations, breadcrumbs, tabs, drawer links | **Functional-first:** instant scannability, clear active contrast, logical spacing |
| 3 | **Forms** | Field labels, input values, placeholders, helper hints | **Functional-first:** unambiguous hierarchy, crisp alignment, immediate availability |
| 4 | **Buttons** | Primary, secondary, destructive, and link actions | **Functional-first:** strong contrast, balanced optical vertical centering in Arabic & English |
| 5 | **Validation Messages** | Inline field errors, form summaries, conflict alerts | **Strictly immediate:** **MUST NEVER** be delayed by decorative animation; paired with semantic cues and ARIA association |
| 6 | **Cinematic Headings** | Hero statements, chapter openings, milestone headers | **Expressive:** poised scale, intentional line balance (`text-wrap: balance`), eligible for calm signature reveal |
| 7 | **Emotional Storytelling** | Couple story prose, Journey narratives, capsule introductions | **Expressive + readable:** comfortable measure, refined editorial rhythm, warm cadence |
| 8 | **Editorial Content** | Long-form memory descriptions, book narrative text, curated sections | **Editorial clarity:** sustained reading comfort across desktop and phone viewports |
| 9 | **Memory Captions** | Short annotations anchored to photographs | **Intimate & photo-respectful:** concise, high-contrast over/under media, never crowding the image |
| 10 | **Handwritten Notes** | Personal short quotes, keepsake annotations, book dedications (where appropriate) | **Strictly selective:** used sparingly for brief emotional accents; **MUST** retain legibility and never replace functional UI labels |
| 11 | **Dates & Numerical Information** | Civil dates (`YYYY-MM-DD`), timestamps, counts, durations, version numbers | **Precision-first:** `Intl.NumberFormat` / `Intl.DateTimeFormat`, Gregorian calendar civil-date rules & account IANA timezone (`ADR 004`), tabular figures where alignment matters |

---

## 3. Expressive & Kinetic Text Techniques

Expressive typography **MAY** use motion to bring storytelling moments alive, provided it respects Arabic shaping, immediate usability, and reduced motion:

| Technique | Appropriate Use | Mandatory Guardrails |
| --- | --- | --- |
| **Typewriter Effects** | Brief nostalgic story prompts or reflective headings on signature surfaces | **MUST** preserve Arabic connected shaping (use clip/mask or progressive reveal without breaking ligatures); never block interaction |
| **Handwriting Reveals** | Curated signature accents or SVG-authored decorative phrases | **MUST** degrade gracefully in reduced motion; never used on dynamic arbitrary user text unless technically validated |
| **Ink Reveals** | Soft atmospheric text emergence (blur-to-crisp or masked opacity sweep) on chapter openings | Subtle, fast (`<= 600ms`), never causes illegible blur during active reading |
| **Word-by-Word Storytelling** | Short emotional manifestos or chapter epigraphs (<= ~15 words) | Safe for Arabic because whole words remain intact; preserve screen-reader single-string semantics (`aria-label` or visually hidden complete text if split) |
| **Cinematic Title Reveals** | Major section or experience entrances (masked vertical rise or luminous unveil) | Tight timing, interruptible, instant settle under `prefers-reduced-motion` |
| **Staggered Text** | Paired headline + subtitle + intro lines (2–4 short blocks) | Cap total stagger so secondary copy is readable almost immediately |
| **Text Morphing** | Intentional state/headline transitions between closely related concepts | Never cause jarring layout shifts (`CLS`) or confuse screen readers |
| **Scroll-Driven Text** | Long-form Journey/Timeline narrative emphasis tied directly to user scroll | No scroll-jacking; text remains readable at all scroll positions |
| **Contextual Animated Counters** | Rediscovery stats (e.g., Journey years/memories totals once authoritative server counts arrive) | Short duration, final authoritative server value immediately accessible to assistive tech, disabled under reduced motion |

---

## 4. Arabic Typography & Connected Shaping Protection (Hard Requirements)

Because Arabic is the default constitutional language of OurChapter, **breaking Arabic script rendering is an automatic Hard Quality Gate failure.**

### Mandatory Arabic Shaping Rules

1. **Preserve Contextual Letter Joining:** Arabic letters change glyph shape by position (isolated, initial, medial, final). Wrapping individual Arabic characters in `<span>` elements or animating per-character `letter-spacing` **breaks contextual joining and is strictly forbidden.**
2. **Preserve Ligatures & Diacritics (Tashkeel):** Never apply CSS properties (`letter-spacing > 0`, naive text-splitting scripts, clipped tight `line-height`) that break mandatory ligatures (e.g., `لا`) or clip diacritics/ascenders/descenders.
3. **Preserve Reading Order & Bidirectional Isolation:**
   - Document flow **MUST** use `dir="rtl"` and `lang="ar"` when Arabic is active.
   - Mixed user-authored text, names, dates, numbers, URLs, and technical IDs **MUST** be isolated using `<bdi>` or `dir="auto"` (matching [docs/adr/004-localization.md](../adr/004-localization.md)).
4. **Validated Arabic Kinetic Alternatives:** When animating Arabic text, **MUST** use shaping-safe techniques:
   - Line-level or word-level wrappers (keeping every Arabic word intact as a single text node)
   - CSS `clip-path` / `mask-image` directional sweeps (sweeping inline-start → inline-end, i.e., right-to-left in Arabic!)
   - Whole-block opacity, transform, or subtle soft-focus ink reveals
   - Verified SVG path masks only for static approved calligraphy/wordmarks (never dynamic user copy)
5. **Generous Arabic Vertical Rhythm:** Arabic typography requires taller line-height than Latin (`~1.4–1.55` for headings, `~1.75–1.9` for body text) so descenders, dots, and diacritics breathe cleanly.

---

## 5. Functional Availability & Accessibility Hard Rules

- **Zero Delay on Critical Copy:** Validation messages, inline errors, security warnings, ARIA live status announcements, form labels, and primary instructions **MUST** render immediately — **NEVER** behind kinetic reveals or typewriter delays.
- **Screen-Reader Integrity:** Any word-wrapped or visually masked kinetic heading **MUST** expose one clean, unbroken string to screen readers (preventing assistive technologies from announcing fragmented spans word-by-word or letter-by-letter).
- **Text Scaling & Reflow:** All typographic roles **MUST** remain readable and unclipped at `200%` browser text/page zoom without horizontal page overflow (WCAG 2.2 AA).
- **Reduced Motion:** Under `prefers-reduced-motion: reduce`, all kinetic text **MUST** render immediately in its final legible state.
- **User Content Fidelity:** User-entered memory titles, stories, captions, and comments **MUST** be preserved literally (exact script, punctuation, and language — never auto-translated or mutated).
- **Mandatory Slow Calligraphic Writing & Scroll Re-Awakening (`DD-017`):** Across all redesigned OurChapter experiences, expressive headings (`H1`/`H2`/`H3`), poetic whispers, and narrative subtitles **MUST** use `<oc-living-text>` at an unhurried, enjoyable reading cadence (`1250ms–1850ms`) coupled to `[ocScrollAwaken]` so users visibly savor the ink writing from right-to-left in Arabic (left-to-right in English) both on initial arrival and on bi-directional scroll (`↓` / `↑`), while keeping live form-mirror outputs instant (`followScroll = false`, `reveal = "none"`) and disabling all animation cleanly under `prefers-reduced-motion: reduce`.
