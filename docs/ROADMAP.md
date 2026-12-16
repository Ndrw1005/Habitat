# Release scope and next work

## Working today

One local project drives measured plans, cut openings, material finishes, 3D scenes, saved views, room schedules, solar and circulation studies and print sheets. The editor also has floor duplication, basement insertion, polygon massing, segmented arcs, terrain, seven roof forms with skylights, four stair layouts, furniture proposals, layout arrays, snapshots, camera recordings and an eight-step lesson. The [guide](GUIDE.md) covers operation. The [test report](VERIFICATION.md) records the exercised combinations.

## Highest priority

1. **Release quality.** Keep the live site verified in a clean browser after deployment. Exercise the project library, service worker, export downloads and a saved-project round trip on every release. Keep personal designs outside source control.
2. **Junctions and constraints.** Two-way corners and optional T, Y and shared-endpoint crossing nodes support fitted trims. Unequal heights, unbroken crossings and unsafe cuts still need work. Partial overlaps, acute joins and coplanar faces may show seams or duplicate material estimates. Replace the render spans at junctions with constrained boundary faces. Preserve openings, finishes, anchors and adjacent dimensions in an edit corpus covering oblique walls and T-junctions.
3. **Persistent relationships.** Stair openings can follow stairs. Roof rectangles can track selected wall axes, including through split and merge operations. Room labels now follow signed wall boundaries and can be recovered in Room program. Extend this to boundary outlines rebuilt from entirely new walls. Add migration fixtures before changing the file version.
4. **Drafting and print accuracy.** Elevations and section context now use depth planes and clipped visibility. Elevations and sections follow the modeled site. Test very large drawings, stepped excavations, glass transparency and roof closures. Printed opening marks persist across edits and schedules can include diagrams. Floor plans use three rows of projected dimension labels with an omission count for dense drawings. Add editable details, label overrides and a physical print calibration. Saved sheet order, title blocks, board figures, sample references and per-view settings now persist. Verify a calibration drawing with a physical print.

## Design and analysis

5. Survey points drive the terrain mesh and whole-site cut and fill. Add breaklines, retaining edges and local grading pads. Extend the roof kernel beyond rectangular local profiles and one rectangular aperture per roof. Add editable arc constraints alongside the existing segmented arcs.
6. A closed-aperture comparison now samples seasonal direct gain with terrain, canopies and vertical fins. Extend indoor light studies to nearby obstructions, weather inputs and validated reference scenes. Window-center hours, projected exposure and vertical conduction are separate approximations. They cannot establish illuminance, comfort or annual energy demand. Add uncertainty and comparisons against independent simulation cases.
7. Door-link diagrams now show same-level adjacency. Building routes connect tested straight, L-shaped and U-shaped stairs across levels. Extend to curved paths and spiral landings. The inspector now checks panel movement and routes can use door positions. Stair headroom includes sloped roof planes and skylight assemblies. Add ceiling checks throughout approach landings and turning clearances. The quick grid tests a single floor and the walkthrough omits collision with furniture, rails and terrain. Any future regulatory profile needs explicit jurisdiction, version and reviewed assumptions.
8. Presentation renders have screen-space contact shading, color adjustments and soft shadows. Solar time now drives a local sky and reflections. Refine camera transitions, indirect lighting, shadow stability and physically scaled material output. Keep the current real-time mode available on laptops. The current generated textures, furnishings and vegetation are illustrative. Video depends on the browser recorder and uses a real-time canvas.

## Interoperability and scale

9. Test additional GLB and DXF readers. DXF uses basic ASCII R12 linework. GLB preserves geometry and material approximations. These are export formats. Native .habitat files provide the editable round trip. Explore IFC only after adding stable spatial hierarchies, typed construction layers and repeatable validation with independent readers.
10. The hall benchmark measures 1,216 and 4,877 entities. The plan now queries nearby walls and furniture checks use a spatial index. Next cap pathological procedural subdivisions, benchmark dense wall intersections and move more polygon operations off the main thread. Profile repeated scene rebuilds and project switching. The current benchmark covers two seating layouts and a small house on one computer.
11. Keyboard points support four plan tools. Extend to polygons and arcs, announced canvas selection, touch navigation and physical-device coverage. Test high zoom, color vision differences and screen readers. Desktop is the primary target.
12. Add optional encrypted project portability and inspectable migration history. Shared live editing, account synchronization and cross-device storage are outside this release. Keep the current standalone workflow.

## Handoff

Read [PROGRESS.md](PROGRESS.md) for completed milestones, run `git status` and `git log -5 --oneline`, then run `npm run verify`. Use a separate test profile. Do not clear a designer's browser storage or overwrite saved examples while debugging. Set RECORD=1 only for a deliberate refresh of the reference artifacts.
