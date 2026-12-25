# Creative Studio, playback and collaboration evidence

This report concerns WP-08 and WP-09 against backend `17991c3192276b26a006a90cf02048cd43e83631`. It covers a development-only study, isolated from the production entry point. The studio module, synthetic coastal drawing, two low-level noise samples and 17 KB local VP9 test pattern require no remote assets. Data-bound previews and QR codes are downloaded through the shared authorized client and object URLs are revoked when a page changes or access ends.

## Reproduce

1. Install the pinned Node and npm versions and run `npm ci`. Use `npm start` and visit `/dev/studio`. The coastal illustration is original vector artwork created for this test. The local media sample is a 1.5 second silent FFmpeg `testsrc2` fixture. The noise is generated from deterministic PCM bytes.
2. Run `npm run test:unit` for the schema, composition, URL, save ordering and player lifecycle tests. A smaller run of the framework-independent model and state checks is `npx vitest run --maxWorkers=1 src/dev/studio/design.spec.ts src/dev/studio/save.spec.ts`.
3. Run `npx playwright test studio --project=chromium --reporter=list`. Set `OC_CHROME=1` for an installed Chrome channel. Set `OC_STUDIO_EVIDENCE=1` to refresh only synthetic screenshots under this directory. The browser reports the scene and interaction timings. Manual checks include language switching, pointer and keyboard transforms, layer selection, paper format, sound controls and the zoom alternatives.
4. The disposable server setup in the repository README must be active for `npm run test:live -- studio`. Authenticated tests use isolated browser contexts with one account per partner plus a separate space. The harness derives temporary book, memory and media IDs at startup. Never reuse production records. Set `OC_PRINT_EVIDENCE` to a private temporary directory to compare `proof-a4.pdf` and `proof-browser.png` from the same synthetic revision. The private PDF and QR image do not belong in Git. Delete the isolated test output after review.

## Local measurements

The first successful local run used Windows, Chrome 159.0.8154.113, an Intel Core i7-6500U at 2.5 GHz, about 8 GB physical memory, a 1440 × 960 viewport and the Angular development build. The test generated 500 page records, a dense opening page with 500 short Latin and Arabic labels and 499 empty following pages. Seven page navigation buttons and one sheet were mounted. Navigation to the next sheet removed all 500 element buttons. The browser process shared this machine with other verification work.

| Observation | Single run |
| --- | ---: |
| Build model, render and wait for two animation frames | 415.7 ms |
| Keyboard move through validation and two frames | 173.7 ms |
| Reported JS heap before mount | 18,983,821 bytes |
| Reported JS heap after the edit | 23,200,651 bytes |
| Canvas 2D draw-only probe with the same 500 labels | 8.2 ms |

The final Playwright Chromium 161.0.8219.4 sample on the same host mounted the 500-page model and its 500-element first page in 279.5 ms. A keyboard edit took 135.4 ms and the 2D draw-only probe took 4.2 ms. Chromium reported the same coarse heap bucket of 15,200,000 bytes before and after. It cannot resolve an allocation delta at that granularity. These are individual observations under different host loads. They establish neither a latency guarantee nor real-phone performance.

Canvas draw time excludes validation, layout, accessibility and interaction. It cannot be compared directly to end-to-end DOM timings. Heap sampling is implementation-dependent. These observations do not establish sustained frame rate, memory limits or capacity for 250,000 elements. The backend snapshot cap prevents arbitrary dense full books. Profile a production-optimized renderer and keyboard editing on real phones before the product editor is accepted. Compare [the rendering decision](../adr/009-studio.md).

The focused Vitest run passed 11 checks across `design.spec.ts` and `save.spec.ts`. The first combined Chromium run passed three local Studio cases for keyboard, switching locale, drag, pinch, bounded page rendering and playback. Its fourth case timed out at the root navigation while the development server rebuilt. That issue occurred before SignalR negotiation. A browser protocol fixture is separate from the live API run.

| English | Arabic |
| --- | --- |
| [Desktop](studio-en.png) | [Desktop](studio-ar.png) |
| [Mobile](studio-mobile.png) | [Dense sheet](studio-dense.png) |

The desktop views preserve the book's placement, including the mixed-direction second line, while the inspector and page rail swap sides. At 390 px the toolbar wraps, the sheet stays centered and the inspector opens above the workspace. The visible video is silent and starts from a user gesture. No external video providers are embedded. The proof exercises playback exclusivity and page departure with synthetic tracks. It does not grant streaming rights or guarantee codec support on other platforms.

## Collaboration and print gates

The [transport decision](../adr/008-realtime.md) explains why a browser LongPolling header adapter is required. The deterministic SignalR route test serves the negotiation, hub handshake, presence completion, unread stream, version gap, logout and close over intercepted requests. It cannot prove authentication against ASP.NET. The dedicated live suite independently checks real negotiation and polling, same-head writes, exact replay, explicit conflict resolution, reconnect, denial and logout. Only method classes, booleans for header and query policy, and aggregate timings are reported.

The comparison fixture uses a 1000 × 1000 page centered on A4 at scale 0.21 mm/unit, with 43.5 mm of vertical padding. The ellipse starts at 21 × 58.62 mm, the orange star rotates 15° about its center, and the mixed title rotates 3°. The square QR begins at 21 × 184.2 mm and measures 50.4 mm. The proof fetches a current authorized PNG, a revision-selected backend PDF and the original design, then checks old-revision authorization, reference revocation and download revocation. Inspect Arabic joining, diacritics, literal text, clipping, layer order, white margins and contrast before signing off. Paper scans, provider rights, font licensing and physical devices require independent evidence.

## Executed comparison · 2026-12-25

The final full disposable run passed six of six live cases in 37.5 seconds. Synthetic run 3d4c435529b744358ebefe02ae4355b0 used book 01a2adb9-423f-7e14-be6e-a251ef64b2b8 for the partner race. The print test created its own same-run book and compared revision 1 before advancing to a later title. All identifiers have expired with fixture deletion. The two Chromium contexts took 2,520 ms together to establish the measured connection state. The previous successful observation took 7,771 ms on the same machine. Neither number estimates production latency.

| Check | Observed |
|---|---|
| Redacted hub traffic | POST negotiate, GET and POST long poll, DELETE long poll. All inspected requests carried authorization. Zero query-token occurrences. |
| Concurrent changes | Same version yielded 200 and 409. Replaying the winning UUID and unchanged body returned the same receipt. Browser conflict review, explicit reconciliation, reconnect and missed-version catch-up passed. |
| PDF | One 29,529-byte A4 page, 594.96 × 841.92 pt. Rendered with `pdftoppm -singlefile -scale-to 850 -png proof-a4.pdf print`. |
| Visual comparison | The 348 × 491 browser sheet and 601 × 850 raster show the same green ellipse, gold star above its right edge, rotation and ordering. The rotated mixed title retained joined Arabic, diacritics, Arabic digits and Latin text without visible clipping. The browser selection outline is absent in print. |
| QR | Both images show a fully contained, unrotated black-on-white square, including white margins. Approximate sides of 83 and 144 pixels agree with 50.4 mm after scaling. This was a digital inspection only. |
| Current access | Owner could read the older snapshot after the new save. The other space received 404. Revocation denied subsequent QR resolution and PNG reads and disabled the export download. |

Only the synthetic, public-safe Studio screenshots are versioned. The live comparison files were written to the private OC_PRINT_EVIDENCE directory and can be regenerated by the [disposable run](../../README.md). The proof does not cover physical printing, a camera scan, production provider reliability, a full editor or simultaneous merge.
