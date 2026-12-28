# OC-MASTER-009 · Phase 05.1 completion

The reviewed bases are frontend `main` (`271fbe1b0f23468f34af24c95ea14e86d9c1d8fd`, PR #7) and backend `master` (`da3e76a1ed68aa0e6902fb3243840ea6d178772e`, PR #9). The new [contract pin](../contracts/baseline.json) points at `f38d23dcaa4efaa2aeb00ef9f36267720a7a6bb8` on `codex/oc-be-012-phase-05-1-studio-completion` with 222 REST operations and 141 schemas. See [Phase 05.1 verification ledger](verification/OC-MASTER-009.md), [resources report](verification/OC-MASTER-009-resources.md), [API matrix](verification/OC-MASTER-009-api.csv), [requirements matrix](verification/OC-MASTER-009-requirements.csv), and [visual matrix](verification/OC-MASTER-009-visual.csv). Historical baselines follow intact.

# OC-MASTER-008 · Phase 05 draft

The reviewed bases are frontend `029a4dd3e8e956066064498e8d9a5258482109da` and backend `47bfb78bec9b72650f56ca5ffacc3ed6500e7774`. The new [pin](../contracts/baseline.json) points at `3213134c48228525a6aadbb7b4655b3ae998d9b8` with 222 operations. The [Phase 05 ledger](verification/OC-MASTER-008.md) lists implemented scope and remaining gates. Prior baselines follow.

# OC-MASTER-007 baseline

The owner authorized both repositories. Frontend base `d33712b628d6fb4936fa1ee6f8e6b88170c6ed66` and backend base `f2acd8d2b6650e8b0858727997d562060d561c90` were clean and matched the merged remote branches. The reviewed [contract pin](../contracts/baseline.json) is `7e24d9e0130acf6e3a8b7365330897ce15516d88` with 216 operations. See [verification](verification/OC-MASTER-007.md). Earlier entries describe their own releases.

## OC-FE-MASTER-006 baseline

The owner authorized both repositories for Phase 04. The frontend started at `0d718967ebb8e0ffdd1fcb84272429f4b56acbbe` and the server at `52979db7e5994497c939c0a703dd477f6bab9ca7`. The reviewed backend for this delivery is `ab526baba05c008aaee21a44eab2d3391e336dd8`. [Contract fingerprints and pin](../contracts/baseline.json) cover 209 operations. See [current verification](verification/OC-FE-MASTER-006.md). Earlier entries below describe their own releases.

## OC-FE-MASTER-001 baseline

Checked on 2026-12-25. The owner explicitly authorized a new local sibling checkout at `C:\Users\louay\Desktop\MyProjects\OurChapter-Frontend`. Git started with an unborn `codex/oc-fe-master-001` branch, no remote and no previous frontend files. The product repository was clean on master. No branch was created there.

## Evidence and precedence

| Input | Revision or fingerprint |
|---|---|
| Pasted front-end master task, revision 1.0, including Appendix A | SHA-256 `90349b6ce808bc29d5fc30c8e9abd34de97846d8db76ba7186d313bf24c6a7b3` |
| [OurChapter master](https://github.com/LoaiSaberC4r/OurChapter/tree/17991c3192276b26a006a90cf02048cd43e83631) | Both local HEAD and remote refs/heads/master were `17991c3192276b26a006a90cf02048cd43e83631`. |
| docs/api/openapi-v1.json | Git blob `42d55753a06bb6dfec642fded6d6583cd7d9d52d`. SHA-256 `24deeccdb5efc4d7c8f35b6283f95b0c15e33f8ae5d6727206d33fbe22761803` for canonical Git bytes, `7e898847cc26c339b9329b95aebdc1a1e2cb08f1be5361c37528c5254ef34de6` for Windows CRLF checkout. Client uses the canonical bytes. |
| docs/api/Operations.md, README.md, Frontend-Integration.md | Git blobs `bacda8a5ef4b81dd4b03767b30705958ae6a9a85`, `6a9fdba2c2d32be3f031b62e1693eb1f082dfe54`, `284964937fa28c9e631f90cbd760fa3273bb1897` |
| docs/business/Decisions.md, docs/development/Requirement-Traceability.md, OC-MASTER-004.md | Git blobs `12349cb6c214c902fde8b30c3ed933b9e4126126`, `555d6bb762ac67049eeba89788753ef1caecd1a9`, `1cdf450e30a60df0c72724f809ba85ffef05ee31` |
| [Wasla master](https://github.com/mahmouddoma/Wasla/tree/81cd9a876fd4e7d3e88901dea630562b2f900626) | Remote `81cd9a876fd4e7d3e88901dea630562b2f900626`. Local UI checkout was older at `876bef35d1437b54212552056633c99f46b36b3f`. Reviewed remote files at the exact commit without updating the checkout. |

Reviewed backend AGENTS, README, Implementation-Progress, Runbook, AccountRoutes, Program, Security, Accounts/Sessions, Library/Couples, BookHub, BookRoutes, Studio, Canvas, PrintRenderer and representative Flows, LibraryFlow, SqlFixture and StudioWorkflow cases. The earlier published 136-test Windows and Ubuntu runs belong to the backend report. See [this run](verification/OC-FE-MASTER-001.md) for fresh evidence. The API has 178 paths, 203 method/path pairs, 115 schemas, 196 bearer operations and seven anonymous operations. SignalR is separate. No method/path drift from the approved baseline.

The original planning files CMP-DOC-00–10 were absent from the available project locations and connected Drive search. Use their recorded fingerprints, BR-01–15, approved D16–D27 and the requirement/rule matrix from the backend. Unavailable originals have not been independently verified. Neither standalone handoff nor OurChapter-UX-Prototype.html was present. Appendix A governs the editorial reference, component and interaction requirements. Side-by-side prototype comparison remains blocked on that HTML. No demo scripts or user content were imported.

Reviewed Wasla package.json, angular.json, tsconfig.json, app.config.ts, app.routes.ts, core/auth session, API, guards, permissions, revalidation and navigation, core/i18n service, title strategy, pipe and dictionaries, domains/subscriptions/index.ts and scripts check-architecture, check-i18n and audit-backend-contracts. The referenced design and architecture take priority over earlier framework proposals. Adopt lazy composition, signal-based preferences and executable checks. Do not reuse browser token storage, global footer, medical roles or billing.

## Toolchain and decisions

Windows 10 x64, 8 GB RAM, PowerShell 7, .NET SDK 10.0.401, SQL Server 2022 Express 16.0.1000.6. Installed Node 22.17.1 was below the [Angular compatibility floor](https://angular.dev/reference/versions). Used isolated Node 24.24.0 and npm 11.21.3. [Release support](https://angular.dev/reference/releases) and the npm registry were checked before pinning Angular 22.3.4, CLI/build 22.3.2, CDK 22.3.5, TS 6.0.3 and RxJS 7.8.2. Generator 7.13.0 declares TS 5.x, so it is isolated under scripts/generator with TS 5.9.3. Both lockfiles are required.

See [architecture](architecture.md), [security](security/session-and-data-lifecycle.md), [operation coverage](api/operation-coverage.csv), [gaps](api/integration-gaps.md), [screens](ui-ux/screen-inventory.md) and the [verification ledger](verification/OC-FE-MASTER-001.md).
