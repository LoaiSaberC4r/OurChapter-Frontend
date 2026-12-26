# Phase 04 delivery and verification

26 December 2026 · OC-FE-MASTER-006 · OC-BE-009

Review the backend branch `codex/oc-be-009-memory-experience` first, then the frontend branch `codex/oc-fe-master-006-memory-experience`. The [pin](../../contracts/baseline.json) is `ab526baba05c008aaee21a44eab2d3391e336dd8`. The branches are local. No push, merge, deployment or changes to Wasla.

## Phase 03 closure

* The [first failed run](https://github.com/LoaiSaberC4r/OurChapter/actions/runs/51963697306) and [repeat](https://github.com/LoaiSaberC4r/OurChapter/actions/runs/51966441060) reached PrivateLibraryWorkflow, CategoryFlow line 18. A local reproduction against the original source yielded one failure and seven passes. Repeated catalogue publications let a space receive defaults with overlapping normalized English or Arabic names. Reset then collided with another default. Both provisioning paths now choose defaults in deterministic ID order, excluding colliding aliases. Version checks and genuine name conflicts remain. Existing customized spaces are not rewritten.
* Automatic selection for a single photo is distinct from an explicit primary. Adding a second photo requires a deliberate choice. The choice survives additions and reordering while the selected asset remains present. Removing it with multiple photos remaining requires reselection. During live testing a toolbar button shifted the second test click back onto the first photo. The regression test now addresses the grid and verifies both selected photos.
* A create whose response is lost after commit retains one explicitly replayable ticket with the same operation and payload. Changes invalidate it. The live test verifies one resulting memory. The server regression and live category reset both passed. New Actions results require publishing the branches.

## Feature matrix

Statuses describe the stated scope. See [screens](../ui-ux/screen-inventory.md), [operations](../api/operation-coverage.csv) and [gaps](../api/integration-gaps.md) for remaining boundaries.

| Work | Status | Evidence and limits |
|---|---|---|
| 01 Category reset, primary and retry | Implemented and verified | CategoryFlow, LibraryFlow, composer and [live regressions](../../tests/live/phase03.live.spec.ts) |
| 02–03 Explorer and search | Implemented and verified | Gallery, date groups, category navigation, protected thumbnails, four views, combined filters, selection, scoped return state and bounded 96-card window. |
| 02–03 Durable deep links for private criteria | Incomplete | View, sort, page and favorite mode use URL state. Sensitive filters use up to 40 session-local handles. Reload or eviction reports expiry. Persisting raw search and place text in URLs would disclose private data. |
| 04 Automatic book | Implemented and verified | Chronological pages, cover, single page with adjacent fetch, controls, direction-aware keys, swipe and optional fullscreen. Live coverage exercised opening and keys. Physical touchscreen and device-specific playback remain untested. |
| 05–06 Favorites and conversation | Implemented and verified | Two browser contexts and server MemoryCollaborationFlow cover private isolation, shared propagation, owned edits, retained replies, redacted parent, replacement and removal of reactions. |
| 07 Realtime | Implemented and verified | Authenticated SignalR Long Polling. WatchSpace rechecks access and server-side cursors every four seconds. The client uses the unread count hint to refresh authorized data. Memory propagation verified with two partners. Reconnection and missed-version recovery verified on the existing resource subscription. |
| 08 Bulk operations | Implemented and verified | Versioned items, progress, cancel request, named outcomes and read-only resumption on in-app navigation. Live tag assignment and mixed stale/current deletion. A hard refresh loses a pending receipt. |
| 09 Activity | Implemented and verified | Scoped history, localized actor labels, incremental loading and refresh. Personal favorites excluded from shared history. |
| 10 Inbox and preferences | Implemented and verified | Recent list, count, filters, authorized targets, read actions, dismissal and saved preferences. Unsupported destinations fail closed. |
| 11 Browser push | Implemented but externally unverified | Public configuration, explicit permission, worker, registration and unsubscribe. No live VAPID provider, OS delivery or real email. After reload a browser subscription without a server receipt is revoked locally. Stale server records then depend on provider expiry. |
| 12–15 Journey, year and places | Implemented and verified | Scoped totals, configured occasions, today, year and month navigation, named places, manual coordinates and local map. Shared photo totals count only ready, undeleted shared assets. |
| 14 Every item at a grouped pin | Incomplete | A pin shows the count and opens one representative memory. Named places can open all entries matching a name. There is no separate exact-coordinate collection. |
| 16 Time capsules | Implemented and verified | Create, edit, protected photo preview, seal and early denial for partner and outsider. Controlled-clock server tests cover authorized opening across restart. The client does not prefetch sealed contents. |
| 16 Linked books | Implemented and verified | The read-only preview shows the authorized book title, dedication, chapter, text and representative photo per page, plus source links. Verified from an edited capsule with a text-only book and a separate outsider denial. Custom book authoring and canvas rendering are outside this phase. |
| 17 Recovery | Implemented and verified | Type filter, versioned requests, partner decisions and restore. Live rejection and recovery of a test copy plus existing media approvals. |
| 18 Dashboard | Implemented and verified | Workspace shortcuts, recent summaries and updates. Pending and available cues use bounded pages. |
| 19–23 Localization, lifecycle, contracts and performance | Implemented and verified | Direction checks after navigation, dictionaries, private teardown, authorization, server paging, budgets and published process measurements. |
| 24 Combined Windows package | Implemented and verified | Release publish, idempotent SQL, direct routes and configuration checks. |
| 24 Production readiness | Blocked by an identified external dependency | Untrusted local SQL certificate. No actual MonsterASP.NET or IIS run. |
| 25 Resource assessment | Implemented and verified | [Measurements and procedure](OC-FE-MASTER-006-resources.md) |
| 26–27 Exhaustive acceptance | Incomplete | External delivery, Docker-only tests, native interaction and the full cross-product of permission, device and reconnect states remain unverified. |

## Server and client integration

The three new operations under `/api/v1` are `PUT /interactions/{id}` for the author's versioned comment, `GET /journey/places` for paginated named groups or pins and `GET /notifications/push` for the public key or an unavailable state. Interaction create, list and delete expose versioned reactions, author, edit state and optional deletion versions. Memory writes accept paired coordinates. Gallery, detail and automatic reading project batched engagement with viewer-scoped private state. Book cards include descriptions, links and media references. Journey totals, shared activity, notice resolution, recovery versions and capsule metadata and paging use server-authorized projections.

The client uses command keys where supported and requires explicit resolution after conflicts. Lifecycle teardown cancels requests and clears scoped state, media handles and subscription references. The worker handles generic push and click events only. It caches no responses. The [local map](../../public/licenses/natural-earth.txt) needs no third-party service or location permission. See [session lifecycle](../security/session-and-data-lifecycle.md).

Take a tested backup before applying the published `migrate-ourchapter.sql` to an approved target, before starting the new API. Migration `20261226153841_MemoryCollaboration` adds nullable coordinates, nullable edit time and interaction version default 1. It keeps the latest legacy reaction per space, target and user with deterministic ID tie-breaking, then strengthens the unique filtered index. **A down migration cannot restore discarded duplicate reactions.** The [upgrade harness](../../tests/fixtures/upgrade.ps1) tested the preceding schema, retained latest choices and comment and verified a safe second run.

## Verification

| Check | Result |
|---|---|
| Installs and audits | Node 24.24.0 and npm 11.21.3. Root and generator clean installs completed. Both audits found zero vulnerabilities. |
| Contracts and source | 209 operations and 125 schemas. Regeneration from the committed API snapshot, contract check, formatting, lint, architecture, localization and 14 repository tests passed. |
| Frontend | `npm run verify` passed 96 unit tests across 20 files and 46 browser tests including Firefox and WebKit smoke. No unexpected requests in the production smoke test. The linked-book addition followed that full run. After the addition, contract generation and checking, formatting, lint, architecture, localization, the production build and smoke, and both targeted accessibility and reflow tests across nine states passed. The entire browser and unit suites were not repeated for this last change. |
| Server | Release restore and build passed. Full run passed 8 application, 9 architecture, 16 domain and 105 integration tests with 10 optional skips. Seven more optional cases passed together. HEIC failed on the legacy executable and passed on isolated FFmpeg 9.1. Distinct total 146 passed of 148. |
| Remaining server skips | ComposeHostsUseDisposableSql and BackupRestoresAnIsolatedRecoveryBoundary require the unavailable Docker environment. |
| Live | 19 distinct passes in isolated cohorts on the pinned server. Six auth and media, eight memory, studio and transport, four Phase 04 workflows and one additional Release workload. The four Phase 04 workflows passed again after adding the book link. The workload used the same backend binaries before that final preview addition. |

The instrumented runs showed cancelled reads and middleware exception diagnostics on rapid navigation. No completed 5xx responses were recorded by the end-of-request sampler. The uninstrumented linked-book rerun also logged two GET exceptions while its four browser tests passed. The logs do not correlate individual requests, so the cause of every diagnostic remains unconfirmed. See the [measurement report](OC-FE-MASTER-006-resources.md).

The earlier combined live attempt produced 13 passes and five failures in 18 tests. It exposed a selection issue, a workload navigation timeout and three subsequent sign-in denials. Reruns used independent databases, normal server rate limits and a quiet interval before the workload. A later regression cohort passed seven of eight when the Windows resource sampler blocked a write to the stage file. The sampler now allows concurrent reads and writes. All eight passed on rerun. An interrupted test fixture was verified to contain only migration records and two seed catalogue rows, then removed. The mixed-result test raised the distinct total to 19. No real mail, accounts or media were used.

See [live tests](../../tests/live/phase04.live.spec.ts), [browser checks](../../tests/e2e/phase03.spec.ts) and [reproduction steps](OC-FE-MASTER-006-resources.md). The responsive checks use 1366 and 390 pixels plus 320 pixels at 125% root type. Only the synthetic suite produced retained screenshots. See [reader](../ui-ux/screenshots/phase04-reader-en-1366.png), [map](../ui-ux/screenshots/phase04-map-ar-390.png) and [recovery](../ui-ux/screenshots/phase04-recovery-en-320.png). The full-page captures show sticky navigation at its first viewport position.

## Hosting

The final production browser output comprised 112 files, 2,157,553 bytes total, with a 331,236-byte initial bundle and 101,951 bytes gzipped. Publishing created a framework-dependent win-x64 API with the SPA under wwwroot and a separate idempotent migration script. The script checked artifact hygiene and IIS configuration. The Release API started on local Kestrel under Development configuration. Readiness, external settings and environment precedence, embedded jobs, protected API denial, CSP, twelve direct SPA links, worker JavaScript and missing-script handling passed. Browser workflows use the preview proxy. Static routing probes use the published host. All four server assemblies and the SQL script match the measured package byte for byte.

Production startup failed in the published host at SQL authentication. An independent encrypted sqlcmd probe returned exit 1 with an untrusted certificate chain. Mandatory encryption and certificate validation remain enabled. The local Data Protection certificate serves a separate purpose. Storage protection and backup settings in the isolated harness are simulated. Provider operation remains unverified.

Follow the backend runbook `docs/deployment/monsterasp-premium-single.md`. Verify the .NET 10 Hosting Bundle, IIS in-process ANCM v2, AlwaysRunning and preload, idle and recycle policy, HTTPS and trusted database hostname and certificate. Set private external configuration via OURCHAPTER_CONFIG_FILE and environment overrides. Provide signing credentials, persistent encrypted storage, an encrypted Data Protection key ring, backups and restricted filesystem permissions outside the site. Check FFmpeg, FFprobe and Chromium execution, CPU and child-process quotas, temporary space, provider upload limits against the 512 MiB IIS ceiling, byte ranges, SignalR timeouts, CSP, push keys, outbound HTTPS and SMTP. Retain the embedded worker with the configurable LowResource profile. No deployment took place.
