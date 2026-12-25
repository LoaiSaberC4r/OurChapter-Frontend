# OC-FE-MASTER-001 · Implementation and review record

**Status on 2026-12-25 — BLOCKED / INCOMPLETE.** The approved frontend foundation is implemented locally on codex/oc-fe-master-001. Verified browser and live evidence is below. The missing original visual reference and unavailable upstream SQL container environment prevent unconditional sign-off. The project has no configured remote. No deployment, push, pull request or merge was performed.

## Change summary for review

The new repository contains 252 files, including 102 source files, 16 test and fixture files, both locks, generated contracts, 48 synthetic PNGs and the review documentation. The initial commit is the entire diff. Generated schema and dependency locks contribute most of the lines. No existing frontend history was replaced.

The independent Angular SPA supplies a bilingual public entry and safe fallback, a reusable design system, six responsive shells, a generated API surface and private-session infrastructure. The catalog, transport, collaborative editor and playback demonstrations are development-only. Production has no sign-in simulation or fabricated private destinations. Original backend and Wasla trees stayed clean on master. See the [baseline and source fingerprints](../baseline.md).

| Input | Verified value |
|---|---|
| OurChapter master | 17991c3192276b26a006a90cf02048cd43e83631 |
| Wasla master reviewed remotely | 81cd9a876fd4e7d3e88901dea630562b2f900626 |
| Canonical OpenAPI SHA-256 | 24deeccdb5efc4d7c8f35b6283f95b0c15e33f8ae5d6727206d33fbe22761803 |
| Inventory | 178 paths, 203 unique REST operations, 115 schemas, 196 protected and 7 anonymous. SignalR is separate. |
| Fresh server comparison | The disposable API export differed only in the host URL in servers metadata. No operation, parameter or schema difference. The frontend uses runtime configuration. |

## Delivery and traceability

The [requirements index](requirement-index.csv) preserves 177 REQ identifiers and their RULE references from the pinned backend traceability matrix. Screen and journey links in that index are at module level. They do not indicate completion of the later business features. The [operation ledger](../api/operation-coverage.csv) has one row per method and path, with transport, principal, request, status, consumer, phase, command and test mapping. The [screen map](../ui-ux/screen-inventory.md) joins S01–S32 to all 22 modules and the [state map](../ui-ux/interaction-states.md) covers UX-T01 through UX-T15.

| Package | Implementation and primary checks | Applicable source scope and acceptance |
|---|---|---|
| WP-00 | [Baseline](../baseline.md), source pins, [gaps](../api/integration-gaps.md), reviewed operations and source matrix | BR-01 through BR-15, D16–D27, AC-01, AC-10 |
| WP-01 | [Build](../../angular.json), [CI](../../.github/workflows/frontend-ci.yml), [config](../../src/app/core/config), compiler and template checks, [public tests](../../tests/e2e/public.spec.ts) | NFR-11, NFR-12, AC-02, AC-03 |
| WP-02 | [Generator](../../scripts/contracts.mjs), [HTTP](../../src/app/core/http), [commands, jobs and pagination](../../src/app/core/operations), contract and controller tests | NFR-03, NFR-04, NFR-06, NFR-09, NFR-15, AC-04, AC-05 |
| WP-03 | [Account, refresh and guards](../../src/app/core/auth), [tab races](../../tests/e2e/cooperation.spec.ts), [live login](../../tests/live/auth.spec.ts) | BR-01, BR-03, BR-04, BR-13, REQ-M01-001, REQ-M01-003, REQ-M19-001, RULE-M19-001, NFR-01, NFR-02, AC-06, AC-15 |
| WP-04 | [I18n and date logic](../../src/app/core/i18n), [locale check](../../scripts/i18n.mjs), public switching and fallback tests | BR-14, REQ-M22-001, RULE-M22-001, NFR-13, AC-07 |
| WP-05 | [DS-01–15 map](../ui-ux/design-system.md), [components](../../src/app/shared), [interaction tests](../../tests/e2e/catalog.spec.ts) | BR-05, BR-06, BR-14, NFR-12, AC-08 |
| WP-06 | [Shell projection](../../src/app/layouts), route and state maps, [responsive checks](../../tests/e2e/shells.spec.ts) | BR-01 through BR-15 at design level, NFR-12, NFR-13, AC-09, AC-10 |
| WP-07 | [Upload and playback](../../src/app/core/media-transport), [wire proof](../../tests/e2e/upload-wire.spec.ts), [live transport](../../tests/live/transport.spec.ts) | BR-15, REQ-M06-002, RULE-M06-002, REQ-M06-006, NFR-05, AC-11 |
| WP-08 | [Realtime](../../src/app/core/realtime), [hub fixture](../../tests/e2e/studio-connection.spec.ts), [live partners](../../tests/live/studio.live.spec.ts) | BR-07–09, REQ-M09-006, RULE-M09-006, NFR-07, AC-12 |
| WP-09 | [Studio](../../src/dev/studio), [geometry, playback and editor measurements](../pocs/studio.md) | BR-07–09, BR-11, BR-12, BR-15, REQ-M09-001, REQ-M10-005, REQ-M12-003 through REQ-M12-007, REQ-M13-001, NFR-08, AC-13, AC-14 |
| WP-10 | [Runbook](../../README.md), [contributor rules](../../AGENTS.md), [architecture](../architecture.md), [security](../security/session-and-data-lifecycle.md), this record | NFR-10, NFR-11, NFR-14, AC-15–18 |

