# Application memory and response time · Phase 04.1

**The aligned peak fell 53.3%, from 1,099.1 to 513.7 MiB, for the 25-page high-quality export with video submission and browsing.** API allocations fell from 4,582.0 to 915.1 MiB. See [print comparisons](OC-MASTER-007-pdf-quality.md) and [verification](OC-MASTER-007.md).

## Conditions

- Same Windows 10 Home x64 machine, Core i7-6500U, 8 GB RAM, SQL Express 16.0.1000.6, .NET SDK 10.0.401 and runtime 10.0.12, Chrome 159.0.8154.113, FFmpeg/FFprobe 9.1. Published win-x64 Release under Kestrel in Development, LowResource embedded worker, one heavy lane. No IIS, memory limit or remote SQL simulation.
- Baseline backend `f2acd8d`, client `d33712b`. Optimized backend `7e24d9e`, client in this commit. Separate disposable databases. Seed book plus a 25-page A4 portrait book, one 900 × 675 photo box per 1000 × 1000 canvas. Four repeated JPEGs, three 3000 × 2000 plus one 4608 × 3456 (15,167,228 bytes). Submitted alongside an eight-second 1280 × 720 H.264 test pattern and a route cycle. An additional 40-page book cycles through ten distinct originals.
- The [opt-in startup hook](../../tests/fixtures/backend/StartupHook.cs) targets 250 ms. API private bytes plus simultaneous Chrome/Playwright driver and FFmpeg-family private bytes. No database, OS, console host, build, test browser or runner memory in totals. CPU seconds refer to API process time. LOH is post-GC size including free space. Allocation ticks over 85,000 bytes sample object sizes, not live counts. Sampling misses brief peaks. No forced collection, restarts between cycles or private payload capture.
- One complete simultaneous run per revision. The optimized run followed a host restart. Background load and memory availability varied on the shared machine. Secondary timing changes, particularly standard print, startup and four navigation observations, cannot establish an improvement. The slowest concurrent navigation increased to 3.50 s. The historical 1,733.5 MiB result was not reproduced exactly and is excluded from deltas. The first two baseline attempts were interrupted before printing by a SQL memory grant timeout. Fresh isolated fixtures succeeded without changing request limits.
- Baseline PID 11296 peaked with 755.4 MiB API and 343.6 MiB browser/driver. Optimized PID 7220 peaked with 167.1 MiB API and 346.6 MiB browser/driver. FFmpeg was zero at both peaks. The two jobs were submitted concurrently. The heavy slot serialized rendering and transcoding while ordinary navigation continued.

## Like-for-like measurements

Differences use unrounded samples. From the high-quality median through API CPU, rows refer to the entire concurrent stage. The download and later exports are separate. Durations include queueing and status polling.

|Metric in MiB unless marked|Before|After|Change|Relative|
|---|---:|---:|---:|---:|
|First startup stage seconds|7.88|14.09|+6.21|+78.8%|
|Restart to ready stage seconds|10.80|10.60|−0.20|−1.8%|
|Idle private median|79.5|78.6|-1.0|-1.2%|
|Quiet private median|103.6|97.4|-6.2|-6.0%|
|Browsing private peak|134.7|124.1|-10.6|-7.8%|
|Photo burst peak|161.2|157.6|-3.6|-2.3%|
|Large JPEG peak|202.5|185.7|-16.7|-8.3%|
|WAV processing peak|147.5|134.7|-12.8|-8.7%|
|Standard PDF peak|376.0|374.2|-1.8|-0.5%|
|High quality, video and browsing median|920.0|405.4|-514.6|-55.9%|
|Same workload p95|1056.4|458.2|-598.3|-56.6%|
|Same workload peak|1099.1|513.7|-585.3|-53.3%|
|API private peak|755.4|172.6|-582.8|-77.1%|
|API working set peak|555.9|315.8|-240.0|-43.2%|
|Managed peak|590.7|111.8|-478.9|-81.1%|
|LOH post-GC max|568.4|52.0|-516.5|-90.9%|
|Browser and driver peak|536.2|346.6|-189.6|-35.4%|
|FFmpeg family peak|110.0|110.0|+0.0|+0.0%|
|Sampled staging peak|118.8|118.8|0.0|0.0%|
|Total allocated|4582.0|915.1|-3666.9|-80.0%|
|Allocation MiB/s|60.4|14.7|-45.6|-75.6%|
|Large byte array samples|2042.5|240.2|-1802.3|-88.2%|
|Large string samples|316.6|0.0|-316.6|-100.0%|
|API CPU seconds|22.5|21.4|-1.1|-4.9%|
|Standard PDF seconds|17.25|14.05|-3.21|-18.6%|
|High quality PDF seconds|69.91|51.68|-18.23|-26.1%|
|Video submission to ready seconds|75.81|61.95|-13.85|-18.3%|
|Concurrent navigation p50 ms|496|225|-271|-54.6%|
|Concurrent navigation p95 ms|2166|3504|+1338|+61.8%|
|Private at completion|698.5|126.9|-571.5|-81.8%|
|Private at +10 s|698.6|124.4|-574.2|-82.2%|
|HQ PDF bytes|124519975|124519975|0|0.0%|

