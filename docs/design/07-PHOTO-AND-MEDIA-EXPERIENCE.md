# Photography & Media Experience System

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Photo-first visual hierarchy, framing, immersive viewing, media states, user-controlled playback, and privacy/security boundaries (§8.7).
- **Authoritative Security & Transport References:** [docs/security/session-and-data-lifecycle.md](../security/session-and-data-lifecycle.md) (ADR 003), [docs/api/transport.md](../api/transport.md), [docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md).

---

## 1. Photo-First Philosophy

Photographs are the living heart of OurChapter. Every visual, layout, lighting, and interaction decision on memory-bearing surfaces **MUST** honor one rule: **the couple's photographs come first; interface chrome steps back.**

- Chrome, borders, icons, badges, and buttons **MUST NOT** compete visually with photographs or obscure key subjects.
- Text overlaid on photography (only when justified) **MUST** sit over a controlled contrast scrim meeting WCAG 2.2 AA — never raw text placed directly over unpredictable user images.
- Photographic surfaces **MUST** handle real-world user media gracefully: portrait, landscape, square, panoramic, low-light, bright, and varying resolutions.

---

## 2. Composition, Hierarchy & Respectful Cropping

- **Clear Primary Anchor:** When a memory contains multiple photos, the explicitly designated primary photo **MUST** lead visually (honoring the business rule that reordering preserves explicit primary selection per [docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md)).
- **Respectful Cropping:**
  - Thumbnails and curated grids **SHOULD** select balanced aspect ratios that avoid brutally severing faces or key focal regions.
  - Detail views, lightboxes, and Book Reader spreads **MUST** allow viewing the full uncropped photograph at its natural aspect ratio.
- **No Destructive Stylistic Filters:** **MUST NEVER** apply sepia overlays, heavy color casts, fake vignette burns, or decorative distortions over user photographs.
- **Direction Invariance:** Photographs, videos, and book artwork **MUST NEVER** be horizontally flipped/mirrored when switching between Arabic RTL and English LTR.

---

## 3. Immersive Viewing & Visual Continuity

- **Lightbox & Immersive Inspection:** Opening a photograph into full viewing **SHOULD** create calm focus (dimmed atmospheric backdrop, uncluttered edges, graceful keyboard Escape + previous/next navigation following reading direction, zoom/pan alternatives, and focus return to the originating thumbnail).
- **Meaningful Transitions:** Opening and closing a photo or turning a book page **SHOULD** provide smooth spatial continuity, degrading cleanly to instant or subtle fade transitions under `prefers-reduced-motion: reduce`.
- **Accessible Controls:** Every media control (next, previous, close, play, pause, mute, fullscreen, caption toggle, zoom) **MUST** be keyboard operable, clearly labeled in Arabic and English, and visible/reachable without relying solely on hover or touch-swipe gestures.

---

## 4. Quality Preservation, Loading, Placeholders & Error States

- **Right-Sized Quality:** Request appropriate authorized derivatives for grids/thumbnails and higher-resolution authorized variants for detail, lightbox, and print previews — avoiding blurry upscaling and unnecessary full-original downloads in dense lists.
- **Calm Loading & Placeholders:**
  - Reserve layout geometry (aspect ratio / container frame) before image bytes arrive to prevent jarring layout shifts (`CLS`).
  - Use quiet, atmospheric placeholders (soft tonal surface or gentle shimmer) rather than jarring broken-icon flashes.
  - Reveal loaded images smoothly once authorized bytes resolve.
- **Neutral, Dignified Media Error States:**
  - Missing, processing, or temporarily unavailable authorized media **MUST** render a calm neutral placeholder with clear localized status (and retry where safe and supported).
  - Denied (`403`), missing (`404`), revoked, or restricted media **MUST** fail neutrally without disclosing whether a resource exists or leaking cached thumbnails from a prior session/space.

---

## 5. User-Controlled Multimedia Playback

OurChapter supports photos, video, audio, voice notes, book backing audio, and approved external HTTPS video links within strict approved rules:

- **Explicit User Initiation:** Media playback (video, voice notes, page audio, book soundtrack) **MUST** begin only upon deliberate user gesture — **NEVER** unexpected autoplay.
- **Audio Precedence:** In Book Reader experiences, page-specific audio **MUST** suspend active backing audio and resume backing audio only if still eligible (per [docs/ui-ux/interaction-states.md](../ui-ux/interaction-states.md)).
- **Visible Players & External Video:** External HTTPS video destinations **MUST** follow validated HTTPS navigation/visibility rules — **NEVER** hidden external soundtracks or concealed players (`ADR 003`, `interaction-states.md`).
- **Immediate Teardown on Exit or Denial:** Leaving a page, closing a lightbox/reader, switching space/account, or losing authorization **MUST** immediately stop playback, cancel in-flight byte readers, and revoke ephemeral object URLs.

---

## 6. Privacy & Authorized Media Access (Non-Negotiable Hard Gate)

Creative ambition **MUST NEVER** weaken OurChapter's private media model ([docs/security/session-and-data-lifecycle.md](../security/session-and-data-lifecycle.md), [docs/api/transport.md](../api/transport.md)):

1. **Authorized Byte Readers Only:** Protected media **MUST** be fetched strictly through confirmed same-origin authorized transport and registered with `Lifecycle` so ephemeral `blob:` object URLs are revoked immediately on navigation, logout, context change, or denial.
2. **No Decorative Preloading of Locked/Unauthorized Content:**
   - **MUST NEVER** fetch, preload, blur-preview, or hint sealed Time Capsule media/attachments until an authorized recipient open succeeds.
   - **MUST NEVER** expose private couple thumbnails on public routes, unauthenticated cover screens, or administrative portals.
3. **No Persistent Caching or Leakage:** **MUST NEVER** store private media in persistent browser storage, service-worker caches, URL query strings, analytics, logs, or error telemetry.
4. **Safe Demonstration Material Only:** Public surfaces, `/dev/catalog`, automated tests, and visual validation screenshots **MUST** use original synthetic or properly licensed non-private assets with required notices — **NEVER** real private user photographs or accounts.
