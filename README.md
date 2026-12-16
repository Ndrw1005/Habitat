# Habitat

Habitat is a local-first architectural design studio. Draw a building, navigate it in 3D, compare options for light and movement, then issue an A3 drawing set from the same project.

![Habitat with an editable Courtyard House](docs/gallery/home.png)

[Open Habitat on GitHub Pages](https://ndrw1005.github.io/Habitat/) · [Studio guide](docs/GUIDE.md) · [繁體中文入門指南](docs/GUIDE.zh-TW.md) · [Build and deployment status](https://github.com/Ndrw1005/Habitat/actions/workflows/pages.yml)

Choose **English** or **繁體中文** in the upper-right corner of the home page or the lower-right corner of the studio. Habitat remembers your choice in this browser.

## Local development

Use Node 22.16 or newer. From the repository root, run the following commands.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. **Guide → Start a guided project** teaches the editor through an eight-step garden studio. **Open studio** restores the recent local design or starts from Courtyard House. Use a current desktop browser with WebGL 2 for the full experience. No account, API key or external asset service is needed.

Browser storage is local to a site, port and profile. Export **.habitat** for one current design or use **Projects → Transfer library** for a [backup with version history](docs/GUIDE.md#move-a-library). Never rely on browser storage as your only copy.

## Explore

| Workspace | What to try |
|---|---|
| [Plan](docs/gallery/plan.png) | Draw connected walls, add an arc or polygon, stretch a shared corner, assign wall finishes and edit openings. |
| [Assembly hall](docs/gallery/assembly-hall.png) | Generate a numbered seating plan and compare the [stage](docs/gallery/hall-stage.png) and [audience](docs/gallery/hall-seats.png) views. |
| [Seat sightlines](docs/gallery/sightlines.png) | Inspect the first obstruction, compare stage heights and issue a [seat report](docs/examples/Alder-sightlines.svg) with [1,000 sightlines](docs/examples/Alder-sightlines.csv). |
| [Layout grid](docs/gallery/layout-grid.png) | Set out repeated or uneven bays, snap walls on rotated axes and place a floor of columns. |
| [Room program](docs/gallery/program.png) | Set a brief for each room, trace [door links](docs/gallery/doors.png) and export the [area plan](docs/examples/Area-plan.svg). |
| [Terrain study](docs/gallery/valley.png) | Import a [local survey](docs/examples/Valley-survey.csv), move points and estimate [cut and fill](docs/gallery/earthworks.png) in the [Valley model](docs/examples/Valley.habitat). |
| [Linked roofs](docs/gallery/mansard.png) | Fit a roof to wall axes and edit two pitches in the [mansard cabin](docs/examples/Mansard.habitat). |
| [Building routes](docs/gallery/building-routes.png) | Follow a route across three floors, change the target width and review blocked stairs. |
| [Clearances](docs/gallery/headroom.png) | Review stair headroom, [door movement](docs/gallery/swing-study.png) and routes with doors in different positions. |
| [Dimensioned plans](docs/gallery/dimensions.png) | Project outside faces and window or door jambs onto the four sides of an [A3 plan](docs/examples/Cabin-dimensions.svg). |
| [Window array](docs/gallery/facade.png) | Line up bays across floors, review conflicts and keep the chosen windows editable. |
| [Opening register](docs/gallery/register.png) | Locate and number openings and publish [illustrated A3 schedules](docs/gallery/opening-plate.png). |
| [Sunshade study](docs/gallery/shade-study.png) | Compare seasonal gain with a [cedar canopy](docs/gallery/canopy.png) and fins in [Shaded Studio](docs/examples/Shaded-Studio.habitat). |
| [Moving openings](docs/gallery/folding-door.png) | Set folding panels, hinge travel, slider tracks, bay depth and glass in [Lantern Studio](docs/gallery/lantern-studio.png). |
| [Interiors](docs/gallery/layout.png) | Select a room, preview a furniture arrangement and move, align or repeat its components. |
| [3D](docs/gallery/scene.png) | Orbit, drag a window sill, remove the roof, isolate a story and walk through the building. |
| [Versions](docs/gallery/comparison.png) | Compare a saved version with the active project and open an earlier option as a separate design. |
| [Study](docs/gallery/sunlight.png) | Check net and gross area, compare eight north angles and trace a [clear path](docs/gallery/route.png) between two points. |
| [Elevations](docs/gallery/hillside-elevation.png) | Trace a sloping site, compare setbacks and export a [monochrome elevation](docs/examples/Hillside-elevation.svg). |
| [Presentation board](docs/gallery/board-editor.png) | Arrange drawings, cameras, captions, room legends and project finishes. [Sample board](docs/examples/Reading-House-board.pdf) · [Editable project](docs/examples/Reading-House-board.habitat) |
| [Sheets](docs/gallery/portfolio.png) | Compose a cover, save a [custom drawing set](docs/gallery/drawing-set.png), set the title block and export PDF, PNG, SVG or a ZIP of numbered sheets. |

## Editable examples

Each project opens as a new copy. Choose **Projects → Import .habitat** to open a downloaded file.

| Design | Stories | Interior area | Focus |
|---|---:|---:|---|
| [Courtyard House](docs/examples/Courtyard-House.habitat) | 2 | 205.17 m² | Courtyard, screens, terrace and pool |
| [Pine Cabin](docs/examples/Pine-Cabin.habitat) | 1 | 72.94 m² | Compact living under a pitched roof |
| [Foundry Loft](docs/examples/Foundry-Loft.habitat) | 2 | 191.08 m² | Tall studio and mezzanine |
| [Hillside Residence](docs/examples/Hillside.habitat) | 3 | 400.44 m² | Lower ground, double-height living and a bedroom gallery |
| [Orchard Pavilion](docs/examples/Orchard-Pavilion.habitat) | 1 | 73.08 m² | Repeated structural bays and shade |
| [Cedar Reading House](docs/examples/Cedar-Reading-House.habitat) | 1 | 155.90 m² | Three-way timber junction, angled partitions and a folded roof |
| [Lantern Studio](docs/examples/Lantern-Studio.habitat) | 1 | 63.24 m² | Operable folding doors, projecting bay and [four saved drawings](docs/gallery/lantern-board.png) |
| [Alder Hall](docs/examples/Alder-Hall.habitat) | 1 | 1,418.48 m² | 1,000 editable seats, a glazed foyer and a [raked section](docs/examples/Alder-section.svg) |
| [Inlet Gallery](docs/examples/Inlet-Gallery.habitat) | 1 | 142.41 m² | Gallery proportions and enclosure |

Orchard Pavilion and Inlet Gallery are also adjustable generators under New project. For a focused exercise, try the [oblique workshop](docs/examples/Oblique-workshop.habitat) with [mitered walls](docs/gallery/oblique.png). The [collection measurements](docs/examples/collection.json) are calculated from exported models.

![Hillside Residence in June](docs/examples/Hillside-June.png)

Open the [five-page critique](docs/examples/Hillside-critique.pdf) and its [editable sheet set](docs/examples/Hillside-critique.habitat). Review the [15-page drawing set](docs/examples/Hillside-drawings.pdf), [portfolio SVG](docs/examples/Hillside.svg), [cut section](docs/examples/Section.svg), [December render](docs/examples/Hillside-December.png), [supersampled courtyard](docs/examples/Courtyard-presentation.png), [schedules](docs/examples/Hillside-schedules.csv), [DXF](docs/examples/Hillside-lower.dxf), [exploded axonometric](docs/examples/Axonometric.pdf) and [recorded camera path](docs/examples/Courtyard%20House.webm).

Compare [midday](docs/gallery/lantern-noon.png), [golden hour](docs/gallery/lantern-gold.png), [sunset](docs/gallery/lantern-sunset.png) and [dusk](docs/gallery/lantern-dusk.png) in Lantern Studio. The [presentation preview](docs/gallery/proof.png) compares an interactive view with a four-sample still before a larger export.

## Development and verification

| Command | Result |
|---|---|
| `npm test` | Geometry, persistence, physical reference cases and design operations |
| `npm run build` | Type checking, static assets and versioned offline cache in dist |
| `npm run preview` | Serve the built application locally |
| `npm run e2e` | Browser workflows against Vite development mode |
| `npm run verify` | Unit suite, production build and browser suite mounted at /Habitat/ |
| `npm run benchmark` | Measure 1,216 and 4,877 entities after building, in local Chrome |
| `npm run format` | Format src and tests |

Local browser tests use installed Chrome. CI uses Playwright Chromium. Use `npx playwright install chromium` and `CI=1 npm run verify` on systems without Chrome. See the [verification report](docs/VERIFICATION.md) for the other engines and release procedure. The included Pages workflow publishes only dist after successful checks in a repository configured for GitHub Actions Pages.

## Scope and documentation

Habitat is for conceptual design and education. Review drawings, dimensions and calculations independently before using them for real building decisions. The editor does not certify structure, accessibility, egress, daylight or energy compliance.

- [Studio guide and shortcuts](docs/GUIDE.md)
- [Architecture, calculation assumptions and storage](docs/ARCHITECTURE.md)
- [Verification and deployment](docs/VERIFICATION.md)
- [Limitations and prioritized roadmap](docs/ROADMAP.md)
- [Development ledger](docs/PROGRESS.md)
- [Third-party licenses, fonts and assets](public/notices.txt)

The application source, sample architecture and original artwork have no redistribution license selected. Third-party components retain their own terms.