The sampled temporary file sizes are a lower bound because Windows can defer the length update on open files. The optimized writer also measured 131.5 MiB of simultaneous staged output and spooled data at merge boundaries. The baseline had one staged output of 118.8 MiB. Allow private disk for all retained publications plus an in-flight part and media work.

## Allocation evidence

The previous page and pixel caps already bounded browser contexts. They did not bound allocation across route fulfillment of originals, protocol messages, complete `PdfAsync` arrays and parsing. In a one-photo transport experiment the two paths produced 15,185,597-byte outputs with zero rendered pixel differences. In the application, changing both transfers reduced sampled large arrays and eliminated observed large string ticks. It is not possible to assign the full change to either transfer independently.

LowResource flushes between pages at eight pages, 16 million distinct decoded pixels or after two million HTML characters. The normal profile uses 32 pages and 48 million pixels. A budget is a batch target, never a reason to omit a large page. Private, unique delete-on-close parts share the existing staged-job boundary. Capacity is checked before page copying. Authorization is rechecked on completion. Cancelled or failed work cannot publish a partial file.

Authorized native file references and blob URLs replace full route bodies. A tab remains offline with page scripts disabled, sandbox enabled and network routes denied. Chromium emits 24 KiB binary chunks through CDP to a private seekable part. Each of the 19 contexts closes before PdfPig merges its part with annotations. Repeated placements within a batch reuse a file. One oversized canvas remains intact. The direct writer, publication revision, original image selection and completion checks are retained. No wholesale document cache or permanent PdfPig root was demonstrated.

Numeric phase events for the optimized high-quality job showed about 7.5 MiB allocated through browser launch, 18.0 for context/DOM setup, 11.4 for file binding and decode wait, 3.4 for print initiation, 610.3 for stream transfer and context teardown, and 242.3 for parsing and page copies. These are process-wide interval deltas including concurrent work. The spool bounds individual messages and retained buffers. It still incurs substantial cumulative protocol allocation. Lookup, deserialization, QR generation and completion did not require any original-resolution conversion in this workload. The photo album contained no QR codes. QR and HEIC behavior were tested separately.

## Repetition and staging

Five more identical high-quality exports ran consecutively in PID 7220, without concurrent video. Observed peaks ranged from 466.2 to 518.3 MiB with a 479.5 MiB median. API private peaks ranged from 152.6 to 191.4 MiB. Client durations ranged from 41.37 to 55.43 seconds, median 47.06. API private at each stage end was 124.5, 174.8, 126.7, 127.9 and 151.4 MiB. No progressive increase was evident across these five. This is a short stability sample, not a long-running leak test. No equivalent five-cycle pre-change series is available.

All memory columns below are MiB. API is private bytes. RSS and managed are sampled maxima. FF includes FFprobe. Browser includes the Playwright driver. All, p95 and Peak use simultaneous totals. Alloc/s is process-wide MiB/s. SQL counts all completed EF commands, including worker and session checks. Heavy-stage cadence averaged 336 ms before (226 observations) and 312 ms after (199 observations), including sampling overhead.

