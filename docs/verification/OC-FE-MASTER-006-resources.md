# Release memory and workload results

26 December 2026 · Windows x64 · backend `ab526baba05c008aaee21a44eab2d3391e336dd8` · disposable SQL Express

**Plan for at least 2 GiB of app and tool memory for this workload, preferably 3 GiB.** A 25-page high-quality photo export alongside a video upload and browsing reached **1,733.5 MiB** in a single snapshot. At that point the API held 1,280.7 MiB private and the browser tree 452.8 MiB. FFmpeg was not resident in that sample. Work was submitted concurrently. None of the snapshots showed simultaneous nonzero FFmpeg and Chromium private bytes. The embedded worker can serialize stages. Adding their independent maxima would overestimate observed use.

| App and child-process allowance | Local interpretation |
|---|---|
| 512 MiB | Covers light browsing but fails the measured print workload. |
| 1 GiB | Below the API private peak alone. |
| 1.5 GiB | About 198 MiB short of the observed combined peak. |
| 2 GiB | Smallest listed candidate with room for that peak. About 315 MiB remains, a thin 15% of the allowance. |
| 3 GiB or more | Preferred initial allowance with about 1,339 MiB free at the observed peak. Consider higher capacity for overlapping jobs or more concurrent users after a provider load test. |

These estimates assume 1 GiB equals 1,024 MiB. Provider limits remain unverified. Confirm whether the provider counts child processes, uses private bytes or resident memory, enforces a job object limit, and charges CPU, temporary storage or the database separately. Keep .NET 10, the existing embedded LowResource profile and full media quality. Confirm AlwaysRunning, long-poll support, executable permissions and encrypted persistent storage. Monitor retained memory and PDF backlog before increasing concurrency. No application pool was capped or recycled manually during a workload.

## Published process observations

[Live scenarios](../../tests/live/phase04.live.spec.ts) ran with a founder and partner plus an outsider, shared and locked media, a tagged memory, comments, favorites, reactions, notifications, a sealed capsule and a restored copy. The repeated route cycle visited the gallery, detail, journey and inbox. The simple PDF used the seed book. The heavy job used 25 pages referencing four synthetic photos, including a 4608 × 3456 JPEG. The concurrently submitted video was an eight-second 1280 × 720 H.264 test pattern. Audio playback verified an authenticated partial MP3 response after WAV processing.

All memory fields are MiB. The concurrent columns are process-tree private bytes. CPU seconds cover the API alone. A short stage with a single sample gives a point observation only.

|Stage|Samples|Seconds|CPU s|Private p50|Private max|RSS max|Managed max|FFmpeg max|Chromium max|Concurrent p95|Concurrent max|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|startup|14|3.7|6.4|33.8|63.7|151.0|33.8|0.0|0.0|63.7|63.7|
|idle|15|4.2|1.8|71.9|79.1|174.0|39.6|0.0|0.0|79.1|79.1|
|login|4|1.2|0.5|92.6|92.7|207.9|25.7|0.0|0.0|92.7|92.7|
|gallery|8|2.3|1.8|92.8|93.5|211.3|35.4|0.0|0.0|93.5|93.5|
|search|1|0.3|0.3|93.5|93.5|211.9|37.5|0.0|0.0|93.5|93.5|
|timeline|3|0.8|0.6|91.5|91.7|210.3|40.1|0.0|0.0|91.7|91.7|
|category|4|1.1|1.0|96.4|96.9|217.4|41.5|0.0|0.0|96.9|96.9|
|book|4|1.1|0.9|97.7|97.7|219.5|42.9|0.0|0.0|97.7|97.7|
|bulk|10|2.8|2.0|99.2|99.2|225.2|47.8|0.0|0.0|99.2|99.2|
|collaboration|50|14.1|8.2|108.7|110.0|240.0|63.5|0.0|0.0|109.9|110.0|
|detail|5|1.5|1.0|95.2|99.1|225.9|45.2|0.0|0.0|99.1|99.1|
|notifications|4|1.1|0.7|108.9|108.9|238.3|57.0|0.0|0.0|108.9|108.9|
|discovery|9|2.5|2.1|109.7|111.4|243.7|65.7|0.0|0.0|111.4|111.4|
|capsule|20|5.5|1.7|111.8|112.1|246.6|54.5|0.0|0.0|112.0|112.1|
|mixed|21|5.8|1.9|111.1|111.1|247.3|46.3|0.0|0.0|111.1|111.1|
|dashboard|6|1.7|0.7|105.9|105.9|242.4|49.4|0.0|0.0|105.9|105.9|
|photos|14|3.9|1.5|110.9|110.9|248.2|36.2|39.2|0.0|150.1|150.1|
|large|14|3.9|1.4|113.5|113.5|251.3|46.2|67.8|0.0|181.3|181.3|
|audio|6|1.7|0.5|110.6|114.0|252.1|53.5|12.8|0.0|126.8|126.8|
|normal|15|4.2|1.2|112.7|112.8|251.3|45.4|0.0|0.0|112.8|112.8|
|pdf|36|10.3|3.2|111.2|114.6|263.8|48.4|0.0|247.0|355.4|358.5|
|heavy|111|34.9|12.9|1197.6|1280.7|809.4|1002.3|109.8|497.1|1687.1|1733.5|
|repeat|25|7.1|2.0|1199.7|1210.4|762.3|745.3|28.9|0.0|1227.0|1228.6|
|settle|22|6.1|0.5|1147.0|1147.0|742.6|710.8|0.0|0.0|1147.0|1147.0|
|restart|12|3.1|5.9|34.1|66.1|154.9|34.3|0.0|0.0|66.1|66.1|
|recovered|12|3.3|3.9|84.5|84.5|183.3|45.5|0.0|0.0|84.5|84.5|
|overall|814|232.2|83.4|105.1|1280.7|809.4|1002.3|109.8|497.1|1511.1|1733.5|

