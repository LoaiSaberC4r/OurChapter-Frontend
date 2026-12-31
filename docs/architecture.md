# Feature-first Angular with domain boundaries

The browser entry validates configuration and loads the dictionaries before bootstrap. Composition wires the router, localized titles, interceptors and lazy shells. Route containers own navigation and orchestrate facades. A view receives immutable inputs and emits an intent. The generated inventory describes the wire. It contains no product behavior.

```text
main → composition → lazy layout / feature routes
                         ↓              ↓
                   shared UI ← page / scoped state → domain public API
                         ↓              ↓                ↓
                   shared utils      core IO  ←──────────┘
                                        ↓
                                 generated contracts
dev entry → catalog / proof routes → reviewed application APIs
```

| Importer | Permitted application dependencies |
|---|---|
| Composition | Core providers, layouts, shared and lazy feature route files |
| Layout | Layouts, core, shared, domain index when necessary for navigation |
| Feature | Own internals, other explicit feature or domain indexes, core, generated, shared |
| Domain | Own files, generated, pure shared utilities, core http/config/operations/media-transport/realtime |
| Core | Core, generated and pure shared utilities |
| Shared | Shared, Angular/CDK, approved Lucide, RxJS and runtime helpers |
| Generated | Generator-owned emissions |
| Development | The application APIs and other development files. Application imports back into development are forbidden. |

Introduce features only with approved screens. A slice owns feature.routes.ts, pages, components, scoped state, private data access and optional models. Promote a capability to domains only for genuine reuse. Re-export named facade functions and models through its index. No cross-domain exception is authorized. For example, a book page may use a media facade from a domain index. A shared card must accept an already-authorized preview and emit close. It cannot inject SessionCoordinator. A domain adapter may call ApiClient but cannot depend on a page, shell or dialog. Use typed DTOs directly unless a view transformation adds information.

## Public seams

- [SessionCoordinator](../src/app/core/auth/session.ts) owns login, cooperation, refresh and revalidation. [AdminPermissionsService](../src/app/core/auth/permissions.ts) loads authoritative current-user grants from `GET /api/v1/me/permissions`, [FeatureAvailabilityService](../src/app/core/features/feature-availability.ts) loads effective feature switches from `GET /api/v1/me/features`, and [authorize](../src/app/core/auth/guards.ts) returns a URL tree for denied navigation while administrative endpoints independently enforce grants server-side.
- [Lifecycle](../src/app/core/auth/lifecycle.ts) invalidates private consumers and their outstanding callbacks. [ApiClient](../src/app/core/http/api-client.ts) selects operation and typed parameters, enforces origin and separates response metadata from bodies. See [transport](api/transport.md) for Commands, Jobs, pagination and binary media.
- [I18n](../src/app/core/i18n/i18n.ts) owns language, direction, formatting and account zone. Presenters receive translated labels or neutral inputs. [Shared controls](ui-ux/design-system.md) expose keyboard and pointer interactions.
- [Realtime](../src/app/core/realtime) owns connections and cancellation. Studio serialization, editing and synthetic adapters stay in [development](../src/dev/studio). The public site has no eager use for those features.

The compiler-based [checker](../scripts/architecture.mjs) resolves TypeScript paths, static and dynamic edges, type imports and re-exports before checking layering and cycles. Generated integrity is independently checked against refreshed inputs. Run test:checks for deliberately illegal imports and language fixtures. The production configuration does not depend on the development entry. The browser budget also inspects built files. Never hide a violation in an unreviewed barrel or exception.

## Decision records

1. [Stack, Wasla and dependency boundaries](adr/001-stack-and-boundaries.md)
2. [Contract generation and isolation](adr/contract-generation.md)
3. [Ephemeral sessions and defense in depth](security/session-and-data-lifecycle.md)
4. [Localization, directions and dates](adr/004-localization.md)
5. [Editorial design](adr/editorial-ui.md)
6. [SignalR](adr/008-realtime.md)
7. [Studio engine](adr/009-studio.md)

## Phase 05 book routes

The lazy books feature owns the shelf, wizard, Studio, reader, history and publishing surfaces. The public QR entry resolves a validated identifier only after authentication. Document-scoped components are recreated on ID changes. A Surface owns cancellable requests, and Draft keeps the current immutable scene, bounded undo and a single in-flight command in memory. The physical canvas uses saved coordinates independent of interface direction. The reader selects a row from the scoped manifest and requests only visible pages. The server remains the authority for media availability, grants, job outcomes and conflicts. See [decisions and limits](verification/OC-MASTER-008.md).