|Stage|s|API|RSS|Managed|LOH|FF|Browser|All p50|p95|Peak|Alloc/s|CPU s|GC 0/1/2|Temp|SQL|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
|export-1|49.5|152.6|298|83.3|55|0|363.3|404.3|440.1|478.8|17.8|16.0|99/12/7|118.8|262|
|export-2|55.5|175.1|321.9|102.4|51.5|0|330.1|432.4|470.2|479.5|15.9|16.4|103/8/7|118.8|285|
|export-3|47.0|191.4|337.8|102.1|48.1|0|382.1|412.4|468.8|518.3|18.7|15.6|109/11/7|118.8|258|
|export-4|44.1|167.6|314.7|88.1|54.9|0|353.3|418.1|463.6|508.8|19.9|14.3|118/6/6|118.8|243|
|export-5|41.5|161|307.9|75.3|40.5|0|309.7|419.8|453.5|466.2|21|15.0|106/7/7|118.8|229|

## Real-time traffic and screen coverage

The quiet 62-second windows each had 62 EF commands. The next 18-second connected windows had 96 before and 44 after (−52, −54.2%), including the transition into the dashboard. Subtracting the idle rate gives about 4.3 and 1.5 additional commands per second respectively, including connection setup and other page work. One WatchSpace tick went from seven reads to three by code inspection. Prior counts came from three authorization reads and four cursors. The current implementation performs two authorization reads and one combined projection every four seconds per active workspace stream. This is an aggregate estimate, not a per-connection trace. The separate resource and notification streams still enforce their own authorization.

Connected API private medians were 110.5 and 105.5 MiB against quiet medians of 103.6 and 97.4. Connected CPU time was 5.9 and 5.5 s versus 9.4 and 6.5 s in the longer quiet intervals. The initial join and diagnostics affect CPU. Two isolated partners, two Studio tabs and reconnect after interrupted negotiation were exercised. The browser coalesces overlapping refresh requests. Personal favorites do not emit partner changes.

Optimized live screen samples below come from the first four tests in the current Phase 04 cohort. The fifth ran into rate limiting and passed alone in a fresh cohort. The separate recovery marker fell between ticks. The mixed stage includes recovery. A count of zero for temporary files or processes at a tick cannot rule out brief activity.

|Stage|s|API|RSS|Managed|LOH|FF|Browser|All p50|p95|Peak|Alloc/s|CPU s|GC 0/1/2|Temp|SQL|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
|login|0.9|98.1|211.8|57.6|0.1|0|0|97|98.1|98.1|1.7|0.5|0/0/0|0|12|
|gallery|2.3|108.2|225.7|64.2|0.4|0|0|101.6|108.2|108.2|4.6|1.8|1/0/0|0|106|
|search|0.3|108.2|226.3|23|0.4|0|0|108.2|108.2|108.2|0.3|0.3|0/0/0|0|0|
|timeline|1.1|108.8|228.2|28.6|0.4|0|0|108.6|108.8|108.8|5.1|0.9|0/0/0|0|43|
|category|1.1|108.9|229.1|30.3|0.4|0|0|108.8|108.9|108.9|1.6|0.8|0/0/0|0|15|
|book|1.4|111.3|232.3|34.2|0.4|0|0|110|111.3|111.3|2.7|1.0|0/0/0|0|41|
|bulk|4.5|116|241.5|53.4|0.4|0|0|111.7|116|116|4.3|3.5|0/0/0|0|199|
|detail|1.8|121.4|248.4|71.4|0.8|0|0|117|121.4|121.4|8.5|1.1|1/0/0|0|188|
|collaboration|14.8|122.4|253.5|62.9|0.8|0|0|120.4|122.3|122.4|2.9|9.5|0/0/0|0|548|
|notifications|1.1|120.9|253.3|71.5|0.8|0|0|118|120.9|120.9|11.7|1.0|2/1/1|0|183|
|discovery|4.4|125.1|259|51.7|0.8|0|0|124.9|125.1|125.1|6.1|2.4|0/0/0|0|384|
|capsule|6.2|127.8|263.1|73.2|0.8|14.5|0|125|137.7|139.3|4.6|2.4|1/1/0|0|324|
|mixed|6.4|129.8|265.9|53.7|0.8|0|0|129.5|129.6|129.8|3.7|2.6|0/0/0|0|309|

### Optimized application workload