Included in overall totals are fixture setup, preview startup, quiet intervals and test transitions. The mixed row includes recovery with a partner rejection. The app used 73.6 CPU seconds before restart with 37/25/19 generation 0/1/2 collections and another 9.8 seconds with 5/2/1 collections after restart. The Windows process high-water working set was 819.5 MiB. The last pre-restart sample still held 1144.2 MiB private and 710.8 MiB managed after about six seconds of rest. The warm process reached 84.5 MiB private after a successful authenticated read. The short rest cannot establish a leak or a long-run equilibrium.

| Action | Observations | Wall time |
|---|---:|---|
| Completed successful HTTP GET | 501 | median 15 ms, p95 174 ms |
| Other completed successful HTTP methods | 98 | median 44 ms, p95 294 ms |
| Navigation to mounted UI | 17 | median 126 ms, p95 601 ms |
| Three photo uploads to ready | 1 batch | 3.87 s |
| Large photo to ready | 1 | 3.99 s |
| WAV processing | 1 | 1.61 s |
| Simple PDF | 1 | 10.36 s |
| High-quality album PDF under load | 1 | 31.01 s |
| Video to ready under load | 1 | 35.05 s |
| Two more photo and navigation cycles | 2 | 1.67 and 3.72 s for uploads |

The middleware printed four InvalidOperationException diagnostics on rapid navigation reads. The independent end-of-request recorder counted 13 aborted requests (499), no completed 5xx responses and no 429 in this cohort. It collected no URLs or IDs, so the individual exceptions cannot be correlated conclusively. A separate earlier pass with two simple PDF jobs reached only 394.4 MiB concurrent. That run was insufficient to size high-quality image printing.

## Complementary scenarios

The six-test identity and media cohort reached 109.8 MiB API private, 243.8 MiB sampled RSS, 59.8 MiB managed, 42.5 MiB media tools and **142.6 MiB** simultaneous private usage. Its 423 successful reads had median/p95 times of 20/184 ms. The remaining 115 successful requests had median/p95 times of 61/590 ms. This fixture includes FFmpeg processing, range playback, resumption and reauthentication.

The eight-test memory, transport and studio regression cohort reached 396.9 MiB concurrent during its run including PDF rendering. The API peaked at 131.8 MiB private and 277.2 MiB sampled RSS. Its HTTP recorder saw 395 successful GETs and 123 other successful requests. Two middleware SQL exceptions were logged during memory reads. End-of-request records showed 12 aborted requests and no completed 5xx responses.

| Regression stage | Samples | Seconds | API private peak MiB | API RSS peak MiB | Managed peak MiB |
|---|---:|---:|---:|---:|---:|
| Create | 8 | 2.3 | 116.7 | 238.6 | 44.7 |
| Edit | 6 | 1.7 | 117.3 | 240.2 | 65.1 |
| Restore | 5 | 1.4 | 124.6 | 247.3 | 71.7 |
| Grouping | 20 | 5.9 | 123.5 | 247.1 | 68.8 |
| Replay | 6 | 1.7 | 126.6 | 254.8 | 45.8 |

A separate server integration benchmark populated 1,000 memories and verified a 500-page PDF. It recorded 22.74 s draining that queue, 24.02 s for 12 photo uploads and derivatives, and 19.99 s for export, download and inspection of a 25-page album. This benchmark ran inside the test host, so its process data is excluded from the RAM recommendation.

