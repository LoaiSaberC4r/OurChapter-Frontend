# Live resource transport

The v1 hub authenticates the Authorization header and closes connections at authentication expiry. Browser WebSocket and EventSource APIs cannot set a custom Authorization header. A token in a query string is unacceptable. The client uses @microsoft/signalr 10.0.11 with HTTP negotiation and LongPolling only. It does not fall back to another transport.

The isolated HttpClient adapter in `src/app/core/realtime/header-transport.ts` restricts the origin, mount path and query names before requesting a bearer. It omits cookies, disables caching and rejects HTTP and SignalR negotiation redirects. It handles the SignalR cancellation protocol, request timeout and non-success status codes. Logs are disabled. The opaque SignalR connection ID is protocol metadata. Never collect full URLs, headers, payloads or connection IDs for diagnostics.

The subscription owns a lifecycle epoch and access-token generation. Rotation closes the old subscription and starts a fresh one. A new resource replaces the old connection. An initial failure or disconnect has at most four retries with delays of 0.5, 1.5, 4 and 10 seconds, with session revalidation and a fresh negotiation on each attempt. Each subscription re-fetches committed state, catches up on book revisions in pages of 100 and streams unread counts. A memory subscriber must supply a callback that reloads its currently authorized memory. Denial and session teardown discard private data.

`Subscribe` and `SubscribeMemory` return the distinct user count at that instant. A version-zero `joined` or `left` hint has no count or identity. Invalidate the displayed count and offer an explicit reconnect. Repeated automatic re-subscription would itself cause leave/join events. The API has no free-standing read-only presence refresh operation. Collaboration remains advisory and cannot resolve write conflicts.

For the actual experimental outcome and next-stage constraints see [Studio and collaboration evidence](../pocs/studio.md).