|Stage|s|API|RSS|Managed|LOH|FF|Browser|All p50|p95|Peak|Alloc/s|CPU s|GC 0/1/2|Temp|SQL|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
|startup|14.1|77.1|170.6|32.5|0.2|0|0|20.5|76.3|77.1|4.3|10.9|5/2/1|0|9|
|idle|3.9|79.2|177.1|24.4|0.2|0|0|78.6|79.2|79.2|1.1|2.8|0/0/0|0|16|
|dashboard|4.1|101.8|223.3|60.2|0.4|0|0|96.1|101.8|101.8|3.9|2.5|0/0/0|0|147|
|connected|17.9|111.1|236.8|69.7|0.4|0|0|105.5|110.7|111.1|0.5|5.5|0/0/0|0|44|
|photos|10.8|118.8|249.3|45.6|0.8|39.1|0|118.6|148.1|157.6|2.6|5.5|2/1/1|1.8|239|
|large|6.4|118.6|249.5|58.1|0.8|67.7|0|130.7|185.6|185.7|2|2.0|0/0/0|14.7|145|
|audio|1.7|120.4|251.8|65.2|0.8|14.9|0|120.4|134.7|134.7|4.2|1.0|0/0/0|0|97|
|normal|4.9|124.1|257.1|71.5|1.3|0|0|124.1|124.1|124.1|4.4|1.5|1/0/0|0|257|
|pdf|13.9|129.4|269.7|57.7|1.5|0|249.7|153.4|325|374.2|3.5|4.2|1/1/0|0|106|
|heavy|62.1|172.6|315.8|111.8|52|110|346.6|405.4|458.2|513.7|14.7|21.4|67/12/9|118.8|634|
|download|3.1|126.1|270.8|67.5|37.5|0|0|126|126.1|126.1|17.9|2.1|9/0/0|0|1436|
|repeat|9.4|130|274.8|73.7|37.5|27.3|0|129.9|154.4|155.8|3.9|2.4|5/0/0|1.7|500|

### Larger album and restart

The ten-photo, 40-page A4 high-quality book took 54.23 s in 24 batches. It added 124,159,174 PDF bytes, with 122.8 MiB of scratch at merge boundaries. Its less frequent use of the 15 MB original explains the similar final size. This is a check of distinct assets, not a linear growth estimate. The highest API private reading across all optimized stages was 191.4 MiB. The peak sampled working set was 337.8 MiB.

|Stage|s|API|RSS|Managed|LOH|FF|Browser|All p50|p95|Peak|Alloc/s|CPU s|GC 0/1/2|Temp|SQL|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
|rest|301.8|151.5|298.9|52.9|33.7|0|0|120.2|149|151.5|0.5|17.6|35/3/0|0|605|
|distinct|25.9|133|281.5|57.4|33.7|39.2|0|132.9|151.5|161.1|1.8|3.7|4/0/0|1.8|476|
|larger|54.1|142.3|290.8|78.4|51|0|328.3|394.5|439.5|469.4|16.4|15.9|97/14/11|118.4|308|
|settle|6.1|100.3|248.7|43.2|1.3|0|0|100.3|100.3|100.3|0.4|0.4|0/0/0|0|7|
|restart|10.6|73|164.7|39.9|0.1|0|0|22.5|72.4|73|5.5|10.2|4/1/0|0|5|
|recovered|4.8|84.3|187|34.9|0.1|0|0|83.5|84.3|84.3|4.4|7.4|1/1/1|0|72|

The first startup window includes published route probes. Warm restart uses the same database and ends at readiness. These are stage times from the startup hook. No OS cache flush. After all exports and a six-second settle the harness restarted the service (PID 3344 before and 10928 after). The optimized fixture reauthenticated and read an authorized list after recovery. All twelve uploaded JPEGs matched their sources by digest and no private temporary files remained. The separate Phase 04 run also read a requester’s bulk history and receipt after restart.

## Retention

The first table brackets the matched concurrent job. Done means both jobs and the navigation cycle finished. The second table starts a separate rest clock after download and two more uploads with navigation on both builds, plus **five additional exports on the optimized build only**. Values are MiB and cumulative GC counts, measured at the first sample on or after each point.