## Actual verification

All npm commands use Node 24.24.0 and npm 11.21.3 on Windows x64. An isolated local Node installation was used because the computer's pre-existing Node is older. Commands were run individually to retain per-gate outcomes. Hosted GitHub Actions has not run for this unpublished repository.

| Command | Exit | Observation |
|---|---:|---|
| `npm ci --prefer-offline` in a fresh source copy | 0 | Added 440 packages plus 33 in the isolated generator project. Both lockfiles installed. |
| `npm run check:toolchain`, `npm run contracts:generate`, `npm run contracts:check` | 0 each | Pinned versions and deterministic generated types and ledger. Temporary negative drift exercise included. |
| `node scripts/contracts.mjs --compare PATH_TO_REGENERATED_JSON` | 0 | Disposable Kestrel export semantically equivalent. The upstream OC_OPENAPI test-host path is separately blocked by Docker. |
| `npm run format:check`, `npm run lint`, `npm run check:architecture`, `npm run check:i18n` | 0 each | Strict checks. Empty message exception list. |
| `npm run test:checks` | 0 | 14 passed, 0 failed, 0 skipped, including tampered generation, dependencies, cycles, translation parity and template bindings. |
| `npm run test:unit` | 0 | 60 passed across 11 files, 0 failed and 0 skipped. Includes admin URL trees, a late grant after logout and non-replayable write denial. The earlier clean copy passed 57 tests before these three additional guard cases. |
| `npm run build:prod`, `npm run build:preview` | 0 each | Optimized production and development-only preview compiled. Production initial JS and CSS totaled 278,198 bytes raw and 87,154 bytes gzip. Non-code assets including license notices totaled 379,260 bytes. Full browser directory 686,312 bytes in 32 files. |
| `npm run test:production` | 0 | Actual optimized bytes, intercepted HTTPS origin. Public entry and Arabic switch passed. Five private and dev paths returned neutral recovery. No proof global, unauthorized requests or private storage. No deployed server involved. |
| `npm run test:e2e` | 0 | Final run 27 passed, 0 failed, 0 skipped in 2.1 minutes. Chromium ran 23 cases, Firefox and WebKit ran 2 smoke cases each. The five axe cases are included in this total. The earlier run exited 1 with 26 passes and one timing failure corrected below. |
| `npm run test:accessibility` | 0 | 5 tests passed, 0 failed or skipped. 20 axe analyses covering the public page, component catalog, auth, workspace, reader, Studio and operator shells and neutral recovery across en and ar. Automated WCAG tags through 2.2 AA returned no violations in those states. |
| `npm run screenshots:zoom` | 0 | [18 of 18 native Chromium checks](../ui-ux/screenshots/browser-zoom.csv) confirmed 2× browser zoom, 720 CSS pixels at a 1440-pixel viewport and no document overflow. A disposable profile and local extension used the browser tabs zoom API. See the [English entry](../ui-ux/screenshots/zoom-en-landing.png) and [Arabic workspace](../ui-ux/screenshots/zoom-ar-workspace.png). |
| `npm audit`, `npm audit --prefix scripts/generator` | 0 each | Zero reported vulnerabilities. npm reported a deprecated dts-resolver transitive package and advisory install-script notices for watcher, esbuild, lmdb and msgpackr-extract. No force upgrades or audit bypass. |
| `npm run screenshots` | 0 | 126 of 126 reflow observations with zero document overflow. [Manifest](../ui-ux/screenshots/manifest.csv) includes untracked local captures and 42 retained PNGs. The 720 × 450 rows simulate the CSS space available after zoom. |
| `dotnet restore OurChapter.sln`, `dotnet build OurChapter.sln -c Release --no-restore` | 0 each | Disposable clean checkout on .NET SDK 10.0.401. Release build with 0 warnings and 0 errors. The inherited Platform override was cleared in the shell only. |
| `dotnet test OurChapter.sln -c Release --no-build --logger trx --results-directory PATH_TO_TRX` | 1 | 42 passed, 93 failed, 1 skipped of 136. Domain 16, application 8, architecture 9 and integration 9 passed. The 93 failures all occurred constructing SqlFixture for Testcontainers. BidiPrintExperiment skipped. Previous published 136/136 is historical. |
| `./scripts/live.ps1 -BackendCheckout PATH_TO_DISPOSABLE_CLONE` with OC_MEDIA_WORKER_READY=1 | 0 | Final complete run 6 passed, 0 failed, 0 skipped in 37.5 seconds. Real Kestrel, SQL Express, offline outbox, job pump, updated ClamAV and FFmpeg. A separate transport-only run passed all 3. |

