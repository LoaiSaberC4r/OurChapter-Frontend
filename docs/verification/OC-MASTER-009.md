# OC-MASTER-009 · Phase 05.1 verification ledger

**Draft for review.** Engineering workstreams A, B, C, D, E, and G plus all H1–H3 automated, live, print, backup/restore, and repeated capacity gates passed locally. **Visual sign-off** (human review and per-landmark `<= 2%` audit across all 218 captured rows in `book-visual-review.mjs`) and **live MonsterASP.NET hosting checks** remain open; both linked PRs stay in Draft until those external sign-offs close.

- **Frontend branch**: `codex/oc-fe-009-phase-05-1-studio-completion` (based on `main` `271fbe1b0f23468f34af24c95ea14e86d9c1d8fd`, PR #7)
- **Backend branch**: `codex/oc-be-012-phase-05-1-studio-completion` (based on `master` `da3e76a1ed68aa0e6902fb3243840ea6d178772e`, PR #9; [backend ledger](https://github.com/LoaiSaberC4r/OurChapter/blob/codex/oc-be-012-phase-05-1-studio-completion/docs/development/OC-MASTER-009.md))
- **Contract pin**: [`contracts/baseline.json`](../../contracts/baseline.json) → backend `f38d23dcaa4efaa2aeb00ef9f36267720a7a6bb8` (`222` reviewed REST operations, `141` schemas, zero drift).
- **Phase 05.1 Reference Pack**: verified `42/42` `SHA256SUMS` outside both repositories; never committed or imported into runtime. All historical `OC-MASTER-008` files remain untouched.

## Traceability matrices

- **171 Requirements**: [`OC-MASTER-009-requirements.csv`](OC-MASTER-009-requirements.csv) (every REQ/RULE from M08–M13, M18, M19, M22 mapped to Phase 05.1 fix/equivalent, test anchors, and visual matrix).
- **48 Book/Export/QR API Operations**: [`OC-MASTER-009-api.csv`](OC-MASTER-009-api.csv) (every row traced `route -> action -> service -> actual request or verified equivalent -> reload outcome`; 46 direct verified calls + 2 explicitly proven equivalents: `GET /api/v1/books/{id}/chapters` via ordered `Binding.Chapters`/manifest + server-ordered endpoint, and `POST /api/v1/books/quick` via async job-based Quick Book flow + retained legacy backend test).
- **218 Visual Rows (all 49 frames)**: [`OC-MASTER-009-visual.csv`](OC-MASTER-009-visual.csv) and [`OC-MASTER-009-contact.md`](OC-MASTER-009-contact.md). Captures exist for **218/218** combinations (**0 unverified**, down from 58 unverified in `OC-MASTER-008`) across all 49 states including every previously unverified state (`11R`, `11C`, `12D`, `12M`, `17R`, `17C`, `17L`, `19R`, `19C`, `19L`, `20R`, `21C`, `21L`, `22R`). `node scripts/book-visual-review.mjs <pack> docs/ui-ux/screenshots/phase05-1` generated all `49/49` comparison sections with `0` missing captures. Zero horizontal overflow and zero workspace sidebar intrusion across all 49 frames × 2 locales + 7 stress widths (`320`–`1440 px`) + 200% zoom + 2-touch pinch/pan. Eight visual defects caught during manual capture review (`06D`, `09C`, `16M`, `18L`, `19C`, `19L`, `19R`, mobile Studio header) were fixed and recaptured. **Honest visual sign-off count**: `0/218` formally human-approved (`218/218` `CAPTURED_PENDING_HUMAN_SIGNOFF` — automated scripts never self-approve; documented chrome deltas on `07D` 5-section vs 10-icon rail and `10D` non-licensed decorative cover embossing/filigree remain open for human visual review).
- **Performance, persistence & RAM**: [`OC-MASTER-009-resources.md`](OC-MASTER-009-resources.md).

## Workstream summary (WP-01 through WP-15)

| Workstream | Treatment & Confirmed Root Causes / Fixes | Verified Outcome |
|---|---|---|
| **A · Reliability** (WP-02, WP-15) | Baseline 1-round run emitted 765 reqs/54 s with 14 × `429` due to SignalR LongPolling sharing `regular` (300/min), 2.5 s `ReadTogether` room polling, duplicate `WatchNotifications` stream, uncached media/QR/catalog/photos/wizard/QR reads, and fixed-window rate-limit cliff without `Retry-After`. Switched backend to `SlidingWindowRateLimiter` (6 × 10 s segments) + explicit `Retry-After` + session-scoped `live` (300/min) partition (keeping `regular` 300, `exports` 60, `generation` 40 intact). Eliminated room polling (SignalR push), added `BookSessionCache`/`QrImageCache`/lazy loads, preserved immutable operation tickets across bounded 429 retries (`Commands`, `Draft`), and blocked auto-retry on 409/5xx. | **Exit A passed**: `phase05.live.spec.ts --repeat-each=2` **12/12 passed** on one host (`0` 5xx, `0` write 429s, 4 read 429s bounded-auto-recovered); `phase05-1.live.spec.ts` Test 1 proved deterministic 429 ticket reuse, controlled 500 manual-only retry, and post-reload server undo. Prior create-500 was not reproduced (`0` 5xx across all runs); one transient SQL Express memory-grant stall during diagnostics did not recur under lock monitoring. |
| **B · API Gaps** (WP-04, WP-08, WP-13) | **B1**: Added Studio Regenerate workflow (`page`, `photos`, `chapter`, `layout`, `cover`, `theme`) using `POST /regeneration` + `/accept`, V2 `ChapterId` targeting, reload recovery, and `Generation.Pending` cancelled-job exclusion. **B2**: Added Studio Book Format & Settings and Versions cross-size Restore using `POST /preview` + real PDF inspection + `layoutPreview` validation + V1→V2 normalization while excluding previews from recent published books. **B3**: Wired `/activities`, `/books/playback`, author-safe `/undo` & `/redo`, ordered `/chapters`, and verified Quick Book job equivalence. | `phase05-1.live.spec.ts` Tests 2 & 4 (**passed**): live regeneration accept, A4→A5 landscape resize + cross-size rev-1 restore, and Quick Book with **2 memory photos + 1 independent asset**, manual order, back, cancel, reload recovery, and stale 409 rejection. `Phase051Flow` backend integration tests (**passed**). |
| **C · Persistence** (WP-01, WP-02) | Added `StorageVersion = 1` page-backed V2 persistence (`books.BookPages`, `books.BookElementKeys`, `20261227175624_BoundedPagesAndReadingRooms`, `books.ProjectPageSearch` trigger, batched backfill). Single-page `PUT /pages` touches 1 row (1,362 B) + delta revision instead of rewriting 340 KB `Books.Snapshot`. | **Exit C passed**: 500p p50 `197.5 -> 14.4 ms` (13.7×), p95 `15,137.8 -> 49.9 ms` (303×); 132 edits across 3 checkpoints p50 `21.4 ms` / p95 `28.1 ms`; migration up/down/up + double seed (`16/16`); Docker populated V2 backup + PITR restore **passed**. |
| **D · Collaboration & History** (WP-12, WP-13) | Push `pointer` with partner display name; side-by-side field conflict + merged preview + save-as-local-copy (`POST /books`); author-safe server undo/redo after reload without double execution; 3 truthful review checks; true `Editions` numbering + `AuthorName` + `Recorded` in timeline; aggregated partner notifications only. | `phase05.live.spec.ts` Tests 1 & 4 (**passed** × 2 rounds), `phase05-1.live.spec.ts` Test 1 (**passed**), `Phase051Flow` (**passed**). |
| **E · Reader & Shared Sessions** (WP-09, WP-10, WP-11) | Pointer-driven curved sheet page turn (front/back clip, spine curl, cast shadow, 520/420 ms turn, 180 ms cancel, 35% / 0.55 px/ms velocity rule, RTL/LTR, reduced motion, 8-page cache); SQL `collaboration.ReadingRooms` restart recovery + 5 m/30 m expiry; cross-screen `"reading"` notification invite; Light vs Dark session themes; dual opt-in `ReadMedia` timeline sync + immediate solo opt-out. | `phase05.live.spec.ts` Test 3 (**passed** × 2 rounds), `phase05-1.live.spec.ts` Test 3 (**passed**), `Phase051Flow` restart/clock-expiry test (**passed**), Chromium/Firefox/WebKit `@smoke` curved turn (**passed**). |
| **F · Visual & Feature Completion** (WP-01–14) | Removed workspace sidebar intrusion on `/app/books*` (`topBarOnly`); illustrated chooser covers; 4-col simultaneous desktop Studio; mobile compact header & page grid; layer thumbs + lock/hide/reorder; tentative thirds-grid crop + presets + Apply/Cancel; front/back cover tabs + title/date toggles; collapsible 2-thumb chapters; audio 5 icons + waveform; illustrated sealed envelope + wax seal; non-resolving QR draft SVG; populated catalog assets; private local templates stripping personal payloads. | **218/218** synthetic captures across all **49/49** states (`0` unverified), `49/49` in `book-visual-review.mjs`, 8 visual defects fixed & recaptured. Formal human visual sign-off + per-landmark `<= 2%` review remains open. |
| **G · Print, QR, Recovery & Privacy** (WP-01, WP-14, WP-15) | Accurate QR `Books`/`Revisions`/`CurrentDraftBooks` impact counts; non-resolving draft QR preview; private audio/book scan; immediate 404 revoke + separate placement cleanup; 25/25 HQ JPEGs byte-identical; effective 300 DPI; zero hidden PDF text; RTL panorama pair & single-half PDF crop; Docker populated V2 backup + PITR restore with revoked media placeholders. | `phase05.live.spec.ts` Tests 5 & 6 (**passed** × 2 rounds), `inspect-print.py` (**6/6 passed**), `verify-album.py` (**25/25 passed** × 2 runs), `Phase051Flow` QR impact + Docker V2 backup (**passed**). Physical paper QR scan remains external. |

## Executed test suites (per-run, non-overlapping counts)

### Frontend (`E:\OurChapter-Frontend`, Node `24.24.0`, npm `11.21.3`)
- `npm run check:toolchain`: **passed**
- `npm run contracts:check`: **passed** (`222` ops, `141` schemas, pin `f38d23d`)
- `npm run format:check` & `npm run lint` (`--max-warnings 0`): **0 errors, 0 warnings**
- `npm run check:architecture` & `npm run check:i18n`: **passed**
- `npm run test:checks`: **14/14 passed**
- `npm run test:unit`: **22/22 files, 116/116 tests passed**
- `npm run build:prod` + `scripts/budget.mjs`: **passed** (`345,051 B` raw, `105,819 B` gzip, `0` warnings)
- `npm run test:production`: **passed**
- `npm run test:e2e`: **54/54 passed** (48 Chromium + 3 Firefox `@smoke` + 3 WebKit `@smoke`; `studio-connection.spec.ts` fixed and re-verified alongside full re-run below)
- `npm run test:accessibility`: **12/12 `@axe` passed** (EN & AR)
- `npm audit` & `npm audit --prefix scripts/generator`: **0 vulnerabilities** each
- Live `phase05.live.spec.ts --repeat-each=2` (Exit A): **12/12 passed** (1 running host, 0 5xx)
- Live `phase05-1.live.spec.ts` (A, B1, B2, E, F/B4 Quick Book 2+1): **4/4 passed**
- Live capacity `phase04.live.spec.ts` (`Release workload`, 2× runs): **1/1 passed** (Run 1: `516.4 MiB`, `25/25` JPEGs) and **1/1 passed** (Run 2: `537.2 MiB`, `25/25` JPEGs)

### Backend (`E:\OurChapter`, .NET 10 SDK)
- `dotnet build OurChapter.sln -c Release`: **0 warnings, 0 errors**; `dotnet ef migrations has-pending-model-changes`: **none**
- `OurChapter.Domain.UnitTests`: **21/21 passed**
- `OurChapter.Application.UnitTests`: **8/8 passed**
- `OurChapter.ArchitectureTests`: **9/9 passed**
- `OurChapter.IntegrationTests` (SQL Express + Chrome expanded Phase 05/05.1 filter): **26/26 passed**
- `scripts/inspect-print.py`: **6/6 passed**
- `OurChapter.IntegrationTests` (`OC_BACKUP_CHECK=1`, Docker SQL Server 2022 populated V2 backup + PITR): **1/1 passed**
- Migration up/down/up + double seed rehearsal: **passed** (`16/16` rows)

## Readiness assessment (separated)

1. **Engineering / PR merge readiness**: **Ready for code review (Draft PRs pending visual sign-off)** — all code, contracts, migrations, unit/arch/integration/live/E2E/accessibility/security/backup/capacity checks are green with zero weakened gates or assertions.
2. **Visual sign-off readiness**: **Not yet signed off (blocking full Phase 05.1 visual closure)** — `218/218` captures across all `49/49` states exist with `0` unverified and `0` layout overflow, ready for human visual inspection via `node scripts/book-visual-review.mjs <pack> docs/ui-ux/screenshots/phase05-1` and per-landmark `<= 2%` sign-off (with open chrome deltas documented on `07D`/`10D`).
3. **Live hosting readiness (MonsterASP.NET)**: **Not yet verified on provider** — local published package, IIS `web.config`, `migrate-ourchapter.sql`, and repeated `516.4–537.2 MiB` capacity benchmarks establish a **1 GiB minimum / 2 GiB preferred** planning allowance, but live provider verification (IIS memory/child-process policy, `AlwaysRunning`, proxy LongPolling, host fonts, SQL TLS trust, encrypted storage/backups) has not been executed on the hosting environment.
