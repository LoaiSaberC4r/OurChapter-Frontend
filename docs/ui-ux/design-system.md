# Modern Editorial

OurChapter pairs a paper background and narrow text measure with book illustrations, photographs and readable captions. The public page uses an original vector still life. It contains no user material or sample activity. The development catalog creates three original landscape drawings in memory, releases their object URLs on teardown and labels the examples as synthetic. Its picker reads filenames locally without uploading file contents.

## Type, space and color

Source files live in [styles](../../src/styles). The variable Inter and Lora Latin subsets and Noto Sans Arabic and Noto Naskh Arabic Arabic subsets are bundled locally from Fontsource. All four distributions include SIL Open Font License notices. Keep those licenses when redistributing the fonts. The [Lucide Angular icons](https://lucide.dev/guide/angular) use the package's ISC and inherited MIT notices. The book and landscape drawings were authored here using SVG. These UI font choices provide no evidence of PDF font support or commercial print clearance.

Spacing steps are 4, 8, 12, 16, 24, 32 and 48 px at the default text size. Corners use 8, 12, 16 or 20 px. Body text is 1 rem with 1.6 leading, increased to 1.85 for Arabic. Labels use 0.875 rem and metadata 0.8125 rem. Section headings start at 1.75 rem. Top-level headings reach 2.75 rem. The illustrated cover features a larger display treatment. UI text uses the reader's locale. User titles are isolated using bdi or dir=auto. Mirror directional navigation only. Book illustrations and playback retain their original orientation.

The table gives relative luminance ratios calculated from the opaque sRGB tokens. These numbers describe color pairs only. Focus positions and actual component states need browser inspection.

| Role | Foreground | White | Paper #FAF7F2 | Usage |
| --- | --- | ---: | ---: | --- |
| Text | #302923 | 14.31 | 13.39 | body |
| Primary | #725448 | 6.82 | 6.39 | links, buttons with white text |
| Muted | #786C63 | 5.09 | 4.76 | metadata on white or paper |
| Success | #287B59 | 5.16 | 4.83 | icon plus status text |
| Warning | #9B651F | 4.91 | 4.60 | icon plus status text |
| Danger | #A73434 | 6.60 | 6.17 | inline errors and confirmations |
| Input outline | #88776D | 4.28 | 4.01 | control boundaries |
| Secondary | #B4917B | 2.89 | 2.70 | decorative only |
| Accent | #D4A7A7 | 2.12 | 1.99 | decorative only |

The #E6DED4 rule separates surfaces. Active input borders use the darker control outline. Visible keyboard focus uses a #215E67 ring with a white offset. Reduced motion disables spinner rotation and transitions. The arrow keys follow the active reading direction. Form controls and ordinary buttons target 44 px at default zoom.

## Component map and checks

Run `npm start` and open `/dev/catalog`. The catalog header changes language in place. The width chooser constrains examples for inspection. Use actual viewport tests for responsive navigation.

| Group | Implementation under src/app | Interaction to inspect |
| --- | --- | --- |
| DS-01 | shared/ui/buttons.ts | Native links, action variants and busy lockout |
| DS-02–03 | shared/forms/fields.ts | Required and invalid email, local secret visibility, read-only and disabled fields, native select, switch and radio arrows |
| DS-04 | shared/ui/selection.ts | Debounced container search, chip removal and tab navigation with Home, End and arrows |
| DS-05 | shared/ui/modal.ts and menu.ts | CDK menu and focus trap, native dialog, drawer and sheet. Escape cancels, restore focus to the opener, confirm explicitly |
| DS-06–07 | shared/ui/feedback.ts | Dedupe, dismiss and throttle notifications. Distinguish busy, empty, restricted, unavailable, offline and error states |
| DS-08–09 | shared/ui/cards.ts | Local object URLs only, lazy images, fallback, locked and selected states, calendar groups, localized statistic and couple heading |
| DS-10–11 | shared/ui/files.ts | File input and drop, real progress when known, indeterminate otherwise, retry and cancel outputs, keyboard lightbox and cleanup events |
| DS-12 | shared/ui/navigation.ts | Breadcrumbs, sort direction, previous/next boundaries and a separate load-more example. Scroll wide tables locally |
| DS-13 | shared/ui/studio.ts and layouts/studio-shell | Numeric zoom, layer order, orientation and page selection at /dev/catalog/studio |
| DS-14 | shared/ui/reader.ts and layouts/reader-shell | Swipe, directional arrows, explicit buttons, one or two pages and capability-checked fullscreen at /dev/catalog/reader |
| DS-15 | layouts and layouts/access.ts | Router current-page state, language, mobile bottom nav, collapse to a drawer, restricted projection and isolated operator grants |

Keep authorization decisions in the caller. A member projection must match the current space before presenting its title. Only registered destinations with an explicit matching operator grant enter the admin menu. Pass protected content in the documented Angular template slots so it is constructed only for a permitted projection. The synthetic harness uses separate route-local providers. It makes no claim about actual login, upload, publishing or server access.

## Review evidence

The [catalog interactions](../../tests/e2e/catalog.spec.ts) exercise focus and cancellation, local form validation, keyboard browsing, denial cleanup, file selection, menus, table sorting and bilingual axe checks. The [shell tests](../../src/app/layouts/access.spec.ts) check tenant switches and grants. The [feedback tests](../../src/app/shared/ui/feedback.spec.ts) cover notification lifetimes and local preview origins. Consult the verification report for executed tests, screenshot dimensions, remaining manual checks and actual failures. A passing automated scan alone cannot establish WCAG conformance.