|Run|Point|API private|RSS|Managed|LOH|GC committed|Fragmented|GC 0/1/2|Children|Temp files|
|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
|Before|start|137.7|284.5|43.6|1.4|92.7|0.7|9/3/2|1|0|
|Before|done|698.5|416.2|581.3|568.4|609.1|93.3|36/30/25|1|0|
|Before|+10 s|698.6|417.2|586.2|568.4|609.1|93.3|36/30/25|1|0|
|After|start|129.3|269.9|42.6|1.5|78.9|1.6|10/4/2|1|0|
|After|done|126.9|271|70.8|37.5|81.5|7.6|77/16/11|1|0|
|After|+10 s|124.4|268.9|64.2|37.5|81.5|5.3|78/16/11|1|0|

|Run|Rest s|API private|RSS|Managed|LOH|GC committed|Fragmented|GC 0/1/2|Children|Temp files|
|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
|Before|0|733.9|470.5|576.8|600.4|679.8|60.4|38/30/25|1|0|
|Before|10|728.2|465.9|584.2|600.4|679.8|60.4|38/30/25|1|0|
|Before|30|727.3|464.5|593.8|600.4|679.8|60.4|38/30/25|1|0|
|Before|60|718.7|455.9|574.1|600.4|670.7|57.8|39/31/25|1|0|
|Before|120|710.8|403.7|579.4|600.4|662.2|57.8|40/31/25|1|0|
|Before|300|605.4|340.3|28.8|21.6|56.9|22.7|57/33/26|1|0|
|After|0|151.5|298.9|51.9|33.7|103.9|26.6|627/60/45|1|0|
|After|10|149.1|296.7|49.8|33.7|103.9|20.3|628/60/45|1|0|
|After|30|148.9|296.6|48.3|33.7|103.9|20.3|630/60/45|1|0|
|After|60|148.9|296.6|49.6|33.7|103.9|20.3|633/60/45|1|0|
|After|120|148.9|296.5|49.9|33.7|103.9|20.3|638/60/45|1|0|
|After|300|120.4|268.5|52.4|33.7|74|17.7|661/63/45|1|0|

Private memory at 300 s was 605.4 versus 120.4 MiB (−485.0, −80.1%). This is descriptive given the different preceding work. Neither rest interval showed any Chromium or FFmpeg private bytes or staged files. One other child remained, also seen at idle. A natural full collection on the baseline reduced managed memory to 28.8 MiB while private bytes remained elevated. Committed GC space and fragmentation also fell. These counters cannot attribute the remaining private memory to a specific allocator or prove a leak. There was no full collection during the optimized rest. Compiler activity on the baseline host and a separate PDF inspection on the optimized host affected system pressure in the latter part of the waits. Neither process is in the totals.

## Latency and SQL pressure

Successful HTTP GET p50/p95 including Long Polling was 70/1,468 ms (291 responses) before and 34/2,528 ms (505) after. Other verbs measured 135/420 ms (43) and 51/637 ms (69). Each completed workload logged ten aborted reads and zero completed 5xx responses. The extended run includes many more export polls and long-lived connections, so use the four matched route timings above for the navigation comparison.

With the separate server integration harness, the 500-page PDF took 32.0 s in one attempt. Twelve photos totaling 34,551,899 bytes took 26.4 s through derivatives. The separate 25-page job produced 69,245,257 bytes in 26.3 s including download and inspection. The mixed history query p95 was 87.3 ms across ten samples. Those process readings include the test host and are excluded from the sizing below.

There were real SQL timeouts on the shared 8 GB machine. During failed Studio book writes the SQL Express memory grant wait reached 29 s (RESOURCE_SEMAPHORE, 27,664 KiB requested with about 4,176 KiB available). Similar pressure blocked the first two baseline setups. These are genuine failures, distinct from cancelled navigation. No timeout, retry, SQL setting or error policy was relaxed. Monitor SQL grants, storage and CPU independently, especially if the database shares host memory. The application estimates require separate capacity for SQL.

## RAM recommendation for one active couple

**Minimum practical application allowance 1 GiB. Prefer 2 GiB on Premium Windows, subject to provider confirmation.** Using the worst observed 518.3 MiB aligned peak leaves 505.7 MiB (49%) at 1 GiB and 1,529.7 MiB (75%) at 2 GiB. Maintain at least a third of the allowance as headroom during a provider load test. These are estimates for one LowResource heavy slot with ordinary interactive use. No quota was imposed during testing.

