# OurChapter frontend

Angular application for a private, bilingual space for two. [Phase 04.1](docs/verification/OC-MASTER-007.md) covers private navigation, map groups, operation recovery and the coordinated publishing checks. [Phase 04](docs/verification/OC-FE-MASTER-006.md) adds memory discovery, collaboration, journeys, notifications, recovery and time capsules to the media library and memory composer. Phase 01 delivers the production identity, couple onboarding, partner invitation, workspace dashboard, and account/security/space settings journeys (`/auth/*`, `/onboarding`, `/invite/:token`, `/app/home`, `/app/settings/*`) alongside the public cover and neutral unavailable recovery page. Working examples, synthetic data, and the live integration harness remain development-only. See [Phase 01 execution](docs/development/OC-FE-MASTER-002.md), [Phase 01 verification](docs/verification/OC-FE-MASTER-002.md), and the [Phase 0 foundation record](docs/verification/OC-FE-MASTER-001.md).

## Start locally

Use Node 24.24.0 and npm 11.21.3 in Windows PowerShell, WSL or Linux. Select the version in .nvmrc with your Node manager, ensure npm matches packageManager, and run from this directory. Use a separate checkout and dependency directory per operating system.

```sh
npm ci
npm run check:toolchain
npm start
```

The install uses both committed locks. Its postinstall runs a separate clean install for the generator compiler. Open http://localhost:4200/ for the public entry, /dev/catalog for shared controls and six layouts, /dev/studio for schema and playback experiments, and /dev/transport for controlled live tests. For repeatable browser runs, stop the dev server and use the following in its own terminal.

```sh
npm run build:preview
npm run preview
```

Preview is a static development build. Rebuild it after source changes. Both development servers target a local API at http://127.0.0.1:5188 through a same-origin proxy. Do not send production credentials to local tools. [Runtime config](public/app-config.json) is public and contains no secrets. Invalid configuration blocks bootstrap and displays a bilingual failure page. Reload after fixing it.

## Verify a change

```sh
npx playwright install chromium firefox webkit
npm run verify
npm run test:production
npm run test:accessibility
npm run screenshots
node scripts/screenshots-phase01.mjs
npm run screenshots:zoom
npm audit
npm audit --prefix scripts/generator
```

On a fresh Linux runner use `npx playwright install --with-deps chromium firefox webkit`. See [CI](.github/workflows/frontend-ci.yml) for the executable checks. CI does not provision a privileged database or upload live user artifacts. Run screenshots with preview available. Review the [matrix](docs/ui-ux/screenshots/manifest.csv) and the full-size images locally. Browser emulation and axe do not establish device or screen-reader acceptance.

The production smoke check is part of verify. Run it separately after build:prod to check the optimized entry and the absence of proof routes on an intercepted HTTPS origin. The zoom script needs full Playwright Chromium, including extension support. It uses its own profile under .tmp and never opens a personal profile.

For an API update, review the pinned backend commit, schema and Operations.md side by side. Follow the [contract decision](docs/adr/contract-generation.md), update the reviewed inputs and hashes, then run `npm run contracts:generate` and `npm run contracts:check`. Compare a fresh server export with `node scripts/contracts.mjs --compare PATH_TO_JSON`. Inspect every changed transport and consumer in the [operation ledger](docs/api/operation-coverage.csv). Never hand-edit generated output.

## Disposable live integration

Use Windows, .NET 10, a disposable **clean clone** of the [pinned backend](docs/baseline.md), a local SQL Express instance with integrated create/drop permission, and a local Chrome executable. Set OC_BROWSER when Chrome is outside its default Program Files directory. No real accounts, database names, signing keys, SMTP settings or user files are needed. Reserve ports 4200, 5188 and 5189. Playwright builds and starts its own preview.

```powershell
$checkout = Join-Path $env:TEMP 'oc-backend-disposable'
git clone --no-hardlinks ../OurChapter $checkout
$pin = (Get-Content contracts/baseline.json -Raw | ConvertFrom-Json).commit
git -C $checkout checkout --detach $pin
Remove-Item Env:Platform -ErrorAction SilentlyContinue
dotnet restore "$checkout/OurChapter.sln"
dotnet build "$checkout/OurChapter.sln" -c Release --no-restore
./scripts/live.ps1 -BackendCheckout $checkout
```

For the media tests put supported ffprobe and ffmpeg executables on PATH. Set `$env:OC_MEDIA_WORKER_READY='1'` before running the script. Its absence explicitly skips this test. OC_OPENAPI and OC_PRINT_EVIDENCE optionally point to a disposable output file and a private directory outside Git respectively. Do not retain QR material or live traces in reports.

The harness creates a unique OC_Frontend_ database and temporary key and media roots. Three synthetic example.test accounts use offline proof extraction. Two belong to one couple and one to another space. The seed contains a processed synthetic PNG. The upload test exercises the embedded media worker and derivative creation. For an isolated transport run only, set OC_LIVE_TRANSPORT_ONLY to 1. This omits book seeding and selects just the three transport cases. Leave it unset for full coverage. Kestrel, the embedded worker and Playwright run within the harness lifetime. Cleanup stops them and drops the generated database and temporary data. On forced termination verify the exact run ID before removing only its abandoned resources. Run the upstream suite separately with Docker's Linux engine available in the disposable checkout.

## Production artifacts and IIS

`npm run build:prod` builds the optimized browser assets and checks their budgets and isolation. Serve only that build's browser directory over HTTPS. Never deploy the preview output, the development proxy, .tmp, a source checkout or a directory with tests. Keep API and hub traffic on the same origin. On IIS route /api/v1 and its descendants to ASP.NET before the SPA rule. Preserve verbs, Authorization, Accept-Language, Range, Content-Range, Location, status codes, streaming, chunk sizes and long-poll timeouts. Never redirect authenticated requests. Exclude API, files and directories from rewriting. Rewrite remaining GET/HEAD HTML navigations to /index.html. A missing script or dictionary must fail normally.

Serve index, config, dictionaries and all private responses with no-store. Only immutable content-hashed static assets may be cached long term. Configure nosniff, no-referrer, frame denial, HSTS, CSP and redacted access logs as described in [security](docs/security/session-and-data-lifecycle.md). Confirm the policies and font rights against the real host before release. No deployment is part of this change.

## Phase 04 verification

See the [delivery ledger](docs/verification/OC-MASTER-007.md) and [published-site measurement procedure](docs/verification/OC-MASTER-007-resources.md). Use isolated cohorts when the combined synthetic traffic hits the normal server rate limits.

## Handoff

- [Phase 01 execution report](docs/development/OC-FE-MASTER-002.md), [API integration matrix](docs/api/phase-01-integration-matrix.md), and [verification ledger](docs/verification/OC-FE-MASTER-002.md)
- [Backend integration issues](docs/api/backend-integration-issues.md) and [integration decisions](docs/api/integration-gaps.md)
- [Architecture and ADRs](docs/architecture.md)
- [Modern Editorial catalog](docs/ui-ux/design-system.md) and [interaction states](docs/ui-ux/interaction-states.md)
- [Screen inventory](docs/ui-ux/screen-inventory.md)
- [Private media](docs/api/transport.md) and [Studio proof](docs/pocs/studio.md)
- [Contributor rules](AGENTS.md)
