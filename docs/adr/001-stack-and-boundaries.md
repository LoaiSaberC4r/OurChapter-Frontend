# ADR 001 · Stack and the Wasla reference

Accepted for the foundation on 2026-12-25. See the [source and version record](../baseline.md).

Use a separate Angular CLI application with standalone components, strict templates, SCSS, typed reactive and native inputs, Signals for derived UI state and RxJS for cancellable IO. Use the reviewed Angular 22 release line on Node 24 with TypeScript 6. Separate the older generator compiler under a second lock to avoid an invalid peer graph. npm ci installs both. This adds a second audit and explicit contract verification. Vitest checks behavior close to the source and Playwright exercises browser-only behavior, transport and accessibility.

Wasla's lazy composition, public index boundaries, locale service, route title handling and executable audits translate well to this application. Use TypeScript resolution instead of import string matching. Check generated output and negative fixtures as first-class gates. Keep context and presentation separate so a reused control cannot accidentally disclose another space. OurChapter has two equal members, pending founder privileges and exact operator grants. No patient roles, medical permissions, billing, persistent bearer storage, permanent chrome or unrelated code was imported.

A general state store, SSR and an editor framework would add initial weight and new places for protected data to survive. The current small public surface and isolated schema proof do not require them. Reconsider with representative performance or accessibility evidence. Current budgets warn at 750 KiB raw initial scripts and styles and fail at 1 MiB. Keep component style limits in angular.json. No proof bundle enters the public dependency graph.
