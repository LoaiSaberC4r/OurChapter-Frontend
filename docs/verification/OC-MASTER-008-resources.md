# Phase 05 application memory and print quality

The simultaneous workload reached **520.9 MiB** of sampled private memory. This was one local Release run with one embedded LowResource heavy slot. It does not establish hosted capacity or a limit.

## Setup

Windows 10 Pro, Intel Xeon E5-2630 v3, 16 GiB installed, SQL Express, .NET SDK 10.0.302 for the backend, Chrome 159.0.8154.113, FFmpeg 9.0. Follow the [Phase 04.1 procedure](OC-MASTER-007-resources.md#reproduce) with the new backend pin and the existing [combined test](../../tests/live/phase04.live.spec.ts). Use a fresh disposable published site under TEMP, Development configuration, local Kestrel, no real mail or media, and OC_STABILITY unset. The local package was built at backend a763b1d before a documentation-only commit. The test uses the existing Phase 04 journey routes. The packaging script checked the IIS file and created an idempotent SQL script outside Git. The local fixture tested 20 SPA links including Studio, historical versions, export and QR. It checked the service worker, missing script, and API authorization boundaries separately.

A browser cycled between the memory list, detail, journey and notifications. A partner queued a 25-page high-quality A4 PDF and submitted eight seconds of H.264 test video at 1280 × 720. One lane serialized heavy work. The four source JPEGs were three 3000 × 2000 images and one 4608 × 3456 image. The large image here was 15,164,988 bytes. The previous hardware, runtime versions, host load and JPEG byte counts differ, so the figures below are descriptive. The run did not cap memory.

| Stage | Samples | Peak MiB including children | Notes |
|---|---:|---:|---|
| Startup | 14 | 76.7 | 3.7 s of recorded samples |
| Large image | 14 | 175.9 | 3.90 s to ready |
| Normal browsing | 16 | 112.9 | Five navigations, 142–471 ms |
| Standard PDF | 20 | 370.0 | 5.85 s to ready |
| Combined | 84 | 520.9 | 488.1 MiB p95, 459 intercepted SQL commands, 118.7 MiB temporary peak |
| PDF download | 6 | 143.7 | 124,502,828 bytes |

At the combined peak the API including the embedded worker used 193.3 MiB, the renderer and its driver used 327.6 MiB, and FFmpeg used zero. The independent FFmpeg peak was 115.0 MiB. The total is computed at matching timestamps by the [report script](../../scripts/resource-report.mjs), using the [startup hook](../../tests/fixtures/backend/StartupHook.cs) with a target interval of 250 ms. Shorter peaks may be missed. SQL Server, OS, the client browser and test runners are excluded. The combined PDF was ready in 22.001 s, video in 26.111 s and the four concurrent navigations took 61–204 ms. The [album inspector](../../tests/fixtures/verify-album.py) confirmed all 25 extracted JPEGs matched the source bytes. At five minutes of rest the API used 134.6 MiB private memory with zero sampled temporary files. The restart readiness check and authenticated read passed after the workload. This does not test a crash during a write or render. The rest interval was also used for client-side code checks on this shared computer.

## Planning estimate

The measured peak is 7.2 MiB above the earlier 513.7 MiB simultaneous sample and 2.6 MiB above the earlier 518.3 MiB high-water mark. The second historical number came from repeated exports without video. For this single-couple workload, a provisional **1 GiB minimum** leaves about 503 MiB (49%) above the sample. **2 GiB preferred** leaves about 1,527 MiB (75%). A 512 MiB allowance is below the observed sample. These are planning estimates for the application and its children only. No subscription changes or deployment.

**Unverified on MonsterASP.NET.** Verify process and child limits, memory accounting, recycling, AlwaysRunning, WebSockets, startup and job recovery, SQL connectivity and encryption, private volume guarantees, executable policy, fonts, Chrome and FFmpeg under the actual IIS identity. Retain the bounded worker setting and validate with provider telemetry before relying on a quota. Longer sessions, other tenants, denser books, device memory and frame losses remain unmeasured.
