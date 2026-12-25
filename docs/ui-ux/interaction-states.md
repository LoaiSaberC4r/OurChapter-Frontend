# Interaction and layout states

This is the behavior specification for the [screen inventory](screen-inventory.md). Join by S number for actions, grants, validation, operation, phase, DS group and journey test. Only the public routes, generic controls, shell harnesses and identified development proofs are executable in this phase. The product scenarios below are future acceptance tests.

## Every screen · UX-T14

Begin unknown. Public routes render no personalized content. A protected navigation shows a neutral busy region until account, session, space, grant and resource are confirmed. A successful empty result may show an appropriate creation action only where registered. An unconfirmed result is never empty. On background reload preserve visible content only within the still-authorized scope. On context change clear it immediately. 403, 404, revoked, restricted or unavailable targets lead to a neutral state without names, counts, thumbnails, cache reads or existence cues. Reauthenticate on expired credentials, return only to a safe local path after authorization. Offline offers a bounded manual read retry. Do not queue private mutations.

Indicate progress in place, disable duplicate submission and announce status once. Associate field errors and summaries, focus the first invalid field and retain permitted values. Hide secret fields and never repeat submitted proofs in messages. 409 fetches current state for explicit comparison. 413 identifies the actual limit. 429 respects server delay. A pending receipt shows its status until terminal, including partial and cancel-requested. Abandoning the screen cancels subscriptions. Confirm destructive actions with a clear target, safe initial focus, Escape cancellation and return to the initiating control. Recheck the target and version immediately before sending.

English reads left-to-right and Arabic right-to-left. Switch without losing the current route, focused input or edits. Mirror directional chrome only. Preserve isolated user text and identifiers, native input semantics, unmirrored art, Gregorian dates and account-zone instants. A caption or status must not depend on color. Use a logical tab sequence, visible outlines, a skip link, named controls, live regions and reduced motion. Keep one navigation variant focusable at a time. Restore focus to the opener or page heading after transition. Keyboard, touch and pointer actions must have equivalent outcomes.

| Layout | Desktop at 1024 and above | Tablet 640–1023 | Phone below 640 |
|---|---|---|---|
| Public | Wordmark, language and editorial composition | Maintain reading order as artwork wraps | Compact header and vertical reading flow |
| Auth | Centered labeled form with supplementary panel | Preserve field width and scroll | One column, no hidden submit under keyboard |
| Workspace | Sidebar, couple context, top actions and photo grid | Collapsible navigation, fewer columns | One or two columns, bottom destinations when implemented, More drawer |
| Studio | Main sheet, rail and inspector, expand at 1440 | Collapse panels, reserve pan area | Properties sheet, numeric alternatives, no body pan |
| Reader | Centered page or spread, exit and edition controls | Adapt to single page | One sheet, swipe and explicit buttons |
| Admin | Grant-filtered operations, contained table | Drawer and contained scroll | Single operation, labeled rows and local table scrolling |

## Screen-specific outcomes

| Scope and journeys | State transitions and special checks |
|---|---|
| S01–02 · UX-T14 | No account read. Use local bilingual config recovery and reload on retry. Unknown routes offer home without echoing the URL. |
| S03–06 · UX-T01, T12 | Registration and reset requests return generic acknowledgment. Confirm the current proof once, show expiry and request another. Accept an optional factor without diagnosing a generic denial. Clear passwords and recovery inputs on departure. |
| S07–09 · UX-T01 | Resolve verified unpaired before creation. Keep the staged photo pending until ready. Require the selected defaults. A pending founder can use supported resources without inventing an invitation read. Wrong email, stale token, paired or full destination cannot accept. Resend replaces prior proof. Show absent dates and empty feeds honestly. |
| S10, S13 · UX-T04 | Reset cursor on view, sort, category or search change. Empty search offers clear filters. Hidden categories keep associations. Confirm reset or replacement, then refetch after a stale position. Changing view never duplicates a memory. |
| S11–12 · UX-T02 | Explicit primary stays fixed on reorder. Metadata requires confirmation. Preserve allowed local input during a version review. Separate removal from an association, ordinary deletion and irreversible privacy withdrawal. Hide another member's private favorite. Stop the lightbox on departure. |
| S14 · UX-T03 | Validate per-file scope and limits. Distinguish paused, in-flight bytes, confirmed offset, processing, retryable, cancelled and ready. Reconcile uncertainty before resuming. Never reinterpret rejection as a duplicate success. Reject invalid ranges. Revoke URLs on denial. |
| S15–16 · UX-T05 | Show automatic and custom books independently. Handle zero eligible sources and expired proposals. New generation requires fresh choices. Explicitly accept a proposal and separately preview any refresh. Never overwrite customized pages implicitly. |
| S17, S26 · UX-T06 | Show unsaved, saving, saved, failed, conflicting and denied. Retain allowed work in memory for explicit review. Reconnect from committed version. Undo/redo only an eligible author's head. Finalized is immutable until versioned reopen. A format change needs the matching preview with unchanged pages. Historical data always uses current authorization. |
| S18 · UX-T08 | Announce page and edition without announcing each frame. Playback begins by gesture. Suspend active backing audio for page audio, resume only when still eligible. Stop on page exit, close or denial. Keep external video visible. Missing allowed media gets a neutral placeholder. |
| S19–21 · UX-T07, T13 | Check paper, orientation, chosen revision, missing assets and QR margin in preview. Show processing until ready. Never infer validity from a previously downloaded file. Re-resolve access on every scan and handle expired, revoked or denied output uniformly. |
| S22 · UX-T09 | Draft is author-only. Confirm recipient and offset instant before permanent seal. A countdown is advisory. Do not download contents, metadata previews or media until a successful authorized open. |
| S23 · UX-T14 | Empty year, unknown anniversary and absent location stay distinct. Use text only for recorded places. No external map, geocoder or inferred coordinates. |
| S24 · UX-T10 | Deduplicate hints and refetch unread count. Respect individual preferences and essential events. Resolve the current target before following it. Muted or staged delivery never implies an observed receipt. |
| S25, S30 · UX-T11 | Restore within eligibility. Review replacement, dependency and expiry. Early purge needs distinct approvals against the current deletion version. Account deletion and eligible individual withdrawal are independent. Drop access immediately on restriction, including snapshots and old exports. |
| S27–29 · UX-T01, T12, T14 | Preserve all current preferences on account change. Confirm email separately. Show recovery material once and revoke stale devices. Protect credential challenges. Both partners retain equal rights. No replacement or split action. |
| S31 · UX-T13 | Inspect scope and preview. Confirm only version-matched selected mappings. Review partial results per item. Cancellation does not roll back committed records. Retry only where supported and reverse only eligible unchanged creations. |
| S32 · UX-T12 | Check the precise server grant each time. Disallow unsupported and write-only preflight. Disable actions on stale reads. No impersonation, private preview, raw log stream or operator bypass. |

UX-T15 requires independent TLS, provider, custody, backup, device, load and physical print evidence. See [gaps](../api/integration-gaps.md) and [the verification report](../verification/OC-FE-MASTER-001.md) for the current boundary.