The shell and catalog tests use synthetic examples. Browser checks cover keyboard and touch alternatives, consent to local playback, modal cancellation and focus, history, user input, secure media, same-session coordination and two independent partner contexts. A rerun of the enlarged suite exposed a test timing issue. The simulated mouse could target the photo before the post-pinch reset had updated the page. The test now waits for the initial sheet width, restores normal pointer input and waits for the selected text element to move. `playwright test studio.spec.ts --grep "pinch and drag" --repeat-each=5 --project=chromium` exited 0 with 5 of 5 passes.

### Live and deterministic evidence

The [disposable harness](../../tests/fixtures/backend/Program.cs) creates new credentials and resources and drops its private database after the suite. No SMTP or production access. The [proof record](../pocs/studio.md) includes non-sensitive disposable IDs, network observations, performance, QR revocation and visual comparison. The [transport record](../api/transport.md) distinguishes the real PNG, range and chunk tests from the synthetic MP3 and uncertain-response fixtures. No captured tokens, protected URLs, PDF files or user content are checked in.

Early runs exposed a missing browser-computed header at the interception layer and an error-body budget smaller than a Problem Details response. A raw loopback receiver now verifies actual wire lengths and error handling permits a separate bounded error body. Earlier attempts also returned a backend DbUpdateException with HTTP 500 at POST books during concurrent local workloads. Causes beyond that exception class were not established. No server code or error handling was weakened. A fresh full disposable run then passed. Reproduce in isolation and investigate database diagnostics with the backend owner if it recurs.

After testing, the local SQL Express catalog contained zero databases matching the reserved fixture prefix. A fresh Docker version probe still exited 1 with HTTP 500 on the Linux engine pipe. The temporary antivirus daemon was stopped.

The loopback preview returned CSP with same-origin scripts and connections, no objects or framing, no-store, no-referrer and nosniff. Its inline style allowance is documented in the security review. Staged paths were checked for secrets, private exports, logs, local keys and temporary data. A scan for common credential signatures in new application source returned zero matches. All local Markdown links resolved. No production server headers or hosted CI run are inferred from these checks.

### Visual review

Representative full-size captures were inspected for legibility, visual hierarchy, focus, orientation and clipping. Check the [English cover](../ui-ux/screenshots/landing-en-1440-100.png), [Arabic phone](../ui-ux/screenshots/landing-ar-390-100.png), [desktop catalog](../ui-ux/screenshots/catalog-en-1440-100.png), [Arabic catalog](../ui-ux/screenshots/catalog-ar-768-100.png), [auth](../ui-ux/screenshots/auth-en-390-100.png), [workspace](../ui-ux/screenshots/workspace-ar-1440-100.png), [Studio](../ui-ux/screenshots/studio-en-768-100.png), [reader](../ui-ux/screenshots/reader-ar-390-100.png), [admin](../ui-ux/screenshots/admin-ar-390-100.png) and [editor](../ui-ux/screenshots/editor-ar-390-100.png). No claim of exact prototype comparison, complete assistive technology certification or real-device validation is made.

## Acceptance matrix

