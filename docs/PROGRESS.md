# Habitat development ledger

Goal: a local-first architectural studio and publication site with one editable model. All lengths are metres, x right, y down on plan, elevation up. Derived geometry never enters history. Ship only after interaction checks and export round trips.

1. Typed schema, room geometry, operations, persistence and recovery
2. Plan editor, inspector, synchronized 3D scene and editable samples
3. Furnishing, site, envelope, camera and daylight tools
4. Drawing sheets, schedules, interchange and challenge project
5. Browser review, responsive refinement, performance, docs and release

Use npm ci, npm test, npm run build and npm run e2e. GitHub has no existing Habitat repository at initial inspection. Isolate deployment.

## Milestone 2 — connected workspace

Implemented SVG drafting and precision entry, inspector and layers, four editable designs, WebGL instancing and materials, walkthrough, project library, snapshots, backup, diagnostic and study panels. npm test passes 13 cases. Production build and Chrome visual run passed at 1440×900 and 390×844. Captures are in docs/gallery. Initial Sheets mode has a dimensioned plan. Next: drawing generation, challenge verification, tighten example junctions, regression coverage, offline packaging and publish.

## Drawing and exchange milestone

Plan creation, numerical dimensions, door edits, undo and redo, duplication, browser storage and native round trips tested through Chrome. Four example designs now clear the implemented geometry warnings. Added A3 drawing sheets with generated elevations, sections, schedules, portfolio, SVG, CSV, DXF and GLB exports. Switched GLB to ordinary shared-mesh nodes for wider reader compatibility. Initial challenge exposed a test that clicked an intersecting wall instead of the intended edge. Updated the pick location.

Chrome challenge passed, including parsed DXF, validated GLB (zero errors or warnings), SVG, PNG, seasonal render comparison, human-scale navigation, area and section synchronization and exact level data round trip. Production build is split into runtime, React, Three.js, app and on-demand GLB chunks with an offline cache. Notices are compiled from installed packages.

## Offline verification

Static-build browser test found that Vary headers prevented cached cross-origin-mode JavaScript from matching during an offline reload. Fixed matching in the scoped asset cache. Verified an offline reload, local project restoration and lazy GLB export. Timings in benchmark.json cover one isolated warmup and zoom test, not a universal frame rate. Automatic approval review blocked public source publication pending explicit approval of the destination. No GitHub repo has been created.

## Modeling and sunlight

Editable concave polygons with corner handles and arc chains now share plan, solids, cut drawings and exchange. Walk mode handles straight stair ramps, slab clearance, wall collision and traversable doors. A background worker traces hourly rays to produce a floor sunlight map. The study inspector includes solar paths and a window table. Tests now include analytic ray cases, arc orientation, shape validation, stair traversal, snapshot branches, material duplication and browser editing. All 19 kernel tests and five desktop workflow tests passed.

## Parameterized variations and documentation

Six examples are included. New project can generate a bay-based pavilion or gallery. The test matrix includes minimum and maximum bay counts, shading and depth. TypeScript now rejects unused locals and parameters. Prettier configuration, user guide and architecture notes are included. Chrome generator test passed. No upload has been made.

## Studio and presentation

Implemented separate wall-face materials, shared centerline interval subtraction, dimension following, projection orientation fixes, story annotations, exploded axonometric output, environment reflections and interpolated camera tours. Chrome decoded the recorded canvas video. Printed and raster-inspected the axonometric sheet (one A3 landscape page). Additional checks cover narrow layout, library placement and saved perspective sequences. The local 3D entry button now opens the Scene inspector. Browser captures use test-results by default. Set RECORD=1 to refresh published examples.

## Three-dimensional manipulation, terrain, recovery and circulation

A projected axis widget previews instance movement and commits a validated change on release. Browser checks raise and slide hosted windows. Custom polygons can define the plot. Area, grade, contours, preview and site rendering use the same boundary. Added revision-checked archive and restore, library search, and four rolling recovery slots independent of named snapshots. One tread geometry function now drives all four stair layouts, their plan symbols, sections, DXF, handrails, clearance checks and walk samples. 28 kernel tests passed, along with custom boundary, spiral stair and archive round-trip checks.

## Envelope, skylights and space calculations