## Reproduce on Windows

Use a throwaway local PowerShell session, a current Chrome, .NET 10 SDK, local integrated SQL Express with create/drop privileges, sqlcmd, FFmpeg and FFprobe (tested with 9.1), Python with python-docx, pillow-heif, PyMuPDF and Pillow. Follow the [README](../../README.md) to install with the two pinned toolchains, verify the frontend and prepare the clean, built, detached backend clone in `$checkout`. Run the commands below in the frontend root. Use the approved checkout for both the DLL and EF script. Never point the fixture at a hosted site.

```powershell
$root = Join-Path $env:TEMP ("oc-release-" + [Guid]::NewGuid().ToString("N"))
$env:OC_LOCAL_PUBLISH = Join-Path $root 'publish'
$env:OC_RESOURCE_FIXTURES = Join-Path $root 'synthetic'
$env:OC_MEDIA_WORKER_READY = '1'
$env:DOTNET_PROCESSOR_COUNT = '2'
$env:OC_FFMPEG = (Get-Command ffmpeg.exe).Source
$env:OC_FFPROBE = (Get-Command ffprobe.exe).Source
$env:OC_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
Push-Location $checkout
try { dotnet tool restore } finally { Pop-Location }
& "$checkout/scripts/publish-monsterasp.ps1" -FrontendPath (Get-Location).Path -OutputDir $env:OC_LOCAL_PUBLISH
./tests/fixtures/upgrade.ps1 -MigrationFile (Join-Path $root 'migrate-ourchapter.sql')
python "$checkout/scripts/media-fixtures.py" $env:OC_RESOURCE_FIXTURES --large
& $env:OC_FFMPEG -nostdin -loglevel error -f lavfi -i testsrc2=size=1280x720:rate=24 -t 8 -c:v libx264 -threads 2 -preset veryfast -pix_fmt yuv420p -movflags +faststart "$env:OC_RESOURCE_FIXTURES/workload.mp4"
$env:OC_PUBLISH_ENVIRONMENT = 'Development'
$groups = @('phase04.live.spec.ts','phase03.live|studio.live|transport.spec','auth.spec|media.live|phase01.live')
foreach ($filter in $groups) {
  $env:OC_LIVE_FILTER = $filter
  $env:OC_SAMPLE_DIR = Join-Path $root ([Guid]::NewGuid().ToString('N'))
  ./scripts/live.ps1 -BackendCheckout $checkout
  if ($LASTEXITCODE) { throw 'Investigate this cohort before using its measurements' }
  node scripts/resource-report.mjs $env:OC_SAMPLE_DIR
}
```

To test the Production startup gate, use a fresh sample directory and remove `OC_PUBLISH_ENVIRONMENT` before invoking the harness. That path enforces verified encrypted SQL transport. Use a new directory for each run and no other listener on ports 4200, 5188 or 5189. Keep all site outputs, SQL, media and raw samples outside Git. Only the fixture creates and removes its unique databases and private roots. Static package checks do not deploy the site.

## Measurement method

* [Startup hook](../../tests/fixtures/backend/StartupHook.cs) loaded only into the actual published .NET Release child. [Harness](../../tests/fixtures/backend/Program.cs) starts local Kestrel with external settings, environment overrides, Embedded LowResource, a two-processor runtime hint, SQL Express, isolated media and key directories, an ephemeral test certificate and outbound mail disabled. Storage and backup confirmations in the fixture are simulated configuration. The real hosting platform still has to satisfy them.
* The production HTML shell and boundary checks use published wwwroot. Browser workflows use the Angular preview proxy and the same published API. The fixture uses Development to support local SQL. There was no IIS worker or provider quota to measure. The ASP.NET runtime is the Release binary.
* Windows snapshots approximately every 250 ms plus sampling cost. Memory in MiB, CPU in process seconds. Managed is GC.GetTotalMemory(false). Process RSS includes resident shared pages. Private bytes include the managed heap. Each concurrent sample adds that instant's API private bytes, descendant FFmpeg/FFprobe private bytes and Chromium tree including the Node driver. The table reports sample percentiles and maxima. No addition of separate maxima, managed to private, or working set to private. SQL Server, test driver, frontend build, test browser, OS and IIS overhead are outside the totals. Short child processes can be missed.
* Startup includes readiness and routing probes. Idle is a short initialized interval. Warm restart stops the server, retains its data and keys, then checks readiness and a signed-in read. The separate phase labels include wall time, background work and possible boundary jitter. HTTP durations may include long polling. Action durations include client waits and media or export polling. No load extrapolation from a single latency sample.
