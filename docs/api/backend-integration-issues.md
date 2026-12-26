# Phase 01 Backend Integration Issues & Contract Boundaries

This ledger records confirmed backend limitations and contract constraints observed during `OC-FE-MASTER-002` against read-only backend commit `17991c3192276b26a006a90cf02048cd43e83631`, and tracks resolutions completed during `OC-FE-MASTER-003` against read-only backend commit `9886bcd0f0fafb47a0913b8ca7a05c586634840e`. No backend code, configuration, schema, or policy was modified.

---

## BII-001 · No Read Endpoint for Pending Couple Invitation (UX-G01)

- **Classification**: Missing backend capability
- **Affected frontend feature**: FE-007 Partner Invitation Management (`/app/home`, `/app/settings/space`, post-onboarding)
- **Backend commit SHA**: `17991c3192276b26a006a90cf02048cd43e83631`
- **Endpoint**: `POST /api/v1/invitations`, `POST /api/v1/invitations/resend`, `DELETE /api/v1/invitations`, `GET /api/v1/space`
- **Expected behavior**: After a full page reload or on a fresh login session, a pending founder can inspect whether an active invitation is currently pending, which email was invited, and when it expires without fabricating state.
- **Actual behavior**: The 203-operation REST inventory exposes no `GET /api/v1/invitations` endpoint. `GET /api/v1/space` returns `SpaceDetails` (`active: false`, `partners: [founderId]`) without any invitation status, recipient mailbox, or expiration timestamp. Calling `POST /api/v1/invitations/resend` or `DELETE /api/v1/invitations` when no pending invitation exists returns HTTP `404` (`code: "missing"`).
- **Reproduction steps**:
  1. Authenticate as a verified unpaired user and create a couple space via `POST /api/v1/space`.
  2. Issue an invitation via `POST /api/v1/invitations` (`{"email":"partner@example.test"}`).
  3. Reload the browser and re-authenticate, then call `GET /api/v1/space`.
  4. Observe that `SpaceDetails` contains no pending invitation status or expiry fields.
- **Sanitized request and response evidence**:
  - `GET /api/v1/space` -> `200 OK`: `{"id":"<uuid>","name":"Fixture","photoId":"<uuid>","active":false,"version":1,"partners":["<founder-uuid>"]}`
  - `DELETE /api/v1/invitations` (when none pending) -> `404 Not Found`: `{"status":404,"title":"Resource unavailable","code":"missing","traceId":"<trace>"}`
- **Relevant backend source / contract reference**: `src/OurChapter.Api/LibraryRoutes.cs` (`MapLibrary` lines 19–25), `src/OurChapter.Application/Library/Couples.cs` (`Get`, `Send`, `Cancel`), `docs/api/Operations.md`.
- **Severity**: Medium
- **Blocking status**: Non-blocking (partial UX limitation)
- **Safe frontend behavior**: Display verified pending-founder state (`!space.active`), show session-local confirmation immediately after `POST /api/v1/invitations`, never fabricate or persist pending status or expiration timestamps across reloads, explain the privacy/reload boundary transparently, and handle `404`/`409` responses on Resend and Cancel cleanly without invalidating the active workspace session.
- **Recommended backend remediation**: If post-reload pending invitation status is desired, add a founder-authorized `GET /api/v1/invitations/current` endpoint returning sanitized non-secret state (`state`, masked or recipient email, `until`, `version`) without exposing the raw token or digest.
- **Current implementation status**: **Resolved** (`OC-FE-MASTER-003`, verified live against backend commit `9886bcd0f0fafb47a0913b8ca7a05c586634840e`). `GET /api/v1/invitations` is integrated in `CoupleDomain` and `PartnerInvitationPanel`, restoring pending invitation status, invited email, localized expiration date (and creation date only when non-null), hiding the new invitation form while pending, refreshing from backend after send/resend/cancel, preserving explicit error/retry states, and clearing stale state upon membership activation.

---

## BII-002 · Generic Login Denial Without Dedicated Two-Factor Challenge

- **Classification**: Missing backend capability (deliberate anti-enumeration contract)
- **Affected frontend feature**: FE-003 Login (`/auth/login`), FE-004 Two-Factor Authentication (`/auth/2fa`)
- **Backend commit SHA**: `17991c3192276b26a006a90cf02048cd43e83631`
- **Endpoint**: `POST /api/v1/auth/login`
- **Expected behavior**: Ideally, when password verification succeeds on a 2FA-enabled account, an explicit authenticated second-factor challenge prompts for TOTP or a recovery code without retaining the plaintext password across views.
- **Actual behavior**: `POST /api/v1/auth/login` checks password, confirmation, lockout, suspension, and second factor in one request and returns identical HTTP `401` (`code: "auth.denied"`) for any failure. No challenge token or distinct `2fa_required` response code exists.
- **Reproduction steps**:
  1. Enable TOTP on a verified account.
  2. Submit `POST /api/v1/auth/login` with valid `email` and `password` and `secondFactor: null`.
  3. Observe HTTP `401` with `code: "auth.denied"`, identical to a wrong password or unverified account.
