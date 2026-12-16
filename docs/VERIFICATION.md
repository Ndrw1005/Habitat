# Verification report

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

The pre-publication production run for the studio with fitted wall corners and 3D framing passed all 53 local unit tests and all 27 browser scenarios. An additional display quality workflow exercised switching resolution, reloading and saving a 3,000-pixel still. The suite now includes 54 unit tests and 28 production browser scenarios. The [GitHub run history](https://github.com/Ndrw1005/Habitat/actions/workflows/pages.yml) preserves the separate hosted results, including failures and retries.

## Publication

The [public repository](https://github.com/Ndrw1005/Habitat) is configured for Pages via GitHub Actions. The [workflow](../.github/workflows/pages.yml) builds from main and tests the actual static bundle under /Habitat/ before uploading only dist. Release verification includes a separate check of the live site in a clean browser profile. Personal projects remain in the local browser.

Verify served content with `node scripts/check-pages.mjs` or supply the expected seven-to-forty-character Git revision after the script name. A local run of `node scripts/check-pages.mjs --local` expects the built site on port 4174. This script checks the page identity, offline entry point, linked files and hashes of the deployed bytes. Browser workflows separately exercise the running studio.
