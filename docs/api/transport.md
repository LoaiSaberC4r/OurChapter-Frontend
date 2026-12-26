# REST and private media

The [coverage ledger](operation-coverage.csv) lists one row for every operation in the backend inventory. Route references are planned consumers. They do not register production screens. Use `ApiClient.request` for the body, or `ApiClient.response` for headers and status. The response adapter validates a supplied Location before handing it to a caller. Empty 200 and 202 responses yield null. The SPA deliberately uses the same origin, including the development proxy. The current backend CORS configurator allows methods and request headers but does not expose Content-Range, Location or X-Correlation-ID for cross-origin browser readers. A split-origin deployment needs an approved contract and configuration review.

```ts
const request = api.request('GET /api/v1/memories', {
  query: { Tags: ['travel', 'spring'], Offset: 0, Limit: 30 },
});
const receipt = api.response('POST /api/v1/exports', {
  body: { kind: 'personal', operation: crypto.randomUUID() },
});
```

URL expansion accepts the declared template and exact case-sensitive query keys. Route segments reject delimiters. Requests omit ambient credentials, disallow redirects, set no-store, and pass through session policy. Only ordinary reads get bounded transient retries. 429 honors Retry-After with a one minute cap. A command ticket from `Commands.prepare` is available only for operations declaring an operation UUID. It snapshots the request before sending and allows at most one explicit exact replay after an uncertain outcome. A changed head, a conflict, loss of the original in-memory payload or loss of authority requires reconciliation. Do not submit a fresh UUID as an automatic fallback.

`Jobs.watch` starts from a receipt ID, pauses reads when hidden, and bounds polling. Generation, import, reversal and bulk operations use the committed item pages in groups of 100. A completed job with mismatched counts or non-successful items yields partial. Pending, running, retry-scheduled and cancel-requested remain nonterminal. Exports report queued, ready, expired, revoked or failed. Call the endpoint-specific cancel or retry separately when supported and re-read the status. A cancel response is not a rollback. Pagination adapters translate real offset, limit, after or before cursors and reset on filter changes. A scoped list deduplicates by ID and clears on disposal or context change.

## Media boundaries

`Uploads.select` validates 1–20 descriptors and requires an explicit scope. Limits match StorageLimits, Asset.Start and the media processor. They are 25/500/100/50 decimal MB for photo/video/audio/attachment, 1,800 seconds for a flagged voice recording and 4,194,304 bytes per chunk by default. Lower server limits still apply and the caller can choose smaller chunks. Two files per batch can be active. Files are immutable Blobs. The browser creates Content-Length from each slice. Progress is the acknowledged position. GET status after interruption either confirms the prior offset or the newly committed slice. The server compares the stored chunk hash on a replay. Unknown offsets and invalid state transitions fail closed. Failed processing alone enables the retry route. DELETE acknowledgement is required for cancelled. Only ready and authorized duplicateOf references can be consumed.

No file content, command body, retry handle, or auth token is written to browser storage (`localStorage` and `sessionStorage` remain free of session or media secrets). For upload continuity across refreshes, tab closures, and restarts, `UploadCheckpointStore` stores only minimal non-secret recovery metadata (`id`, `scope`, `size`, `mime`, `chunkBytes`, SHA-256 `fingerprint`, `filename`, owner `userId`, `spaceId`, and TTL) in IndexedDB, cleared automatically on completion, cancellation, expiry, denial, or explicit logout. Reselecting the original file verifies identity before resuming from the server-confirmed offset. A media read chooses exactly one mode, refreshes expired access tokens transparently via single-flight refresh on idempotent `GET /media/{id}` range reads, caps whole responses at 8 MB and ranges at 4 MiB, and releases protected object URLs on close or access loss.

The backend produces fragmented MP4 playback derivatives with `global_sidx` (`video/mp4`) and MP3 audio derivatives (`audio/mpeg`). `RangePlayer.attachProgressive` streams both via `MediaSource` (or Safari `ManagedMediaSource`) using bounded authenticated HTTP 206 Range requests, begins playback after the first chunk before full download, supports direct `sidx` fragment seeking without downloading skipped middle ranges, prunes old buffered media behind the playhead, and falls back to bounded protected range download only when MSE is unavailable or a container is non-fragmented. Never place bearer tokens in URLs or expose public static asset URLs.

## Tests and reproduction

Use `npm run contracts:check`, `npm run test:unit` and `npm run test:e2e -- --project=chromium transport.spec.ts`. Browser tests create synthetic byte payloads, a generated one-pixel JPEG and approximately two seconds of low-amplitude pink noise. The noise contains no music or speech. To regenerate it from a clean fixture directory with FFmpeg use the line below.

```text
ffmpeg -f lavfi -i anoisesrc=d=2:a=0.002:c=pink:r=44100:s=59 -ac 1 -codec:a libmp3lame -b:a 48k -write_xing 0 -id3v2_version 0 -map_metadata -1 tests/fixtures/noise.mp3
```

The deterministic browser fixture checks bytes and offsets, interruption, retry, acknowledged cancellation, status 206, denial, URL release and actual MP3 decoding over multiple synthetic ranges. On the disposable live setup, `./scripts/live.ps1` runs the real backend with `Worker:Mode=Embedded` and FFmpeg/ffprobe (ClamAV removed) to verify protected reads, cross-space denial, real upload boundaries, fragmented MP4 progressive MSE playback + seek, and persistent upload recovery across page reload.
