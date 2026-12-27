# Phase 04.1 integration and release checks

This ledger updates the [Phase 04 matrix](OC-FE-MASTER-006.md). See [resources](OC-MASTER-007-resources.md), [print fidelity](OC-MASTER-007-pdf-quality.md), the [contract pin](../../contracts/baseline.json) and [operation coverage](../api/operation-coverage.csv). The owner authorized work in the two repositories. No publication or remote changes.

## Integration matrix

| Screen or boundary | Behavior under review | Evidence scope |
| --- | --- | --- |
| Gallery, timeline, categories, advanced search, favorites, automatic book | Body-only criteria, account and space checks, opaque references with absolute 30-minute lifetime, page and offset restoration. An expired reference shows a reset action. | Explorer API isolation, Angular hard reload, live multi-filter navigation and keyboard reading. Entries can expire on process recycle or cache pressure. |
| Comments, replies, reactions, notifications and preferences | Re-fetch on authorized change, private favorites, localized display, inbox independent of push. | Partner browser collaboration, notification target denial, preferences. |
| Smart memories, review, journey statistics, places and local map | Named places retain text search. Exact coordinates select server-paged groups with an authorized anchor, 50 members per page. Selection and viewport return in memory. | Nearby and unnamed places, deletion and outsider tests. Two-entry browser return. No external map. |
| Bulk and unified recovery | Active requester jobs first, then seven days of outcomes. Restore jobs have their own list. Poll every two seconds for at most 90 requests. Read terminal items without replay. | SQL item outcomes and isolation, reload and restart. Explicit retry remains available after a polling limit. |
| Capsules, linked preview, dashboard | Civil dates and zone remain authoritative. Locked attachments require authorized readers. Linked-book scope remains a preview. | Locked and sealed states, linked book, dashboard, synthetic accessibility layouts. |
| Workspace and data lifecycle | Bind every four seconds. Four cursors share one SQL projection. Coalesce refreshes while an authorized read is active. Header-authenticated negotiated Long Polling. | Browser reconnect, navigation, partner events and session tests. |
| Push | Reconcile on authenticated entry and focus. Refresh owned keys, refuse foreign registration and withdraw on permission loss. Delivery checks the live bound session. | Controlled browser and provider doubles only. Real HTTPS, device enrollment, VAPID delivery and expiration still need authorized infrastructure. |

## Incident diagnosis

Rapid navigation reproduced an EF execution-strategy exception wrapping SQL error 3980, state 1, severity 16. HTTP diagnostics recorded a disconnected GET ending at 499 before headers. [SQL Server describes 3980](https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/database-engine-events-and-errors-3000-to-3999?view=sql-server-ver17) as an aborted batch with more than one possible cause. The stats handler awaits its queries sequentially. A separately cancelled SQL delay produced 0/0/11. The handler requires an aborted GET and one of those signatures, retains an informational event, skips a new response, and preserves logging and failure behavior for unrelated errors. A started response propagates unexpected failures. The independently observed SQL grant timeout during baseline setup is documented in the resource report.

## Verification

Windows 10 x64, .NET SDK 10.0.401, Node 24.24.0 and npm 11.21.3. Both merged base workflows were green when reviewed. The local branches have no hosted run. No Docker CLI or private SQL exchange mount was available.

| Check | Result |
| --- | --- |
| Server | Restore and Release build passed with zero warnings or errors. The full run passed 8 application, 9 architecture, 16 domain and 121 integration tests. One format fixture setup failed and two cases skipped. The unchanged format test then passed in isolation with 15 formats including HEIC. Distinct outcome 155 passed, 0 outstanding test failures and 2 skipped. The strict four-TRX gate rejected the incomplete full run. |
| Backend caveats | The browser benchmark added a second MP4 to a fixture directory that expects one per format. Keep the sets separate. Compose host and isolated SQL backup recovery remain unverified. No assertions were removed. |
| Client | Clean install including generator. Both audits reported zero vulnerabilities. Contract regeneration and verification, strict compilation, formatting, lint, architecture and locale checks passed. Final `npm run verify` passed 14 repository tests, 103 unit tests in 21 files, production build and smoke, and 47 browser tests including Firefox and WebKit smoke. |
| Browser correction | The first run found a tab reset after tag rename. Refreshing the list in place preserved Tags and Recently deleted. The full rerun passed. The Phase 04 accessibility cohort produced 54 local synthetic captures in English and Arabic at 320, 390 and 1366 pixels. Inspected the narrow RTL group with both cards and the English mobile timeline. No live screenshots or protected test output were committed. |
| Contracts | Backend `7e24d9e0130acf6e3a8b7365330897ce15516d88`, 216 REST operations and 129 schemas. The final test host emitted the same OpenAPI as the reviewed generator input. No generated client edits. |

## Live browser results

All **20 distinct cases passed across isolated runs**, including the extended Release workload. Zero remaining failures or skips in this set. No single combined green live run. Each run used disposable identities, its own SQL database, a published Release API in Development and the Angular proof host. The published site independently served twelve deep links and passed service worker, missing script and protected API probes.

| Run | Passed | Failed | Evidence |
| --- | ---: | ---: | --- |
| Phase 04 | 4 | 1 | Refresh and navigation, partners, map, capsules, mixed bulk and recovery passed. The harness read job history and a receipt after restart. Reconnect hit the request limit. |
| Phase 03, Studio and transport | 4 | 4 | All Phase 03 cases and two-tab editing passed. Studio print and transport hit the request limit. |
| Auth, media and Phase 01 | 6 | 0 | Authentication, recovery, security, settings, ownership and media. |
| Reconnect, transport and Studio retry | 4 | 1 | All three transport cases and interrupted negotiation passed. Studio save returned 500. |
| Studio alone | 0 | 1 | Book creation returned 500. |
| Extended workload | 1 | 0 | Standard print, concurrent album, five further exports, larger album, authenticated restart and byte checks. |
| Studio final isolated run | 1 | 0 | Schema, QR, browser and exported proof, immutable revision, cross-space denial and revocation. Restart also passed. |

The first two runs recorded 12 and 24 HTTP 429 responses respectively. The two 500 responses were SQL write timeouts during local memory pressure. See [SQL diagnostics](OC-MASTER-007-resources.md#latency-and-sql-pressure). The final Studio run had no 429 or 5xx responses. No authentication, rate limit, SQL timeout or test assertion was relaxed.

## Packaging and external checks

A clean framework-dependent win-x64 package passed the publish script, in-process IIS configuration and artifact exclusions. All 112 files in packaged wwwroot matched the verified Angular production build. The API binary used for strict startup matched the final binary. No new migration. The idempotent SQL script upgraded a disposable prior schema twice and retained the expected reaction and comment data. Apply reviewed migrations separately, before users can reach the site.

**Production startup is blocked.** The local published host rejected the missing encrypted volume confirmation. A separate encrypted connection to local SQL Express failed certificate-chain validation. The earlier fixture asserted encryption without evidence. It no longer does. No changes to machine trust or production TLS, hostname or at-rest requirements. The Release browser runs use loopback Kestrel in Development with the embedded LowResource worker, an external file and environment overrides, disposable keys and SQL, SPA deep links, CSP, worker script and protected route checks.

Require host confirmation of volume and database encryption, verifiable SQL certificate chain and matching DNS name, protected persistent keys and storage ACLs, HTTPS and proxy behavior, .NET 10 IIS support, AlwaysRunning and recycle policy, sandboxed browser and FFmpeg execution, child-process accounting and scratch quotas. Verify hosted health, live reconnect, provider delivery, backup restoration and paper output independently before rollout. Review the backend first, then the pinned frontend.