All five roof profiles now support a cut skylight including frame, glass, plan symbol and section. Added orientation-based exterior wall inference and an interactive steady-state facade conduction exercise. Corrected room volumes for slab voids above. The suite covers roof panel area conservation across folds, independent conduction totals and double-height voids. Chrome verified the editable cabin roof and drawing. T-junction branches terminate at the host centerline in 3D to avoid coincident end faces.

## Furniture layout and editing

The studio can suggest six floor arrangements using room boundaries, door approaches and occupancy, align furnishings to wall faces, and preview editable grid and radial patterns. Group rotation moves every member around a common pivot. Right-click in Select for local plan actions. All 34 kernel cases, Chrome furniture editing and a live two-tab conflict recovery test passed. A separate WebKit project recovery and mobile layout test passed with WebGL. Arrangement clearance is a geometric filter, with no check of turning circles, heights or regulations.

## A3 drawing sets

Portfolio can issue a multi-page set with plans, roofs, four elevations, a selected section and paginated schedules. A section locator previews the cut. Standard scale selection uses actual A3 millimetres. Opening IDs match the floor plans, DXF and CSV. Added material swatches and high-resolution seasonal exports to the challenge. 35 kernel cases and the Chrome challenge passed. pdfinfo confirmed 15 landscape A3 pages. Visual inspection of the rasterized garden floor confirmed geometry and dimensions at 1:100.

## Multistory solar projection

Replaced floor-only wall ray checks with a worker projecting three-dimensional obstruction faces onto a bounded floor grid. Folded roofs, skylight frames, glazing bars, floor slabs, cutouts, structural volumes and screen fins contribute. Compare orientations evaluates eight plan north settings on three days without changing the building. The new tests verify skylight light through a void, shadowing by overhangs and reversal of solar access. 37 kernel tests passed. Chrome tested the map and orientation selection with undo. The separate window center estimate remains a same-floor wall check.

## Clearance and route playback

Circulation estimates floor clearance with a bounded distance field. A flood fill maps connected space and a sample route across open doorways. Walk route plays the path in 3D with a live location marker, and a touch movement pad complements keyboard and drag. Start a free walk by right-clicking in the plan. Chrome exercised a clear route, a partition that blocked it, insertion of a door and playback through the restored opening. All 39 kernel cases passed.

## Guided project and workspace controls

Guide now opens a separate Garden studio lesson with eight steps linked to real editing and study actions. Desktop panels have pointer and keyboard resizing with locally saved widths. The command palette supports arrow navigation and direct study commands. The Chrome lesson test drove a blank project through drafting, furniture, roof, sunlight, 3D and a portfolio sheet, then tested keyboard panel sizing and command search.

## Release candidate verification

The complete production suite now runs from a dependency-free local server mounted at /Habitat/. This avoids a competing Vite preview lock. All 18 Chrome production tests passed, including the offline reload and lazy GLB download. Five workflows passed on each of WebKit and Firefox. The route test now waits for the zoom transform before pointer input, with three consecutive passes after the fix. Checked in six exported native projects, example drawings, seasonal renders, a camera video and the latest evidence. Read VERIFICATION.md and ROADMAP.md for the release state and handoff. Public GitHub creation remains pending.

## Linked vertical circulation

Stairs created in Plan follow the story height by default. Cutting the slab above creates a live dependency with adjustable margin, explicit detachment, copy semantics and atomic deletion. New Hillside projects link both stair openings. Tests verify level edits, rotation, resizing, deletion, undo and detachment across stories. The production build, 40 kernel tests and the new Chrome workflow passed. The earlier stable release b894bcf is packaged under the ignored release folder.

## Room ceilings

Optional interior ceilings carry their own height and finish. The same clipped panels drive the model, daylight projection, room volume, quantities, section and a reflected ceiling plan sheet. A numerical roof-aperture case and Chrome editing test bring the suite to 41 kernel cases. Chrome checked a 22.04 m² room at 2.5 m clear height against 55.10 m³ and a cedar ceiling in Sheets.

## Studio finishes

The material editor now renders a beveled panel and a sphere with the actual texture scale, rotation, roughness, metallic value and opacity. Swatches sample the same generated pixels. Added marble, terrazzo, gravel, granite, shingles, metal and fabric options. Reuse up to 48 cached texture source canvases with renderer-specific GPU ownership. Chrome compared rendered pixels before and after rotation and texture changes and verified the exported project retained the edit.