- **Sanitized request and response evidence**:
  - Request: `POST /api/v1/auth/login` `{"email":"user@example.test","password":"<redacted>","remember":false,"device":"Chrome on Windows"}`
  - Response: `401 Unauthorized` `{"status":401,"title":"Check your credentials and verification code","code":"auth.denied","traceId":"<trace>"}`
- **Relevant backend source / contract reference**: `src/OurChapter.Infrastructure/Accounts/Sessions.cs` (`Login` lines 16–36), `docs/api/integration-gaps.md`.
- **Severity**: Low
- **Blocking status**: Non-blocking
- **Safe frontend behavior**: Never infer or claim the specific cause of a 401 denial. Display a strictly neutral message and provide an explicit navigation action to `/auth/2fa` (holding credentials strictly in ephemeral in-memory state only during the presentation handoff, wiped immediately on completion, cancellation, back navigation, or component teardown, and never written to browser storage or URLs).
- **Recommended backend remediation**: If automatic 2FA step-up UX is desired in a future phase, introduce an explicit short-lived server-issued pre-auth challenge ticket only after verifying email confirmation and password while preserving anti-enumeration guarantees.
- **Current implementation status**: **Resolved** (`OC-FE-MASTER-003`, verified live against backend commit `9886bcd0f0fafb47a0913b8ca7a05c586634840e`). `POST /api/v1/auth/login` now returns HTTP `401` with `code: "auth.two_factor_required"` after valid primary credentials on 2FA-enabled accounts. `LoginPage` detects this exact code and navigates automatically to `/auth/2fa` using the existing in-memory login handoff (preserving remember-me, device label, invitation context, and safe return URL), supporting TOTP and recovery codes without interceptor refresh/expiration or browser storage persistence. `auth.denied` remains on `/auth/login` with localized feedback.

---

## BII-003 · Recent Books List Omits Cover Asset Identifier

- **Classification**: Missing backend capability
- **Affected frontend feature**: FE-009 Workspace Dashboard (`/app/home` — Recent Books preview)
- **Backend commit SHA**: `17991c3192276b26a006a90cf02048cd43e83631`
- **Endpoint**: `GET /api/v1/books`
- **Expected behavior**: Dashboard recent-book previews can display authorized cover thumbnails alongside book metadata in a single bounded list request.
- **Actual behavior**: `GET /api/v1/books` returns `BookInfo[]` containing `{ id, title, final, version, created, updated }`, omitting the book's `cover` photo UUID (which is only inside `BookView.design.cover` from per-book `GET /api/v1/books/{id}`).
- **Reproduction steps**:
  1. Seed or create a book with a cover asset.
  2. Call `GET /api/v1/books?offset=0`.
  3. Observe each array element contains no `cover` property.
- **Sanitized request and response evidence**:
  - `GET /api/v1/books?offset=0` -> `200 OK`: `[{"id":"<uuid>","title":"Fixture","final":false,"version":1,"created":"2026-12-25T16:00:00+00:00","updated":"2026-12-25T16:00:00+00:00"}]`
- **Relevant backend source / contract reference**: `src/OurChapter.Application/Books/Studio.cs` (`BookInfo` line 10, `List` lines 19–20).
- **Severity**: Low
- **Blocking status**: Non-blocking
- **Safe frontend behavior**: Render real editorial book summary cards using all returned `BookInfo` metadata (`title`, `final` draft/finalized status, `version`, `updated`/`created` instant in account time zone) without fabricating cover images or triggering N+1 `GET /api/v1/books/{id}` detail requests on dashboard load.
- **Recommended backend remediation**: Project a nullable authorized `coverId` onto `BookInfo` when book-library cards are implemented in Phase 03.
- **Current implementation status**: **Resolved** (`OC-FE-MASTER-003`, verified live against backend commit `9886bcd0f0fafb47a0913b8ca7a05c586634840e`). `GET /api/v1/books` now projects `coverMediaId: string | null` onto `BookInfo`. `WorkspaceDomain` and `DashboardPage` render real book covers via `oc-card[kind="book"]` and the authenticated `MediaDomain` preview loader with in-flight/cached deduplication, object URL cleanup, zero per-book detail calls, and the existing fallback design when `coverMediaId` is null or unavailable.