| Combined allowance | Daily | Media | Standard PDF | High-quality PDF | Concurrent heavy |
| --- | --- | --- | --- | --- | --- |
| 512 MiB | Fits sample | Fits sampled inputs | Thin margin | Exceeded | Exceeded |
| 1 GiB | Room | Room | Room | Practical minimum | Practical minimum |
| 1.5 GiB | Room | Room | Room | More headroom | Intermediate option |
| 2 GiB | Room | Room | Room | Preferred | Preferred |
| 2.5 GiB | Room | Room | Room | Extra reserve | Test denser layouts |
| 3 GiB | Room | Room | Room | Extra reserve | Test additional users |
| Above 3 GiB | No measured need | No measured need | No measured need | Profile outliers | Reassess for higher concurrency |

Daily browsing peaked near 130 MiB. The large image reached 185.7 MiB and standard print 374.2 MiB. Video ran inside the combined job. Larger inputs, many different photos on a single unsplit canvas, longer sessions, or extra simultaneous jobs can exceed these samples. Keep the embedded LowResource profile and full resolution. Measure again before increasing concurrency.

Kestrel API private bytes are only a proxy for the in-process IIS worker. The simultaneous totals include child tools. Confirm how MonsterASP.NET accounts for worker private bytes, working set, child processes and job object limits, as well as CPU time, process count, recycling, persistent disk and executable sandbox policy. Verify the [remaining hosting requirements](OC-MASTER-007.md#packaging-and-external-checks) on the actual service before relying on any tier.

## Reproduce

Use disposable clean checkouts, integrated Windows SQL Express with create/drop privileges, the [pinned toolchain](../baseline.md), Python with PyMuPDF, pillow-heif, Pillow, python-docx and zxing-cpp, sqlcmd, FFmpeg, FFprobe and a sandbox-capable Chromium. Keep output outside both repositories. No live screenshots, traces, request bodies or URLs. Use the backend commit pinned by that frontend. For a baseline replay use the two merged bases in a fresh scratch checkout and bring over the 04.1 instrumentation only (`scripts/live.ps1`, `tests/fixtures/backend`, `tests/live/phase04.live.spec.ts`, `scripts/resource-report.mjs`). Keep the base contracts and base builds. The old API supports the isolated Release workload. Use the original Phase 04 cases for the old browser flows.

Build the solution in Release, install with `npm ci`, build the matching Angular production and preview applications, and run the combined publish script with an empty destination. Start the matching test-only preview on loopback or let Playwright start it. Use the [synthetic fixture recipe](OC-FE-MASTER-006-resources.md) in a fresh shell. Keep the extra H.264 workload file in the browser fixture set only, separate from the backend suite's one-file-per-format directory.

```powershell
$env:OC_LOCAL_PUBLISH = Join-Path $root 'site'
$env:OC_PUBLISH_ENVIRONMENT = 'Development'
$env:OC_MEDIA_WORKER_READY = '1'
$env:OC_LIVE_FILTER = 'phase04.live.spec.ts'
$env:OC_LIVE_GREP = 'Release workload'
$env:OC_RESOURCE_FIXTURES = Join-Path $root 'synthetic'
$env:OC_SAMPLE_DIR = Join-Path $root ([guid]::NewGuid().ToString('N'))
# Set OC_STABILITY to 1 for the extended optimized run only.
./scripts/live.ps1 -BackendCheckout $checkout
node scripts/resource-report.mjs $env:OC_SAMPLE_DIR
python tests/fixtures/verify-album.py $env:OC_RESOURCE_FIXTURES (Join-Path $env:OC_SAMPLE_DIR 'album.pdf')
```

For ordinary browser cohorts unset `OC_LIVE_GREP`, `OC_RESOURCE_FIXTURES` and `OC_STABILITY`. Use fresh sample paths. Set `OC_VERIFY_HISTORY=1` only for the current Phase 04 cohort that creates the job. The original combined sessions hit rate limits. Separate `phase04.live.spec.ts` (first four tests with `OC_VERIFY_HISTORY=1`) from `Workspace reconnects` (without history), and split `phase03.live`, `studio.live`, `transport.spec` and `auth.spec|media.live|phase01.live` into fresh runs. Use `OC_LIVE_GREP` to select a named case when needed. Remove `OC_PUBLISH_ENVIRONMENT` for a separate strict Production check. Never assert encryption without operator evidence.