## Tiled presentation renders

Export in 3D can integrate 4, 12 or 24 subpixel and sun direction samples into independent HDR render targets. Progressive output supports 1,600, 3,000 or 4,096 pixels on the long side. The live camera and its GPU buffers remain separate. Chrome verified cancellation, repeated rendering, 1,600-pixel PNG encoding and return to plan. The result was visually inspected across the tile boundaries.

## Public release preparation, 16 December 2026

After destination approval and the included usage reset, created Ndrw1005/Habitat as an empty public repository and configured Pages to publish via Actions. Inspected the local file history for credentials before publishing. The complete local release suite passed 41 kernel tests and 22 Chrome production workflows at /Habitat/. Refreshed drawings, demonstrations and the performance record. The application has no server-side project storage.

## Portable libraries

Added Projects → Transfer library to move selected projects between local, hosted and other browser profiles. The transfer uses one consistent IndexedDB read, validates the full file, remaps all project and snapshot ownership and restores with a single add-only transaction. All 42 kernel tests passed. A Chrome workflow exported one project from two, rejected a malformed file, imported into a second profile with an existing design of the same name and recovered a named version after reload.

## First hosted verification

The first Actions run passed 21 of 22 Chromium scenarios. The remaining route test caught guided movement capped at 60 ms per frame, causing slow software renderers to lag behind real time. Guided playback now samples the path by elapsed visible time, separately from the bounded manual collision step. Added a regression exercise at 2.5 and 60 frames per second. The local kernel suite passes all 43 tests.

Built pages include the source revision when supplied by Actions. The workflow checks the revision returned by the public URL after deployment. Offline installation checks the digest of every asset before replacing a working build. A waiting release offers an explicit update and retains the current session when there are unsaved changes or another Habitat tab is open.

## Ground sections and offline upgrades

Shared the terrain subtraction between WebGL and section drawings. Sections now show the slope, excavation gaps, ground thickness and outer elevation marks. Contour positions now include the same 55 mm datum adjustment. All 45 kernel tests and strict TypeScript passed. Chrome switched direction, moved the hillside section plane and exported the illustrated SVG. A second production test served an incomplete build between two coherent releases, reopened offline, blocked an update with a second tab open and retained the design after the upgrade.

## Snapshot comparison

Versions can compare the current project to any named snapshot or automatic recovery entry. Shared plan framing and stable level IDs keep comparisons aligned after a basement insertion. Whole-project metric deltas use the current unit system. Chrome tested a wall edit, level switching, opening the earlier design as a new project and reopening the original changed wall at 0.42 m. The fixture lost 1.36 m² of net area while gross area grew by 1.51 m². Strict TypeScript and 46 unit tests passed.

## Hosted renderer timing

The next hosted run passed the route and 21 other tests. The first camera click timed out at 14 seconds while the headless runner prepared WebGL. The complete local production run at 58bacc9 passed 46 unit and 26 Chrome scenarios, including the camera and route. Hosted tests now run in three independent shards. Software rendering has longer action and video budgets, with one CI retry. Publication waits for all shards. Only the publish job receives the Pages deployment permission.

## Wall junctions

Added optional per-level fitted corners. Oblique walls of unequal thickness share actual face intersections. The same cut geometry reaches plan, enclosure detection, 3D, DXF, sections, sunlight projection and walking clearance. The material schedule distinguishes interior and exterior face lengths. Unsupported or unsafe ends retain square profiles. The unit suite passed 51 cases including mixed orientations, seam continuity, openings, changes of height, collinear ends and face areas. Chrome exercised undo, redo and reload on an oblique workshop and validated its GLB with zero errors or warnings.

## 3D framing

Frame building fits visible geometry without plot terrain and landscaping. Frame selection and the F shortcut use the matching scene object IDs, including individual transforms within instanced batches. Unit tests cover translated groups and eight bounding corners over nine viewport and lens combinations. All 53 local unit tests passed. Chrome verified a window selection, camera changes and visible editing handles, then recorded an editable workshop example and a close view of the fitted corners.

## Production cache test correction

The three-shard run passed 25 of 26 checks. An environment lookup introduced during timeout tuning ran inside page.evaluate, where Node globals are unavailable. The readiness check now uses a fixed 35-second ceiling in the page. It still requires a real service worker, offline reload, reopened local design and GLB download.