---

## BII-004 · Account Preferences Update Requires Full Payload Including Non-Blank Display Name

- **Classification**: Contract ambiguity / design constraint
- **Affected frontend feature**: FE-010 Profile Settings (`/app/settings/profile`), Header Language Switcher
- **Backend commit SHA**: `17991c3192276b26a006a90cf02048cd43e83631`
- **Endpoint**: `PUT /api/v1/account`
- **Expected behavior**: Updating a single preference (such as language or email notifications) should not accidentally reset unrelated preferences or fail solely because a newly registered account still has an empty initial `displayName`.
- **Actual behavior**: `Account.DisplayName` initializes to `""` on registration (`Identity.cs`), while `Accounts.Update` enforces `Rule.Text(p.DisplayName, 120)` (non-blank 1–120 chars) and replaces `DisplayName`, `Language`, `Zone`, `NotifyEmail`, and `Muted` together.
- **Reproduction steps**:
  1. Register, verify, and log in as a new user (`GET /api/v1/account` returns `"displayName":""`).
  2. Submit `PUT /api/v1/account` with `displayName: ""` and updated `language: "ar"`.
  3. Observe HTTP `400 Bad Request` (`code: "invalid"`).
- **Sanitized request and response evidence**:
  - `GET /api/v1/account` -> `{"id":"<uuid>","email":"USER@EXAMPLE.TEST","displayName":"","language":"en","zone":"UTC","notifyEmail":false,"twoFactor":false,"spaceId":null,"muted":[]}`
  - `PUT /api/v1/account` (with empty `displayName`) -> `400 Bad Request` `{"status":400,"title":"Invalid request","code":"invalid"}`
- **Relevant backend source / contract reference**: `src/OurChapter.Infrastructure/Persistence/Identity.cs` (line 6), `src/OurChapter.Infrastructure/Accounts/Sessions.cs` (`Update` lines 117–127).
- **Severity**: Low
- **Blocking status**: Non-blocking
- **Safe frontend behavior**: Use `mergePreferences(currentProfile, patch)` on `PUT /api/v1/account` to preserve existing `muted` channels and unrelated preferences, require a non-blank 1–120 character display name in Profile Settings with clear validation guidance, and keep the header language switcher instant/client-local per ADR 004 without silently issuing `PUT /api/v1/account`.
- **Recommended backend remediation**: Optionally allow `PATCH /api/v1/account` or seed a non-blank default display name if independent language persistence from the header is later desired.
- **Current implementation status**: Implemented with full preference preservation and clear validation.

---

## BII-005 · Security Actions Immediately Revoke Current Session Including One-Time Recovery Code Responses

- **Classification**: Contract design nuance
- **Affected frontend feature**: FE-011 Security Settings (`/app/settings/security`), FE-010 Profile Settings (email confirmation)
- **Backend commit SHA**: `17991c3192276b26a006a90cf02048cd43e83631`
- **Endpoint**: `POST /api/v1/account/enable`, `POST /api/v1/account/codes`, `POST /api/v1/account/disable`, `POST /api/v1/account/recover-factor`, `POST /api/v1/account/password`, `POST /api/v1/account/email/confirm`
- **Expected behavior**: Clients must display one-time recovery codes returned by `enable` / `codes` reliably without immediate background 401 errors from invalidated sessions.
- **Actual behavior**: `Accounts.Security` calls `EndSessions(user.Id)` for every action except `setup`, and `Accounts.Verify("change", ...)` also calls `EndSessions(user.Id)`. Therefore, any subsequent API call after HTTP 200 succeeds returns HTTP `401`.
- **Reproduction steps**:
  1. Complete `POST /api/v1/account/setup`, then call `POST /api/v1/account/enable` with valid password and TOTP.
  2. Observe HTTP `200 OK` returning 10 recovery codes, while an immediate `GET /api/v1/account/security` returns HTTP `401`.
- **Relevant backend source / contract reference**: `src/OurChapter.Infrastructure/Accounts/Sessions.cs` (`Security` line 198), `src/OurChapter.Infrastructure/Accounts/Accounts.cs` (`Verify` line 125).
- **Severity**: Low
- **Blocking status**: Non-blocking
- **Safe frontend behavior**: For `enable` and `codes`, present the returned 10 one-time recovery codes immediately with Copy and local `.txt` Download actions while suppressing follow-up API calls; on user confirmation ("I have saved my codes — Sign in again") or navigation away, wipe codes from memory, clear local session state (`clearForReauth`), broadcast cross-tab logout, and redirect to `/auth/login`. For `password`, `disable`, `recover-factor`, and `email/confirm`, clear local session immediately and redirect to `/auth/login` with a localized confirmation banner.
- **Recommended backend remediation**: None required; immediate session revocation on credential/factor change is a strong security posture once handled explicitly by the client.
- **Current implementation status**: Implemented and verified.

