# Phase 05.1 application memory, persistence and print quality (`OC-MASTER-009`)

Across two consecutive published local Release runs on the `LowResource` embedded worker profile (one heavy slot), the simultaneous 25-photo high-quality A4 PDF export, 8-second 1280×720 H.264 video upload, and concurrent route browsing reached **516.4 MiB** (Run 1) and **537.2 MiB** (Run 2) of aligned application + child-process private memory, compared like-for-like against the prior Phase 05 local sample of **520.9 MiB**. All **25/25 embedded JPEGs** in both runs matched the original source bytes byte-for-byte (`album.pdf = 124,506,525 bytes`). This is local Release evidence only and does not establish live hosted capacity.

## 1. Combined 25-photo HQ PDF + video + browsing runs (like-for-like vs Phase 05)

**Setup**: Windows x64 local host, SQL Server Express, .NET 10 Release (`OurChapter` commit `f38d23dcaa4efaa2aeb00ef9f36267720a7a6bb8`), Node 24.24.0 / npm 11.21.3, Angular production bundle published into `wwwroot/` via `scripts/publish-monsterasp.ps1` (checking IIS `web.config`, generating `migrate-ourchapter.sql`, verifying 20 SPA routes, `/push-worker.js`, `/missing.js` 404, and `/api/v1/account` 401), Development config on local Kestrel, `Worker:Mode=Embedded`, `Worker:Profile=LowResource`, Chrome + FFmpeg + FFprobe, no real mail or customer media. Sampled at ~250 ms via `StartupHook.cs` and aggregated by `scripts/resource-report.mjs`. SQL Server, OS, Playwright runner, and client browser are excluded from server totals and reported separately below.

| Stage / Metric | Phase 05 (`OC-MASTER-008`) | Phase 05.1 Run 1 | Phase 05.1 Run 2 | Notes |
|---|---:|---:|---:|---|
| Startup peak MiB | 76.7 | 95.3 | 93.5 | 4.5 s / 3.7 s |
| Large JPEG (`15.17 MB`) peak MiB | 175.9 (3.90 s) | 202.2 (3.84 s) | 207.5 (3.83 s) | Includes FFmpeg child |
| Normal browsing peak MiB | 112.9 | 133.4 | 137.3 | Concurrent nav `p50 88/84 ms`, `p95 367/314 ms` |
| Standard PDF peak MiB | 370.0 (5.85 s) | 401.7 (5.86 s) | 397.3 (5.71 s) | Includes Chromium + driver |
| **Combined aligned peak MiB** | **520.9** | **516.4** | **537.2** | API + simultaneous Chromium/FFmpeg |
| Combined aligned p95 / p50 MiB | 488.1 / — | 496.6 / 436.1 | 477.0 / 421.4 | One LowResource heavy lane |
| API private max during combined MiB | 193.3 | 223.0 | 188.1 | RSS max 363.7 / 327.6 MiB |
| Chromium + driver max MiB | 327.6 | 321.2 | 353.8 | Serialized with FFmpeg |
| Independent FFmpeg max MiB | 115.0 | 115.1 | 114.4 | Zero during Chromium peak |
| Sampled temp peak MiB | 118.7 | 118.7 | 118.7 | Zero remaining after completion |
| Combined SQL commands | 459 | 460 | 459 | Large string samples = `0.0 MiB` |
| Combined HQ PDF ready (s) | 22.001 | 21.799 | 21.741 | `album.pdf` 124,506,525 B |
| Combined video ready (s) | 26.111 | 25.869 | 25.845 | 8 s 1280×720 H.264 |
| HTTP read 2xx (p50 / p95 ms, 5xx) | — | 279 (5 / 439 ms, 0 5xx) | 284 (5 / 212 ms, 0 5xx) | Zero 5xx across both runs |
| HTTP write 2xx (p50 / p95 ms, 5xx) | — | 43 (51 / 374 ms, 0 5xx) | 43 (47 / 438 ms, 0 5xx) | Zero 5xx across both runs |
| 300 s rest API private MiB | 134.6 | 149.7 | 111.7 | 0 temp files, 0 tool children |
| Warm restart + recovery (s) | Passed | 3.7 + 3.3 | 3.4 + 3.4 | Authenticated read passed |
| `verify-album.py` JPEG fidelity | 25/25 exact | **25/25 exact** | **25/25 exact** | SHA-256 byte-for-byte match |

## 2. Exit C · Bounded V2 draft persistence (100p, 500p, and 132 multi-checkpoint edits)

Isolated SQL Express comparison between pre-change `master` (`da3e76a`) and patched `StorageVersion = 1` (`books.BookPages` + `books.BookElementKeys`):