## Display quality and publication checks

Scene offers Automatic, Full and Draft display quality. Browser preferences stay separate from project data. Draft reduces interactive buffer resolution and shadow size. Sheet and progressive views retain full detail. Chrome switched the setting, reloaded, downloaded a 3,000-pixel still and recovered the interactive resolution. The kernel and camera suite passed all 54 tests. Added an independent Pages content verifier, tested against 13 files served under the local /Habitat/ prefix.

## Walk startup and release tooling

All 27 local production tests passed on the fitted wall release. A hosted GPU startup exposed the opposite timing edge case on a short route. The first camera frame now starts at the origin and a shader stall can advance at most half a second. The test subscribes before the click, checks the visible mode label, observes three independent pin positions and waits for completion. The focused local route test passed, as did strict TypeScript and all 54 unit tests. Updated the official checkout, Node and Pages actions to their verified release tags after GitHub warned of deprecated action runtimes.

## Verified live release · 16 December 2026

[Habitat is live](https://ndrw1005.github.io/Habitat/) at b0e929c. [GitHub Actions](https://github.com/Ndrw1005/Habitat/actions/runs/49680854490) passed all three groups and the publish check. The public repository links to this site. All 13 deployed asset hashes matched. All 27 applicable browser scenarios passed against the public URL. The simulated broken-update case requires an isolated server and passed there. See [the verification report](VERIFICATION.md) for measurements and reproduction. The local release directory includes integrity-checked source and studio ZIPs named for the revision. The standalone studio passed its own file audit, guided walk and offline GLB export after unpacking.

Resume with npm ci and npm run verify. Current priorities are multiway wall joins, room metadata that follows changed enclosures, exterior elevation grade and large model performance. Keep an independent benchmark for performance work. The live measurements were slower than the earlier local baseline. The release record changes documentation only, leaving the deployed application identical to b0e929c.

## Traditional Chinese · 16 December 2026

Implemented a persistent English and 繁體中文 picker in the home page and studio. The Taiwan Traditional Chinese catalogue covers the editor, accessible labels, analysis, six examples, guided lesson, recovery and drawing outputs. User-authored labels keep their text on language changes. Project version 1 files and enum values remain compatible. Added input-method guards, bilingual command and library search in Chinese mode, CJK sheet wrapping, Unicode DXF escapes and UTF-8 Chinese schedules.

Local release check passed all 60 unit tests and 31 Chrome production workflows under the Pages subpath. The three language workflows cover desktop and narrow layouts, preference detection and overrides, composition, editable backups, drawing direction, localized downloads and measured lesson text. See [繁體中文入門指南](GUIDE.zh-TW.md) for screenshots. To update them, run `RECORD=1 npx playwright test traditional`. Public deployment runs automatically on main. Verify the revision with `node scripts/check-pages.mjs <commit>` and rerun the language workflows with HABITAT_URL set to the Pages URL.

## Traditional Chinese deployment confirmed

[The Pages run for 20e4816](https://github.com/Ndrw1005/Habitat/actions/runs/49721382130) passed. Verified all 13 deployed files, five live Chrome workflows and offline operation across the nine drawing types in Chinese. The local WebKit and Firefox builds each passed all three language workflows. See [verification notes](VERIFICATION.md) for the release checks. The ignored release folder contains matching source and studio archives. The public studio is current and requires no manual deployment.

## Room program and enclosure identity · 16 December 2026

Added room tracking across structural edits, an opt-out pin, unplaced label review and reassignment, function and area targets, color plans, interactive same-level door diagrams and program schedules. New fields are optional. The three browser workflows exercise dragging a partition across its label, restoring a detached room, undo and redo, native backup, SVG, CSV, printed schedule content and a narrow Chinese interface with imperial targets. The unit suite now has 69 tests. To regenerate the visual references use `RECORD=1 npx playwright test program`. See the guide for the distinction between door connectivity and floor clearance.

## Fitted branches and Cedar Reading House · 16 December 2026

[Room program d71a75b deployed successfully](https://github.com/Ndrw1005/Habitat/actions/runs/49741261995). The public check verified 13 assets. Added opt-in branch trimming on continuous walls and shared T, Y and crossing nodes. Wall profiles are shared by the floor plan, slab calculations, section cuts, 3D, DXF and GLB. The seventh editable example, Cedar Reading House, has a mixed-thickness hub, three angled terminations, pocket doors and a skylight. The example exports without geometry diagnostics or GLB validator warnings. Reproduce its backup and captures with RECORD=1 npx playwright test reading.

The branch release passed all 75 unit tests and 35 production Chrome workflows. Next priorities are exterior grade projection and drawing controls. Preserve bilingual UI coverage and the signed wall-face matching regressions.

## Exterior grade and projected visibility · 16 December 2026

[Cedar Reading House deployed successfully](https://github.com/Ndrw1005/Habitat/actions/runs/49742458149). Verified 13 files and six live workflows including offline and library transfer. Added façade and offset terrain profiles to elevations, locator and elevation tags, three drawing styles, projected skylight and transom geometry, depth-plane visibility and clipped backgrounds for section cuts. The guides describe the assumptions. New regressions cover 28 elevations, 112 cut contexts, four-direction grade sampling, concave plots and vector export. Reproduce the Hillside example with RECORD=1 npx playwright test elevations.

The local production suite passed 84 unit tests and 36 browser workflows. Next work is persistent drawing collections and title blocks. Keep view settings in the native project, regenerate drawing geometry on changes and preserve the one-click portfolio packet.

## Saved drawing sets · 16 December 2026

[Elevation release 06c0214](https://github.com/Ndrw1005/Habitat/actions/runs/49767121973) passed its public asset check and four live Chrome workflows. Added project-owned, ordered A3 sheets with individually editable views and titles, scale requests with fit warnings, title blocks, linked floor references and recoverable missing levels. Schedules flow across as many pages as needed. Camera sheets store parameters and regenerate their images. SVG and 4200 × 2970 PNG export the current page. A ZIP includes every SVG in the print selection.

Production verification passed 88 unit tests and 39 Chrome workflows. The saved book and missing-level checks also passed in local WebKit and Firefox, as did the elevation workflow. Inspected the resulting five-page A3 PDF, cover, plan and schedule. Use RECORD=1 npx playwright test book.spec.ts to recreate the sample and npx playwright test book.spec.ts for normal regression. Next work is direct arrangement of several figures and material swatches on one sheet.

## Presentation board · 16 December 2026

[Saved drawing sets a02d070](https://github.com/Ndrw1005/Habitat/actions/runs/49768985598) deployed. All 14 assets and five public browser workflows verified. Added editable multi-figure boards with three populated layouts and a blank page, 12 figure types, draggable frames, alignment guides, keyboard nudging, numeric position and size, per-figure view controls, room legends, finish samples, captions and overflow review. Board changes are undoable in saved sheets. The source file stores frame parameters. Exported sheets embed generated images and omit editing controls.

Passed 91 unit tests and 41 production Chrome workflows. Use RECORD=1 npx playwright test board.spec.ts for the Reading House materials page, native example and captures. The mobile exercise uses a 390 px browser viewport and Traditional Chinese. Next modeling opportunity is shared opening assemblies for plan, GLB, elevation and light, followed by richer door and window designs. Preserve previous project defaults.

## Opening assemblies and Lantern Studio · 16 December 2026

[Presentation boards cf533a4](https://github.com/Ndrw1005/Habitat/actions/runs/49770947187) passed deployment. Seven browser checks and all 14 public assets verified. New shared opening assemblies keep moving panels, jambs, glass and bay caps coordinated between plan, the inspector detail, 3D, drawing surfaces, DXF, GLB and direct sunlight. Glass finish and frame material are independent. The append-only CSV extension adds style, panel count, travel, glass and projection. Reversing a host during merge preserves the world orientation of its openings.

Lantern Studio is the eighth example. Its 63.24 m² interior, six-panel folding door, angled bay, clerestory, two saved cameras and four-sheet set are editable. The example exported with zero GLB validator warnings or errors. The local production suite passed all 98 unit tests and 42 browser workflows. Reproduce the model and images with RECORD=1 npx playwright test lantern. Next, distinguish frame width from usable travel and bring panel positions and movement into circulation studies.

## Door clearance and circulation · 16 December 2026

[Lantern Studio 77cfa1e](https://github.com/Ndrw1005/Habitat/actions/runs/49773078443) deployed. Verified all 14 assets and three live workflows. The inspector now distinguishes straight-through gap from the opening width and compares current and maximum travel. Turn on Check panel travel to identify obstructions in plan. The route study can include current or fully open leaves, with a frame-only default for continuity. The model and exports retain the authored poses.

The local production suite passed 102 unit tests and 43 Chrome workflows. Recreate the swing study with RECORD=1 npx playwright test motion.spec.ts. Next, use actual tread polygons and overhead slab cuts to locate headroom conflicts and improve the stair connection study.

## Tread headroom · 16 December 2026

The inspector and plan now show a per-tread clearance profile, a variable target, a minimum and overlapping plan regions for slabs, ceiling panels, beams and other stairs. Analysis uses the same polygon intersections at a 2 m design reference. Corrected a 5 mm overlap at the top of the Courtyard House stair and linked its opening. Existing files keep their geometry. The new diagnostic can flag old overlaps.

Local production passed 106 unit tests and 44 Chrome workflows. Reproduce the two-storey beam and cut study with RECORD=1 npx playwright test headroom.spec.ts. Next assess sloped roof undersides, stair approaches and connections between storeys. Keep untested overhead surfaces explicit.

## Linked roofs and dual pitches · 16 December 2026

Verified the two preceding deployments, including five workflows and all public assets at ed4fb55. Roof over walls, Roof over selection and Link to current walls capture explicit wall membership. Added mansard and gambrel roofs, two pitches, adjustable break position, a section profile and surface area readout. Plane-aware tread clearance includes roof coverings, frame and glazing. Reworked Courtyard House to move its lower roof and upper partition clear of the stair. Existing projects are unchanged. The 3D selection preserves glass and finish appearance. Clipping loops are normalized before triangulation.

Local verification passed 112 unit tests and 46 Chrome workflows. Recreate the GLB validation, editable cabin variation and image with RECORD=1 npx playwright test pitched.spec.ts. Reproduce the revised collection with npx playwright test examples.spec.ts and inspect test-results/artifacts/examples. Next focus on survey-based terrain, cut/fill estimates and preserving the common grade in all outputs.

## Terrain study and Valley · 16 December 2026

[Roof links 83639b9](https://github.com/Ndrw1005/Habitat/actions/runs/49823514362) deployed. Verified 14 assets and five public workflows. Terrain study adds editable spot heights, CSV exchange, independent draft history, relief and cut/fill maps, configurable contours, whole-plot leveling estimates and centre-height relationships for objects. Added a 17-point local survey and editable Valley variant. The grade is shared by the plan, GLB mesh, DXF, site sheet, cut sections and elevation lines. Updated third-party notices for Delaunator.

Passed 118 unit tests and 48 production Chrome workflows. The test pyramid integrates to 100 m³, with 12.5 m³ cut and 62.5 m³ fill at its half-height plane. RECORD=1 npx playwright test survey.spec.ts reproduces the edited survey, balanced estimates, fresh GLB validation, native file and English and Traditional Chinese captures. Next draft stable opening identifiers across edits and further develop published schedules.

## Opening register and illustrated schedules · 16 December 2026

[Survey terrain ea00898](https://github.com/Ndrw1005/Habitat/actions/runs/49825646299) deployed and passed six public workflows and a 14-file check. The new register retains printed identifiers through deletion, host and level changes. Locate individual doors and windows, preview a numbering series, apply a filtered set, or export just the visible rows in display order. Illustrated schedules include closed elevations, current panel positions, finishes and dimensions. Saved sets paginate diagrams in groups of six.

Passed 121 unit tests and 49 production Chrome workflows. RECORD=1 npx playwright test register.spec.ts reproduces the register, deletion, SVG and PNG checks. The saved-set test checks that 17 windows expand to three pages and the following drawing gets number 04. Next explore adjustable sunshades and an explicit beam-only solar study with user assumptions.

## Sunshade study · 16 December 2026

[Opening register 1c8547b](https://github.com/Ndrw1005/Habitat/actions/runs/49827698759) deployed. Verified 14 assets and six public workflows. Glazed openings now accept a canopy with optional full-height fins and independent facing. The study compares a closed aperture with and without the proposal against a fixed context. It exports 48 direct-gain samples per unique comparison day. The controls use project units, the map respects aperture proportions and the plan shows each panel. Panel movement and tread clearance now include the new solids.

All 50 local production workflows and 126 unit tests passed, including a half-shaded reference at the equinox, blocked openings and fitted fins. RECORD=1 npx playwright test shading.spec.ts captures an editable example and checks GLB validation, CSV, undo, redo, reload and removal. Next improve projected exterior dimensions for floor plans.

## Exterior dimensions · 16 December 2026

Published floor plans can use outside dimensions, totals, legacy wall axes or manual measurements alone. The new sheet template defaults to exterior chains. Projected lengths follow the union of visible walls, with projected rough openings and staggered labels in paper coordinates. A note beside the units reports intervals too crowded to label. Previous drawings retain their setting. Passed 130 local unit cases and 51 production workflows. Unit coverage includes shifted and screened windows, oblique projections, a recess and dense labels. RECORD=1 npx playwright test dimensions.spec.ts refreshes the Pine Cabin sheet and checks that dimensions persist in a saved set. Next add reference axes shared across levels.

## Shared layout grid · 16 December 2026

[Sunshade study 818b5cf](https://github.com/Ndrw1005/Habitat/actions/runs/49830091160) deployed. Verified all 15 assets and five public workflows. Added a project-wide reference grid with rotation, repeated and unequal bays, fit to wall axes, line and intersection snapping, plan visibility, sheet inclusion and two DXF layers. Add a floor of independent columns in one undoable edit. Existing column centers are skipped. The browser test snaps a wall to two exact points on a 17° grid, places 12 columns, reloads and checks a printed sheet. Mobile controls accept Traditional Chinese punctuation. RECORD=1 npx playwright test guides.spec.ts refreshes the preview.

Passed 133 local unit cases and 53 production Chrome workflows. Next support precise first points, grid references and polar coordinates from the keyboard.

## Precise point entry · 16 December 2026

[Exterior dimensions 38853d5](https://github.com/Ndrw1005/Habitat/actions/runs/49831260396) deployed. Verified all 15 public assets and six workflows. Grid release 11c5de3 is [in the Pages pipeline](https://github.com/Ndrw1005/Habitat/actions/runs/49832558299). Tools Wall, Room, Roof and Measure now accept starting coordinates and polar distances, with a preview, direct grid intersection lookup and a field for paste and full-width entry. The keyboard browser test draws a closed 8 × 4 m rectangle without a mouse and checks exact dimension endpoints on a fitted grid. Points enter in project units, geometry is stored in metres. Geometry entered from a grid remains independent.

Passed 135 unit cases and 54 local production Chrome workflows. Follow up on GitHub deployment results and live checks. Next priorities include connecting multi-floor circulation, measuring stress cases and checking large projects across 2D and 3D exports. See ROADMAP.md and VERIFICATION.md for scope.

## Building routes · 17 December 2026

[Layout grids](https://github.com/Ndrw1005/Habitat/actions/runs/49832558299) and [keyboard points](https://github.com/Ndrw1005/Habitat/actions/runs/49833185636) deployed. The combined public revision passed a 15-asset check and seven workflows. Study → Building routes now connects clearance grids across straight, L-shaped and U-shaped flights. It reports blocked landings, identifies unsupported spirals, lets the designer choose rooms or floor points and exports a measured 3D itinerary. Walk follows the actual elevations and updates its minimap. Shifted stairs at Hillside and Foundry Loft to give the approaches more room. Refreshed their downloadable native files. Foundry Loft has 191.08 m² of interior area after shortening its stair void. Older printed examples are independent snapshots.

The default comparison in the fresh three-story Hillside project traverses two stairs and five segments, totaling about 38.7 m. All 142 local unit cases and 57 production browser workflows passed. Seven route unit tests exercise obstruction, alternate stairs, unsupported approaches, headroom, turns and playback. RECORD=1 npx playwright test routes.spec.ts captures the map and updates the two editable files. Next measure large projects with a public assembly hall generator and profile the plan editor.

## Alder Hall and large plans · 17 December 2026

[Building routes 8a98c3f](https://github.com/Ndrw1005/Habitat/actions/runs/49893576331) deployed. Verified all 16 public assets and seven workflows. The new Assembly hall template generates 32 to 4,560 individually editable chairs, layouts, room finishes, an entrance colonnade, clerestories, skylights, a drawing set and three camera views. Sections and 3D use the same furniture parts. The editable 1,000-seat example has 1,216 entities. RECORD=1 npx playwright test hall.spec.ts updates its screenshots, native file and SVG. Passed 148 unit cases and 59 production browser workflows. The scale benchmark is opt-in and recorded in VERIFICATION.md. Median diagnostics for 4,877 entities decreased from 233 to 19 ms in the local samples after spatial indexing. Next improve lighting in progressive still exports.

## Lighting and presentation · 17 December 2026

[Alder Hall 05475fd](https://github.com/Ndrw1005/Habitat/actions/runs/49895663610) deployed. Clear and overcast lighting now uses a locally generated sky and reflections. Times for sunrise, golden hour, sunset and dusk follow the date and latitude. Progressive stills add depth-based contact shading with padded tiles and four adjustable color treatments. Compare an 800 px proof to the viewport with the divider. These effects are illustrative. See GUIDE.md for limitations and the four Lantern Studio views.

Passed 152 unit cases and 61 production Chrome workflows. RECORD=1 npx playwright test lighting.spec.ts regenerates the comparisons. The browser tests measure color and brightness changes in actual frame data and check the preview slider, narrow layout, seasonal times and saved perspective. Next explore lines of sight across tiered seating.

## Seat sightlines · 17 December 2026

[Lighting 984f177](https://github.com/Ndrw1005/Habitat/actions/runs/49898729148) deployed. Checked 16 public assets and six workflows including actual image data and offline GLB. Study → Seat sightlines traces lines from individual chairs to one movable target. A worker handles solid intersections, person cylinders and a comparison across target heights. The project can retain the study settings on each level and save seat cameras. A3 SVG and PNG exports include a section and comparison graph. The CSV lists individual rays and the first obstruction. RECORD=1 npx playwright test sightlines.spec.ts refreshes the examples. Use a generated 1,000-seat hall to reproduce the guide. Nine unit cases and two browser tests exercise the new analysis. Limitations include single-level tests, furniture approximations and a single focus point.

Release checks passed 161 unit cases and 63 production Chrome workflows. Next improve window arrays across matching walls.

## Multi-floor window arrays · 17 December 2026

Seat sightlines c603415 entered the [Pages pipeline](https://github.com/Ndrw1005/Habitat/actions/runs/49901152260). Window array now previews every matched floor and can skip individual bays. It handles opposite wall directions, plan intersections and blocked openings. Changing settings is reversible before insertion and the batch is one undo step. Corrected a CSS collision between the study panel and the window dialog. Passed 165 unit cases and 64 production Chrome workflows. The independent scale benchmark remains opt-in. RECORD=1 npx playwright test facade.spec.ts refreshes the example. Review VERIFICATION.md for public release evidence.

## Release handoff · 17 December 2026

Both c603415 and [f318939](https://github.com/Ndrw1005/Habitat/actions/runs/49902555990) deployed successfully. The latter is the current app release. The subsequent commit records verification only. Ten public workflows and all 17 asset checks passed. See VERIFICATION.md for commands. Local source and studio ZIP files for f318939 passed integrity checks in release/. Run npm ci and npm run verify before continuing. The scale benchmark runs separately with npm run benchmark after a build.

Next priorities include wall junction geometry at unequal heights, survey breaklines and grading pads, and physical sheet calibration. For sightlines, investigate multi-point targets and overhead obstructions. For window patterns, retain existing host IDs and opening marks when exploring partially overlapping spans. Document limits alongside each study and keep both language guides in sync.

## Pass 5 baseline and precision editing · 17 December 2026

See PASS5.md for priorities. Clean production baseline at f318939 passed 165 unit cases and 64 Chrome workflows. Recorded the isolated opt-in benchmark in pass5-before.json. The first update adds unit and arithmetic parsing, draft feedback, relative adjustments and precise arc and polygon entry. Six selected development browser workflows passed, including Traditional Chinese.

### 17 December · Professional studio release, first two deployments

See [the release plan and work ledger](PASS5.md) and [verification report](VERIFICATION.md). The public app at f891180 includes keyboard expressions, live split views with projected picking, opt-in overlap resolution and reusable opening types. Next prioritize the Civic Library brief and alternatives. Keep earlier samples editable and use the actual studio for all published imagery. Local recovery files are release/Habitat-source-f891180.zip and release/Habitat-studio-f891180.zip.
