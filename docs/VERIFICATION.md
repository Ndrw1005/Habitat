# Verification report

## Public release · 17 December 2026

The [window array release](https://github.com/Ndrw1005/Habitat/actions/runs/49902555990) deployed commit f318939a914bcc3e267c7e9e5ab70fdc5f7739c2 to [GitHub Pages](https://ndrw1005.github.io/Habitat/). The local production check passed 165 unit tests across 28 files and 64 browser workflows on the Pages subpath. The opt-in scale test is reported separately below. The preceding [seat study release](https://github.com/Ndrw1005/Habitat/actions/runs/49901152260) passed five public browser checks and verified all 17 public files.

A clean check of f318939 verified 17 public assets totaling 2,276,353 bytes against the offline manifest. Ten Chrome workflows passed on the public site. Coverage included inserting and undoing a three-floor window pattern, reading actual lighting preview pixels, seasonal time changes, viewing 1,000 seat rays, exporting the A3 report, saving a camera, Traditional Chinese at phone width, language switching, Chinese schedules, the guided lesson, project transfer, offline reload and GLB export.

Reproduce the public checks from a checkout with npm dependencies and Chrome installed. Change the revision after subsequent deployments.

```sh
node scripts/check-pages.mjs f318939
HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test facade.spec.ts sightlines.spec.ts lighting.spec.ts production transfer.spec.ts traditional.spec.ts
```

The example [sightline study](examples/Alder-sightlines.svg) has 746 unobstructed rays at 2.03 m for the specified audience assumptions. A height of 4.50 m is the first sample with 1,000 unobstructed rays. The test checks a single point. See the [guide](GUIDE.md#check-the-view-from-a-seat) for exclusions.

## Assembly hall measurements · 17 December 2026

The optional scale test uses the same generator parameters and actions against production builds, once before and once after the indexing and plan rendering changes. Entity IDs are newly allocated on generation. Execute `npm run build` followed by `npm run benchmark`. The test imports two projects, measures 30 pointer, zoom and orbit frames per action after five warmup frames, switches views, exports the project and verifies the reopened entity count. Three timed overlap reports run in the test runner after warmup. The timing file is test-results/scale/timing.json.

| Measure | 1,216 entities before | After | 4,877 entities before | After |
|---|---:|---:|---:|---:|
| Median diagnostics, ms | 28 | 5 | 233 | 19 |
| Import to named project, ms | 93 | 88 | 304 | 281 |
| Mean wall pointer frame, ms | 16.6 | 16.7 | 18.0 | 16.7 |
| Mean plan zoom frame, ms | 16.7 | 16.6 | 23.6 | 16.7 |
| Mean orbit frame, ms | 16.7 | 16.8 | 16.7 | 16.7 |
| Switch to visible canvas, ms | 189 | 199 | 173 | 186 |

[Baseline data](scale-before.json) and [second run](scale-after.json) were recorded in Chrome 159 on an M2 Pro. These are two local samples. Diagnostics improved most. The time to show the WebGL canvas varied and was slightly longer in the second run. The canvas timing excludes completion of the first frame. A seat-heavy model exercises repeated furniture instances. Dense wall graphs, mobile hardware and other renderers may give different results.

## Building routes · 17 December 2026

[GitHub published 8a98c3f](https://github.com/Ndrw1005/Habitat/actions/runs/49893576331) after 142 unit tests and 57 local production checks. All 16 public assets matched, totaling 2,068,570 bytes. Seven live workflows passed, including floor-to-floor route playback, supported example stair landings, mobile Traditional Chinese, keyboard points, grid snapping and offline recovery.

## Layout grids and keyboard drafting · 16 December 2026

Both [11c5de3](https://github.com/Ndrw1005/Habitat/actions/runs/49832558299) and [ef44fb7](https://github.com/Ndrw1005/Habitat/actions/runs/49833185636) deployed. Local production results were 133 unit tests and 53 browser workflows for grids, then 135 and 54 for keyboard points. A public asset request timed out once. The repeat check matched all 15 assets totaling 1,891,657 bytes against ef44fb7. Seven live workflows passed including keyboard points, rotated grid snapping, mobile Traditional Chinese, plan dimensions, solar gains, transfer and offline restart. Measured 16.8 ms per orbit frame over 36 frames.

## Exterior dimensions · 16 December 2026

[GitHub published 38853d5](https://github.com/Ndrw1005/Habitat/actions/runs/49831260396). Passed 130 local unit cases, 51 local production workflows and all CI groups. Verified 15 public assets totaling 1,879,712 bytes and six live workflows including the dimensioned plan SVG, reloaded settings, assembled drawing sets, sunshades and offline exports. First WebGL canvas took 1,296 ms. Mean orbit frame time over 36 frames was 16.7 ms.

## Sunshade study · 16 December 2026

[GitHub published 818b5cf](https://github.com/Ndrw1005/Habitat/actions/runs/49830091160). Passed 126 local unit cases, 50 local production workflows and all CI groups. Verified 15 public assets totaling 1,874,762 bytes. Five public browser checks exercised shading, door travel, headroom, the register and offline recovery. The public studio reached the first WebGL canvas in 1,401 ms on the test machine, with a 16.7 ms mean orbit frame time over 36 frames.

## Opening register · 16 December 2026

[GitHub published 1c8547b](https://github.com/Ndrw1005/Habitat/actions/runs/49827698759) after 121 unit and 49 local production workflows. Verified 14 public files totaling 1,686,686 bytes. Six live Chrome checks passed for illustrated schedules, sheet sets, missing-level recovery in Traditional Chinese, numbering, transfers and offline reload with GLB export. On the M2 Pro, the first WebGL canvas appeared in 1,242 ms and orbit averaged 16.8 ms per frame over 36 frames.

## Survey terrain · 16 December 2026

[GitHub published ea00898](https://github.com/Ndrw1005/Habitat/actions/runs/49825646299) after 118 local unit tests, 48 production browser tests and all three CI groups passed. All 14 public assets matched, totaling 1,670,954 bytes. Six Chrome workflows passed at the public URL, including the 17-point survey, Traditional Chinese phone layout, 20 linked trees, CSV exchange, GLB validation, reopening projects, roof links and offline recovery. Repeat with `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test survey pitched production transfer`.

## Roof links and slopes · 16 December 2026

[GitHub published 83639b9](https://github.com/Ndrw1005/Habitat/actions/runs/49823514362) after all groups passed. Verified 14 public files totaling 1,640,471 bytes. Five live Chrome workflows passed for roofs, GLB validation, tread headroom, independent transfer and offline recovery. First WebGL took 1,438 ms and the 36-frame zoom sample averaged 16.7 ms on this computer. Repeat with `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test pitched headroom production transfer`. The local suite passed 112 unit tests and 46 production Chrome workflows.

## Panel travel and headroom · 16 December 2026

Both [902faea](https://github.com/Ndrw1005/Habitat/actions/runs/49774213627) and [ed4fb55](https://github.com/Ndrw1005/Habitat/actions/runs/49775220051) passed all CI groups and deployed. Local production passed 106 unit tests and 44 Chrome workflows at ed4fb55. Verified the 14 public assets totaling 1,628,960 bytes and five public Chrome workflows, including the chair conflict, route alternatives, tread clearance after cutting a slab, articulated GLB, offline export and library transfer. Reproduce with `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test headroom motion lantern production transfer`.

## Lantern Studio · 16 December 2026

[The deployment of 77cfa1e](https://github.com/Ndrw1005/Habitat/actions/runs/49773078443) passed all three test groups and published the studio. All 14 public assets matched, totaling 1,618,375 bytes. The local production suite passed 98 unit tests and 42 Chrome workflows. Three live workflows verified the editable assemblies and GLB, the offline reload and export, and an independent profile transfer. Repeat with `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test lantern production transfer`.

## Presentation boards · 16 December 2026

[The deployment of cf533a4](https://github.com/Ndrw1005/Habitat/actions/runs/49770947187) passed. Verified 14 public assets totaling 1,605,165 bytes. The local suite passed 91 unit tests and 41 production Chrome workflows. Seven public Chrome workflows passed, covering the board editor, narrow Chinese layout, saved-set exports, missing levels, schedule paging, offline use and project library transfer. To repeat, use `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test board.spec.ts book.spec.ts production transfer`.

## Saved drawing sets · 16 December 2026

[GitHub deployed a02d070](https://github.com/Ndrw1005/Habitat/actions/runs/49768985598) after all three groups passed. The public asset check matched 14 files totaling 1,584,490 bytes. Five Chrome workflows passed live, including ZIP entry names and embedded graphics, PNG dimensions, PDF pagination, native import, level repair in Traditional Chinese, schedule continuation, library transfer and an offline reload with GLB export. The 36-frame WebGL sample averaged 33 ms in this run. Earlier results varied with load. Repeat with `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test book.spec.ts production transfer`. The local suite passed 88 unit tests and 39 production Chrome workflows. WebKit and Firefox each passed the saved-set round trip, missing level repair and new elevation workflow. PDF generation was exercised in Chrome only.

## Exterior projections · 16 December 2026

[Deployment of 06c0214](https://github.com/Ndrw1005/Habitat/actions/runs/49767121973) passed all three groups. The local production run passed 84 unit tests and 36 Chrome workflows. Visibility cases checked 28 elevations and 112 clipped contexts, plus analytic crossings, piercings and roof lights. The public verification matched all 13 assets, 1,561,681 bytes. Four Chrome workflows passed against the live URL for sloping elevations and sections, project transfer, offline reload and offline GLB. Run `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test elevations terrain production transfer` to repeat the public checks.

## Room program and fitted branches · 16 December 2026

[Room program d71a75b](https://github.com/Ndrw1005/Habitat/actions/runs/49741261995) passed 69 unit tests and 34 production browser workflows. [Cedar Reading House 16f48d6](https://github.com/Ndrw1005/Habitat/actions/runs/49742458149) passed 75 and 35 respectively. The public check matched 13 files totaling 1,553,582 bytes at 16f48d6. The service worker SHA-256 was `015c91093d320094ca7413f15b8c7e09b47e940b93a6f634bb3887722078666c`. Six live Chrome checks passed across room recovery, program editing and export, mobile Traditional Chinese, Cedar Reading House, offline reopening and project library transfer. To repeat the browser checks use `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test program reading production transfer`.

## Traditional Chinese · 16 December 2026

[Open Habitat](https://ndrw1005.github.io/Habitat/) · [Release source](https://github.com/Ndrw1005/Habitat/tree/20e4816c19baf42302af8f095fcf510254181a13) · [Successful deployment](https://github.com/Ndrw1005/Habitat/actions/runs/49721382130)

GitHub Pages served revision `20e4816` after all three test groups passed. A separate download check verified 13 files totaling 1,524,305 bytes. The service worker SHA-256 matched the local release archive. Chrome 159 passed five live workflows for the three language scenarios, responsive editing and offline recovery. An additional offline session in Traditional Chinese opened the saved project, switched languages in 3D and visited all nine drawing types.

Reproduce the public checks with `node scripts/check-pages.mjs 20e4816` and `HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test traditional compatibility production` while this release is live.

The local production check passed 60 unit tests and 31 Chrome workflows. The six language unit tests cover locale detection, message variables, catalogue coverage, editable examples, CJK text layout and drawing interchange. The three language browser workflows cover both preference directions, composition events, Chinese and English search, a native backup, SVG and CSV downloads, narrow screens and a measured drawing exercise. The three language workflows also passed locally in WebKit and Firefox. The input method check dispatches composition-aware key events. It does not automate an operating system candidate picker.

Run `npm run verify` for the full suite or `npx playwright test traditional` for the browser language tests. [Traditional Chinese guide and screenshots](GUIDE.zh-TW.md)

## Previous live release · 16 December 2026

[Open Habitat](https://ndrw1005.github.io/Habitat/) · [Release source](https://github.com/Ndrw1005/Habitat/tree/b0e929c8888c5387c2ee424224fe1f07bfc929b9) · [Successful Actions run](https://github.com/Ndrw1005/Habitat/actions/runs/49680854490)

The previous release was revision `b0e929c`. All three GitHub Actions groups passed before publication, covering 54 unit tests and 28 production browser workflows. GitHub verified the revision at the public URL. A separate HTTP check verified the root document and all 13 offline files, totaling 1,477,862 uncompressed bytes. The worker SHA-256 matched the release archive.

Chrome 159 on macOS then ran every public workflow against the deployed site in clean browser profiles. Six tests passed for the three-story design challenge, desktop and narrow layouts, snapshot comparison, fitted wall joints, library restoration and offline use. The other 21 passed for camera output, display quality, examples, hillside drawings, studio layouts and editing workflows. The one local-only case constructs inconsistent builds on a temporary server to test update recovery. The live Hillside GLB was 6,129,336 bytes with zero validator errors or warnings.

One live sample on Apple M2 Pro reached the first measured WebGL frame with service worker readiness in 2,176 ms. The plan was visible at 2,634 ms. The 36 wheel interactions at 956 × 808 averaged 91.3 ms with GPU synchronization. These timings include the conditions of a single run. They are not a sustained frame-rate benchmark. Use Draft display quality for slower hardware.

To reproduce the public checks, run the following commands from the repository.

```sh
node scripts/check-pages.mjs b0e929c
HABITAT_URL=https://ndrw1005.github.io/Habitat/ npx playwright test --grep-invert "preserve the last offline studio"
```

## Earlier local baseline

Local run on 16 December 2026, macOS on Apple M2 Pro, Node 22.16.0. The original release candidate passed the following checks. Later milestones are recorded below and in [the development log](PROGRESS.md).

| Check | Result |
|---|---|
| Vitest | 41 of 41 cases passed |
| Strict TypeScript and Vite production bundle | Passed |
| Chrome 159, full production suite | 22 of 22 passed in approximately one minute at the /Habitat/ subpath |
| Playwright WebKit | 5 of 5 selected workflows passed with WebGL |
| Playwright Firefox 162 | 5 of 5 selected workflows passed with WebGL |
| Khronos GLB validation | 5,980,932 bytes, zero errors and zero warnings. Informational messages include unused texture coordinates. |
| A3 issue | 15 pages in the Hillside set. pdfinfo reported 1191.12 × 841.92 points for the first page. The rasterized garden plan was inspected at 1:100. |
| Offline profile | Service worker ready, network disabled, reload, local project reopen and lazy GLB download passed |

The five secondary browser workflows covered the 390 × 844 viewport and desktop recovery, blank-site modeling and round trip, concurrent editing and conflict recovery, blocked and reopened circulation with camera playback, and a guided project with keyboard resizing. These runs used desktop browser engines. Physical phones and native Safari were outside the matrix. Video capture, PDF generation and the whole challenge were tested in Chrome.

## Three-story challenge

[Hillside Residence](examples/Hillside.habitat) was authored through Habitat's model constructors and opened through the real project collection. The integration test uses this editable example as a fixture. It did not manually place all 130 entities through pointer gestures. Separate blank-site workflows test drafting from scratch.

The house has a lower ground floor at −3.2 m, a garden floor and a bedroom gallery, with a 16° slope, two stairs, a double-height void, bedrooms and guest space, bathrooms, kitchen and dining furniture, extensive glazing, a pergola and terrace, exterior planting and lamps. The top has a shed and a flat roof. The model reports 400.44 m² net floor area, 442.20 m² gross slab area and 1,443.52 m³ nominal volume across eight enclosed spaces. [Collection data](examples/collection.json) records the other examples and their diagnostic lists.

The test opened the building in plan, downloaded native, DXF, CSV and GLB files, parsed the DXF, validated the GLB and checked schedule content. It issued a [full drawing set](examples/Hillside-drawings.pdf), extracted separate SVG sheets, changed section offset, compared June and December canvas output, saved 3,000-pixel-wide images and moved in walk mode. Reimport created a fresh project ID with identical levels. Changing a lower wall to 0.42 m decreased computed net area and changed section geometry while preserving openings. The measurements are conceptual. This test does not validate structural adequacy, local compliance or photometric accuracy.

A development run caught an offline cache mismatch caused by Vary headers. The cache now matches only precached assets within its registration scope and ignores request variation for those static files. An early production route test measured the SVG before zoom-to-selection completed. That test now waits for the fitted geometry and two distinct rooms. It passed three consecutive repeats and the full run.

## Performance

The [raw sample](benchmark.json) is a local measurement, with the asset cache initialized during the test. Chrome reported the Apple Metal renderer. From navigation, the first checked WebGL frame including service worker readiness took 344 ms. The test opened Courtyard House in Plan at 437 ms elapsed. It then drove 36 alternating wheel inputs through OrbitControls at 956 × 808, waiting for an animation frame and GL completion per input. This took 604 ms, averaging 16.8 ms per sample. This is one run on a local server. It does not measure a sustained frame rate, first-time public network load, walking, intense edits or large buildings.

## Reproduce

```sh
npm ci
npm run verify
```

The verifier starts a loopback-only server on port 4174 with the built site at /Habitat/. The ordinary dev and preview servers use 5173 and 4173. Use an isolated browser profile and a clean local port. Run the following checks from separate invocations with a built site.

```sh
npx playwright install webkit firefox
ENGINE=webkit SERVE_DIST=1 npx playwright test compatibility workflow -g "narrow screens|test a route|guided project|blank site|two editors"
ENGINE=firefox SERVE_DIST=1 npx playwright test compatibility workflow -g "narrow screens|test a route|guided project|blank site|two editors"
```

By default, browser outputs go to test-results. Use `RECORD=1 BENCHMARK=1 npm run verify` for a deliberate refresh of tracked screenshots, generated projects and measurements. New IDs, PDF timestamps, video bytes and timings will differ. For the live production preview use `HABITAT_URL=http://127.0.0.1:4173/ npm run e2e`.

## Release updates

The pre-publication production run for the studio with fitted wall corners and 3D framing passed all 53 local unit tests and all 27 browser scenarios. An additional display quality workflow exercised switching resolution, reloading and saving a 3,000-pixel still. That release included 54 unit tests and 28 production browser scenarios. The [GitHub run history](https://github.com/Ndrw1005/Habitat/actions/workflows/pages.yml) preserves the separate hosted results, including failures and retries.

## Publication

The [public repository](https://github.com/Ndrw1005/Habitat) is configured for Pages via GitHub Actions. The [workflow](../.github/workflows/pages.yml) builds from main and tests the actual static bundle under /Habitat/ before uploading only dist. Release verification includes a separate check of the live site in a clean browser profile. Personal projects remain in the local browser.

Verify served content with `node scripts/check-pages.mjs` or supply the expected seven-to-forty-character Git revision after the script name. A local run of `node scripts/check-pages.mjs --local` expects the built site on port 4174. This script checks the page identity, offline entry point, linked files and hashes of the deployed bytes. Browser workflows separately exercise the running studio.

## Pass 5 coordination milestone · f891180

[Pages deployment](https://github.com/Ndrw1005/Habitat/actions/runs/50033083301) passed all three build shards and publication. A fresh Chrome 159 session verified 18 public files totaling 2,534,624 bytes. Ten published workflows passed, covering unit expressions, an arc and a polygon, selecting a clerestory in a projected elevation, dragging a live section, resolving a wall crossing, native and portable type exchange, Traditional Chinese, project transfer, cold WebGL and offline reload with GLB. Production checks passed 179 unit cases and 69 browser cases. The separate scale test passed. Both local source and production ZIPs passed unzip integrity checks.

| Synthetic objects | Baseline import ms | New import ms | Plan draw p95 ms before / after | Orbit p95 ms before / after |
|---|---:|---:|---:|---:|
| 1,216 | 100 | 83 | 17.2 / 17.6 | 18 / 18 |
| 4,877 | 284 | 266 | 18.4 / 17.6 | 18 / 17.7 |

[Baseline](pass5-before.json) and [coordination run](pass5-coordination.json) used the same local Chrome and M2 Pro. Single runs of the existing assembly hall workload detect large regressions. They do not benchmark simultaneous views or establish a repeatable speedup.
