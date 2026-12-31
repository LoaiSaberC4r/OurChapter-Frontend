# Global Feedback, Micro-Interactions & Optional Sound Philosophy

- **Document Status:** `Draft — Ready for Product Owner Review`
- **Scope:** Future mandatory feedback architecture (§8.8), emotional micro-interactions (§8.9), and optional sound experience philosophy (§8.12).
- **Non-Implementation Notice:** This document establishes design principles and constraints only. It does **NOT** implement the Global Toast System, modify [src/app/shared/ui/feedback.ts](../../src/app/shared/ui/feedback.ts), or authorize new audio features or browser storage keys.

---

## 1. Global Feedback System Philosophy

Feedback is how a living interface proves it is **attentive, honest, and trustworthy**. Users **MUST** never wonder whether an action registered, whether private data was saved, why something stopped, or how to recover safely.

### 1.1 Mandatory Coverage (14 Feedback States)

Every applicable surface **MUST** design and verify all relevant feedback states — never only the happy path:

| # | State | Mandatory Behavioral & Emotional Standard |
| --- | --- | --- |
| 1 | **Success** | Confirm clearly **only after authoritative server confirmation**; never celebrate prematurely before response |
| 2 | **Error** | Explain calmly in localized human language what failed and what safe next step exists; preserve permitted user input |
| 3 | **Warning** | Highlight reversible risk, partial degradation, concurrency conflict (`409`), or approaching limit clearly before harm |
| 4 | **Information** | Communicate neutral contextual updates concisely without interrupting user flow |
| 5 | **Loading** | Show calm contextual loading/skeleton state (and neutral busy region before authorization completes) |
| 6 | **Progress** | Display real determinate progress when known (e.g., chunked uploads, bulk operations, export jobs) and honest indeterminate progress otherwise |
| 7 | **Offline** | Distinguish offline clearly from empty/unpaired/denied; offer bounded manual read retry; **MUST NOT** silently queue private mutations |
| 8 | **Empty States** | Render **only after confirmed authorized empty response** (an unconfirmed/loading/failed read is NEVER empty); offer calm guidance and authorized creation action where registered |
| 9 | **Validation** | Associate inline field errors and top summaries cleanly, focus the first invalid field, preserve permitted entries, never echo secrets |
| 10 | **Restricted Access** | Neutral, non-disclosing state with zero leaked names, counts, thumbnails, or existence cues (`403`/`404`/revoked/restricted) |
| 11 | **Unavailable Services** | Neutral bilingual recovery state with safe retry/home navigation (`503`/invalid config/temporary unavailability) |
| 12 | **Confirmation** | Explicit target, clear consequences, safe initial focus, Escape cancellation, focus return to opener; recheck target/version before mutating |
| 13 | **Retry** | Offered strictly where safe and supported by command policy (never blindly retrying unsafe mutations or violating `429` server delay) |
| 14 | **Undo** | Offered **only** where supported by approved business rules (e.g., Studio eligible author head undo/redo or explicitly reversible flows) — never simulated falsely |

---

## 2. Unified Global Notification & Toast Philosophy

Future global notifications/toasts **MUST** adhere to one unified system rather than ad-hoc page banners:

- **Human-Readable Bilingual Copy:** Every message **MUST** ship in both Arabic and English with matching parameters and natural phrasing — **NEVER** raw exception strings, HTTP stack traces, internal error codes, or sensitive technical tokens.
- **Semantic Clarity Without Color Alone:** Combine semantic tone, matching icon, and explicit text so color-blind users and screen readers receive full meaning.
- **Accessible Announcements:** Use appropriate ARIA live regions (`role="status"` / `aria-live="polite"` for routine confirmations and progress; `role="alert"` / `aria-live="assertive"` sparingly for urgent failures) and announce each status once without flooding assistive tech.
- **Dismissal & Lifetime:** Provide an accessible manual dismiss control; pause auto-dismissal on hover/focus; keep actionable or error toasts persistent until dismissed or resolved.
- **Smart Deduplication:** Deduplicate repeated identical notices (e.g., repeated background hints or rapid duplicate clicks) **without** suppressing distinct unrelated messages.
- **Long-Running Operations:** Track asynchronous jobs (uploads, bulk operations, generation, exports) honestly across in-flight, partial, cancel-requested, and terminal states — never faking completion on submission receipt.
- **Truthful Confirmation Rule (Hard Gate):** **MUST NEVER** display a false success toast or play a celebratory success animation prior to receiving authoritative confirmation.

---

## 3. Feedback Pattern Selection Matrix

Choose the exact pattern that matches urgency, persistence, and user scope:

| Pattern | Use When | Do NOT Use When |
| --- | --- | --- |
| **Toast / Global Notification** | Brief non-blocking confirmation of a completed action, transient background notice, or non-fatal status update | Blocking errors, form field validation, destructive confirmations, or dense multi-item conflict details |
| **Inline Validation** | Field-level input rules, format/length limits (`413`, invalid email/date), or immediate form summary errors | Global network loss or background job updates |
| **Page-Level Error / Restricted / Unavailable State** | Route-level failure, `403`/`404`/restricted/revoked target, unavailable service, or missing configuration | Minor single-field input mistakes |
| **Dialog / Sheet Confirmation** | Irreversible or high-impact actions (delete, early purge, seal capsule, revoke session/export, discard unsaved conflict) | Routine reversible toggles or trivial navigation |
| **Progress Indicator** | Chunked file upload, bulk operation, book generation, export/import job with live status | Instant synchronous state changes |
| **Skeleton / Neutral Busy Region** | Initial authorized content load (using neutral region until account/session/space/grant/resource are verified) | Presenting personalized layout shapes before authorization succeeds |
| **Contextual Inline Feedback** | Local save state (`unsaved` / `saving` / `saved` / `conflict`), button busy lockout, inline retry next to a failed section | Critical cross-page account security alerts |

---

## 4. Emotional Micro-Interaction System

Micro-interactions supply tactile life and responsiveness across 16 core moments. They **MUST** remain subtle, immediate, accessible, and restrained on routine high-frequency actions:

| Interaction | Expected Craft & Behavioral Standard |
| --- | --- |
| **Button Press** | Crisp physical depress/release response; clear busy lockout preventing duplicate submissions |
| **Hover** | Subtle tonal/light shift on pointer-capable devices; never hide essential meaning behind hover-only reveals |
| **Focus** | Unmistakable high-contrast keyboard focus ring (`:focus-visible`) with clean offset on every interactive control |
| **Selection** | Clear multi-cue selected state (surface + border/check + `aria-selected`/`aria-checked`) with calm rhythm |
| **Form Input** | Smooth focus illumination, stable label geometry, clear read-only vs. disabled vs. invalid distinction |
| **Saving** | Honest transition (`unsaved` → `saving` → `saved` or `failed`/`conflict`), preserving input on failure |
| **Uploading** | Calm visual representation of staged, paused, in-flight bytes, confirmed offset, processing, retryable, cancelled, and ready |
| **Favoriting** | Warm, intimate tactile response (honoring business privacy: personal favorites stay private from partner audit events) |
| **Reacting** | Gentle expressive pulse with shared count update after server confirmation |
| **Opening** | Natural spatial emergence (dialog, drawer, lightbox, memory detail) with managed focus entry |
| **Closing** | Clean inverse settle with strict focus return to the initiating control and resource teardown |
| **Dragging** | Clear lift elevation, drop-zone clarity, and mandatory keyboard/numeric alternatives (never drag-only!) |
| **Resizing** | Predictable live geometry feedback with numeric/keyboard precision alternatives (especially in Book Studio) |
| **Reordering** | Clear target slot cue, keyboard move controls, and truthful preservation of explicit primary photo rules |
| **Confirming** | Calm, deliberate moment for high-stakes actions with safe default focus and Escape cancel |
| **Recovering from Errors** | Reassuring transition from error back to healthy state while preserving valid user work and showing `409` comparison clearly |

---

## 5. Optional Sound Experience Philosophy

Sound is an **optional, strictly controlled** expressive layer — **not** a default requirement and **not** an authorized feature in `OC-DESIGN-001`.

### Mandatory Sound Guardrails (Philosophy Only)

- **No Forced Audio:** Experiences **MUST** remain 100% emotionally complete and functionally clear with sound completely muted or absent.
- **No Unexpected Autoplay:** Audio **MUST NEVER** autoplay unprompted; any playback requires explicit user intent and respects browser autoplay policies.
- **User Controls & Preferences:** Any future audio capability **MUST** provide clear, accessible mute/volume/play/pause controls and honor user preferences. *(Note: persisting any new client-side sound preference in browser storage would conflict with `ADR 003`'s `oc.locale`-only storage boundary and requires explicit security/PO review — tracked as `CONFLICT-03` / `DD-P05` in [13-DESIGN-DECISION-LOG.md](./13-DESIGN-DECISION-LOG.md).)*
- **Third-Party & Business Rule Compliance:** Never bypass multimedia privacy, licensing, external player visibility, or approved backend rules.
- **No Authorization Granted Here:** This section defines guardrails only; introducing UI sound effects or new audio features requires explicit Product Owner approval.
