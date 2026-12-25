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

No file, command body, retry handle or token is written to durable browser storage. The optional checkpoint API hashes a file in bounded blocks and can verify a reselected file when the calling workflow still has an explicit checkpoint. The server has no upload-discovery endpoint and the library stores no checkpoint after reload. Without one, the safe fallback is a new selection and upload. A media read chooses exactly one mode. A small whole response is capped at 8 MB and ranges at 4 MiB, including early cancellation during download. Protected URLs are object URLs with explicit release and lifecycle cleanup. Revocation cannot recall prior downloads.

The development-only `/dev/transport` harness accepts generated test files and an authenticated resource ID. It exercises upload, status, retry, cancellation, preview, partial read and sequential MP3 MediaSource playback. It never places bearer tokens in resource or player URLs. Playback follows a gesture. The player fetches bounded authorized chunks, prunes previous buffered media and stops on denial, leave or logout. Browser support for audio/mpeg MediaSource is detected before offering the control. The server's ordinary MP4 derivative is not known to be fragmented for MediaSource. This proof covers audio and bounded video byte transport only. A deployable segmented video player requires a validated container/codec strategy and browser matrix.

## Tests and reproduction

Use `npm run contracts:check`, `npm run test:unit` and `npm run test:e2e -- --project=chromium transport.spec.ts`. Browser tests create synthetic byte payloads, a generated one-pixel JPEG and approximately two seconds of low-amplitude pink noise. The noise contains no music or speech. To regenerate it from a clean fixture directory with FFmpeg use the line below.

```text
ffmpeg -f lavfi -i anoisesrc=d=2:a=0.002:c=pink:r=44100:s=59 -ac 1 -codec:a libmp3lame -b:a 48k -write_xing 0 -id3v2_version 0 -map_metadata -1 tests/fixtures/noise.mp3
```

The deterministic browser fixture checks bytes and offsets, interruption, retry, acknowledged cancellation, status 206, denial, URL release and actual MP3 decoding over multiple synthetic ranges. It does not establish server behavior. On the disposable live setup run `npm run test:live -- transport.spec.ts` to exercise actual protected reads, different-space denial and real upload boundaries through the proxy. The separate ready/preview probe requires an active scanner and derivative worker with `OC_MEDIA_WORKER_READY=1`. A missing scanner is a processing blocker. The upload boundary test stops at server-confirmed processing. The verification report distinguishes executed and blocked checks.

The full 2026-12-25 disposable run passed all three transport cases. With ClamAV 1.5.5, verified daily/main/bytecode databases and FFmpeg/ffprobe 9.1 on PATH, a separate generated 80 × 80 PNG reached ready and loaded through an authorized object URL. Another space was denied the seeded private range. Pause, acknowledged cancellation, an authoritative 4,194,304-byte offset and a ten-byte tail were observed through the live proxy. The synthetic text boundary case stops at processing. Its subsequent worker rejection is not counted as successful media processing. The independent loopback wire test verifies browser-computed Content-Length on a full chunk and a five-byte tail. Playwright interception alone does not expose this forbidden browser-managed header.

The production delivery format for arbitrary large video still needs a compatible fragmented stream or approved alternative if continuous playback is required. Do not fall back to a token in a URL, an unbounded download or an unauthorized static file. The bounded MediaSource MP3 proof and the live PNG/range checks have different coverage.