---

## BII-006 · Media Library Server-Side Querying & Deleted Media Recovery Metadata (Phase 02 / `OC-BE-006`)

- **Classification**: Missing backend capability (resolved in `OC-BE-006` on branch `codex/oc-be-006-media-integration-fixes`, commit `efae1ead4185ad02b094355b30946265b976e64c`)
- **Affected frontend feature**: Phase 02 Media Library & Media Management (`/app/media`, `MediaPickerDialogComponent`, `RecentlyDeletedPanelComponent`)
- **Endpoints**: `GET /api/v1/media`, `GET /api/v1/deleted`
- **Resolution**:
  - Extended `GET /api/v1/media` backward-compatibly with optional `limit`, `kind` (`photo`, `video`, `audio`, `voice`, `attachment`), `voice`, `scope`, `search`, `from`, `until`, and `sort` (`newest`, `oldest`, `captured-desc`, `captured-asc`, `size-desc`, `size-asc`, `duration-desc`) query parameters and projected existing `Asset.Created` onto `AssetInfo` (zero database migrations, single SQL query, tenant isolation preserved).
  - Extended `GET /api/v1/deleted` backward-compatibly with optional `kind` filter and projected `ProposedBy`, `Requester`, and LEFT JOIN deleted-media metadata (`Mime`, `MediaKind`, `Size`, `Voice`) onto `DeletedItem` (zero N+1 queries, zero migrations) so Recently Deleted distinguishes proposer vs approving partner and displays human-readable media context without exposing deleted bytes.
- **Preserved Phase 02 / Phase 03 boundaries**:
  - `POST /api/v1/media/grouping/preview` is integrated in Media Library for photo cluster preview; `POST /api/v1/media/grouping/accept` creates a full `Memory` (requiring title, date, categories, and primary photo) and is preserved as a typed `MediaDomain.prepareAcceptGrouping` boundary for the upcoming Memories module.
  - Standalone external media-link storage does not exist in the backend (`Memory.Links` belongs to Memories); `validateExternalMediaUrl` enforces HTTPS-only, no-userinfo, visible-player, and no-audio-extraction rules without inventing standalone link persistence.

---

## BII-007 · Phase 03 Categories, Memories, Tags & Recovery Contract Gaps (`OC-BE-008`)

- **Classification**: Confirmed backend contract & integration gaps (resolved on branch `codex/oc-be-008-integration-hosting-fixes`, commits `43a6611` and `55fda4e`)
- **Affected frontend features**: Categories (`/app/categories`), Memories (`/app/memories`, `/app/memories/new`, `/app/memories/:id`, `/app/memories/:id/edit`), Tags Manager, Dashboard, and Recently Deleted recovery
- **Endpoints added/extended**:
  - `GET /api/v1/categories` — projects aggregate `memoryCount` in one SQL `GROUP BY` query (zero N+1) and idempotently provisions default categories when a space has none.
  - `POST /api/v1/categories`, `PUT /api/v1/categories/{id}`, `POST /api/v1/categories/{id}/reset` — enforce normalized per-space duplicate category name rejection (`409 category.duplicate`) with bilingual messages.
  - `PUT /api/v1/categories/reorder` — atomic, optimistic-concurrency category ordering across all active space categories.
  - `GET /api/v1/categories/{id}/impact` — single-query deletion impact summary (`affectedMemories`, `exclusiveMemories`, `replacementRequired`) matching `Recovery.DeleteCore` semantics.
  - `GET /api/v1/memories` — projects batched `CategorySummary[]` onto `MemoryCard` (zero N+1, `AsNoTracking`) and supports normalized Arabic/English `Tag` matching.
  - `POST /api/v1/memories` — accepts optional `?operation=<uuid>` for idempotent retry after uncertain network failures (`409 operation.conflict` on payload mismatch).
  - `GET /api/v1/memories/{id}` — projects tenant-scoped `creatorName`, `lastEditorName`, `categorySummaries` (preserving hidden categories), and batched `extraMedia` (`AssetInfo[]`).
  - `GET /api/v1/deleted` — projects human-readable `title` and `memoryDate` via bounded PK queries so Recently Deleted for memories and categories never exposes raw UUIDs.
  - Zero database migrations required; all additions are backward-compatible.