| Benchmark | Baseline (`da3e76a`) | Patched (`f38d23d`) | Observed impact |
|---|---|---|---|
| 100p · 10 single-page edits (`StudioDraftWorkload`) | p50 `34.2 ms` / p95 `60.6 ms`, 110 SQL cmds, full ~68 KB working doc rewritten per edit | p50 `16.2 ms` / p95 `31.2 ms`, 140 SQL cmds, 245-char header + 1,362 B single page row | 2.1× faster p50, ~50× smaller working write |
| 500p · 10 single-page edits (`StudioDraftWorkload`) | p50 `197.5 ms` / p95 `15,137.8 ms`, 110 SQL cmds, full ~341 KB working doc rewritten per edit | p50 `14.4 ms` / p95 `49.9 ms`, 140 SQL cmds, 245-char header + 1,362 B single page row | **13.7× faster p50, 303× faster p95**, ~250× smaller working write |
| 500p · 10 history delta rows | `14,580 B` (excluded working copy) | `14,580 B` (`14,662 B` in Exit C test) + explicit working-copy measurement above | Preserved compact delta history |
| 132 qualifying edits (20p, crossing checkpoints 64 & 128) | N/A | p50 `21.4 ms` / p95 `28.1 ms`, `94,589` delta chars + `41,355` checkpoint chars | Reorder, paired spread, undo, redo, finalize, reopen all passed |

## 3. Sustained two-editor + live session workload (Exit A · 2 consecutive rounds)

Two consecutive full rounds of all 6 authenticated Phase 05 journeys (`phase05.live.spec.ts --repeat-each=2`, 12 tests including generation, Studio editing, two-editor concurrent merge & lost-response replay, Reading Together, QR retarget/revoke, panorama spread, and PDF export) ran on one single running host without resetting limits:
- **Outcome**: **12/12 passed** in `2.1 min`.
- **Server process memory**: API private p50 `143.0 MiB` / max `147.1 MiB` (RSS max `290.5 MiB`, managed max `84.4 MiB`, LOH max `1.3 MiB`, Chromium max `264.9 MiB`, combined peak `387.8 MiB`, 0 temp files left).
- **HTTP & SQL**: `read 2xx = 890` (`p50 = 5 ms, p95 = 438 ms, 5xx = 0`), `write 2xx = 313` (`p50 = 4 ms, p95 = 154 ms, 5xx = 0`), `4` read 429s (`0.3%`, all 4 recovered via `Retry-After` + jitter without user-visible failure), `0` write 429s, `7,468` total SQL commands.

## 4. Browser client costs (reported separately from server)

- **500-page Studio synthetic benchmark** (`tests/e2e/studio.spec.ts`, Chromium 161): JS heap `16.1 MB` before and `16.1 MB` after (single mounted dense page), `mountMs = 189.8 ms`, `keyboardCommitMs = 100.3 ms`, `canvasDrawOnlyMs = 3.0 ms`.
- **Reader curved page turn** (`tests/e2e/phase05.spec.ts` `@smoke` on Chromium, Firefox, WebKit): bounded 8-page nearby cache, offscreen players torn down, pointer-driven cancel (180 ms) & commit (520/420 ms) verified across all 3 browser engines.
- **Production Angular bundle** (`npm run build:prod` + `scripts/budget.mjs`): `345,051 B` initial raw, `105,819 B` initial gzip, `0` warnings.

## 5. RAM recommendation & hosting runbook alignment

Based on the new worst observed aligned server + child-process peak of **537.2 MiB** (516.4–537.2 MiB across repeated runs) with `Worker:Mode=Embedded` and `Worker:Profile=LowResource` (1 heavy lane):

| Application + child RAM allowance | Headroom above 537.2 MiB peak | Assessment for one active couple |
|---|---:|---|
| 512 MiB | −25.2 MiB (−4.9%) | **Insufficient** — below observed HQ PDF + video peak |
| **1 GiB (1,024 MiB) minimum** | **+486.8 MiB (47.5%)** | **Practical minimum** with explicit headroom above observed peak |
| **2 GiB (2,048 MiB) preferred** | **+1,510.8 MiB (73.8%)** | **Preferred** — ~74% reserve for GC variance, larger books, and provider memory accounting |

### Runbook verification status (`docs/deployment/monsterasp-premium-single.md`)

- **Locally verified**: Combined `publish-monsterasp.ps1` build, IIS `web.config` check (omits `<webSocket>`, keeps `/api/v1/admin/backups` outside `<hiddenSegments>`), 20 SPA fallback routes + `/push-worker.js` + 404 static + 401 API boundaries, idempotent `migrate-ourchapter.sql`, header-only SignalR LongPolling, `AlwaysRunning`/restart recovery via SQL `collaboration.ReadingRooms` and durable `system.Jobs`, private non-`wwwroot` storage, sandboxed Chromium + FFmpeg + FFprobe locally, and Docker SQL Server 2022 populated V2 backup + PITR restore.
- **Unverified on live MonsterASP.NET host (must be confirmed with provider before go-live)**: IIS in-process worker + child-process (`ffmpeg.exe`, `ffprobe.exe`, sandboxed Chromium) job-object memory accounting and spawn permissions, `AlwaysRunning` app-pool persistence, IIS recycling overlap, proxy LongPolling timeout/`DELETE`/`Authorization` pass-through, Windows Arabic/Latin font rendering on host OS, SQL Server certificate SAN/trust chain, and provider-managed encrypted storage/SQL backup attestation. No live hosting claim is made.