| Criterion | Status | Evidence or remaining gate |
|---|---|---|
| AC-01 | BLOCKED | Owner-designated sibling Git root, hashes and unmodified reference checkouts verified. Original HTML and source planning files unavailable for independent comparison. |
| AC-02 | PASS | Clean install, both builds, strict compilation, config rejection and recovery, production route check. |
| AC-03 | PASS | Compiler-based resolver, generated pins, boundary checks and adversarial fixtures. |
| AC-04 | PASS | 203 operations matched exactly, regenerated types, local integrity and independent live schema comparison. |
| AC-05 | PASS | HTTP and operation tests cover explicit response shapes, errors, cancellation, replay, partial jobs and paging. |
| AC-06 | PASS | Deterministic tab races and orphan behavior, guard checks and live login, rotation, revalidation and logout. |
| AC-07 | PASS | Equal dictionaries, plural and date tests, title, persistence and direction switching, screenshots. |
| AC-08 | PASS | DS-01–15 checklist, working catalog, form, overlay, focus, status and navigation tests. |
| AC-09 | PASS | Six shells, public and fallback behavior, 126 viewport cases and 18 native zoom observations. |
| AC-10 | PASS | Screen inventory, interaction rules, complete method map, module index and UX-G01–08. These specify future journeys. |
| AC-11 | PASS | Actual scan and derivative, cross-space denial, acknowledged resume/cancel, wire lengths, bounded audio and cleanup proof. |
| AC-12 | PASS | Two authenticated contexts, header-only negotiation and LongPolling, conflict, explicit reconciliation and recovery. |
| AC-13 | PASS | Schema, dense-sheet benchmark, geometry, keyboard and pinch tests and measured browser comparisons. |
| AC-14 | PASS | Serialized save, uncertain replay and conflict tests, actual revision-1 A4 PDF, protected QR, revocation and playback checks. Paper is separate. |
| AC-15 | PASS | Context cleanup, late response and closed operator checks, storage and origin review, built-route and asset checks. |
| AC-16 | BLOCKED | Frontend checks and six disposable tests passed. The independent upstream suite still needs its Docker-backed fixture on a working host. |
| AC-17 | PASS | README, contributor instructions, decisions, architecture, contract, UX and review records. |
| AC-18 | PASS | This report separates delivered code, development proofs, missing inputs, upstream tests and future release work. |

## Decisions, residual risks and owners

The [decision index](../architecture.md) links stack and Wasla adoption, separate generator compiler, ephemeral sessions, localization, design system, SignalR and rendering. Use a single-origin API and header-only authenticated polling. Retain the DOM/SVG editor proof because it follows the renderer's model and native text shaping. No production publishing or collaboration UI was authorized.

1. **Design and product owner** — Supply the approved OurChapter-UX-Prototype.html and source CMP-DOC-00–10 set for hash verification and side-by-side comparison. The included Appendix A, backend decisions and traceability matrix were used. Recheck both directions and viewport classes before closing AC-01.
2. **Development environment or CI owner** — Restore a working Docker Linux engine with Testcontainers access and capacity for the pinned upstream SQL Server 2022 image. Docker Desktop's Linux endpoint returned 500 and WSL reported Wsl/CallMsi/Install/CO_E_SERVER_EXEC_FAILURE. Repeat the three upstream commands in a disposable checkout. A local SQL Express integration run does not replace the original suite. No system repair, backend edit or remote CI trigger was performed.
3. **Product and API owners** — [UX-G01–08](../api/integration-gaps.md) records reproductions and minimum decisions. Omit unobservable invite status, global media type filters and unprojected card badges. Avoid bulk reorder claims, maps and inferred permissions. Keep renderer restrictions and proven hub transport. Approve separate server changes if richer projections, secure large-video segmentation or a distinct authenticated factor challenge become necessary.
4. **Release, privacy and operations owners** — Validate the real proxy, TLS, CSP and log redaction, provider and print rights, device keyboards and screen readers, paper scans, job throughput, concurrency, monitoring, backup and restore. The bounded MP3 proof does not establish seeking or arbitrary MP4 support. Security assumptions and session persistence tradeoffs are in the [security decision](../security/session-and-data-lifecycle.md).

## Deliberately deferred

Follow the approved sequence of account and couple onboarding, memories and media, book and Studio product workflows, publishing, lifecycle, privacy and operators, then end-to-end release validation. Social, guest access, partner replacement, payments, commercial hosting choices, licensed music, native mobile apps, physical fulfillment and deployment were outside the change. No backend route, migration, permission or business rule changed.

Review with the [local commands](../../README.md), inspect the [catalog](../ui-ux/design-system.md), then use the [development proofs](../pocs/studio.md) and synthetic disposable harness. For the initial branch commit, `git show --stat HEAD`, `git status --short --branch` and `git remote -v` show the change set and publication boundary.
