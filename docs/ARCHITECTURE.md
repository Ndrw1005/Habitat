# Engineering notes

## Boundaries

The application uses React, TypeScript, Zustand, SVG and Three.js. Vite builds relative-path assets. There is no application server, analytics endpoint or runtime third-party content. UI source is under src/ui. The project is the only persisted design state.

| Source | Role |
|---|---|
| model/schema.ts | Zod version 1 decoder and discriminated entities |
| model/catalog.ts, examples.ts, generators.ts | Parametric object defaults, materials and six editable designs |
| model/geometry.ts | Projection, cuts, polygons, enclosure discovery and area |
| model/operations.ts | Validated transformations, dependent references, splitting and duplication |
| model/analysis.ts, daylight.ts, walk.ts | Areas, diagnostics, solar studies and movement |
| scene/build.ts, viewport.ts, materials.ts | Mesh generation, instancing, lighting, cameras and pick references |
| model/drawings.ts, ui/Drawing.tsx, ui/Sheets.tsx | SVG drafting, projection, sections and drawing sheets |
| store.ts, io/storage.ts | Edit transactions, undo, optimistic storage and snapshots |
| io/exchange.ts | DXF, CSV and on-demand binary glTF |
| scripts/offline.mjs | Static asset manifest and scoped cache generated after bundling |

## Geometry and consistency

Lengths in the project are metres. A plan point is [x,y] with Y down. World coordinates are [x,elevation,y]. Rotation is clockwise in plan degrees. Story elevations are the base datum plus lower floor-to-floor heights. A zero wall height follows its story. Opening position u is a normalized center on the wall. A fixed minimum jamb and a separation tolerance protect wall segments. Rejecting an invalid edit leaves the prior revision intact.

A wall has square end caps extending half its thickness. Vertex calculations round to one micrometre where appropriate. The polygon-clipping library unions physical wall footprints. Interior rings are candidates for rooms. Isolated solids, nested enclosures and explicit cuts are subtracted. Polylabel finds interior label points. Room metadata uses a persistent point in plan. Moving the boundary beyond that point can orphan the metadata. A WeakMap memoizes geometry by immutable level. The slab is a union of solids and enclosed interior faces minus voids. Triangulation uses Earcut. Intersecting render boxes can have coincident faces even when their 2D union is correct.

Walls are divided into sill, header and full-height spans so openings are true holes. Hosts own dimensions and references, while independent objects retain positions and rotations. Groups select and translate together. Splitting and copy operations remap host IDs. Plan and 3D both route edits through validation and the same history. Undo has 80 project revisions per session. The local record uses a read-write IndexedDB transaction comparing expected revision. Multiple tabs cannot silently replace newer work. File imports receive fresh project IDs. The schema supports defaults for fields added within version 1. Unsupported major versions are rejected. Add explicit migrations and golden file tests before writing version 2.

## Calculations

- Net floor area sums enclosed interior polygons with wall faces, holes and islands excluded. Outside and Void tags exclude enclosures from the sum. Perimeter includes hole edges.
- Gross slab area sums slab polygons per level. Footprint is their projected union across levels. Coverage divides footprint by the rectangular plot area. Floor area ratio divides gross slab area by the same plot area. Decks and independent volumes are excluded.
- Nominal volume is net area times story height per room. It omits additional air above slab openings, roof spaces and differences in ceiling thickness.
- Window area is the sum of rough window widths times heights. The ratio uses every wall centerline length times wall height, including partitions. It is not an exterior-only facade ratio. Quantities sum both longitudinal wall faces less openings with room floors by material. Caps, reveals, junction corrections, construction waste and costs are excluded.
- Solar declination in degrees is 23.45 sin(2π(284 + ordinal day)/365). Hour angle is 15° times solar hours from noon. Latitude rotates the equatorial vector into east, north and up. Plan north rotates the horizontal component. Time is apparent solar time with no time-zone or equation-of-time correction. The UI uses 2025 as a non-leap reference calendar.
- The window table tests the center in half-hour bins against other same-story wall centerlines. Both directions of a window are considered and obstructing walls are opaque. The floor worker casts rays from a bounded grid at hourly midpoints. A ray must reach a wall before the assumed ceiling and clear obstructions through the glazed portions of windows or glass/sliding doors, or above lower walls. It omits frame subdivisions, roofs, external shading, glass transmittance, diffuse skylight, reflections and weather. This is geometric potential exposure, not illuminance or a certified simulation.
- Diagnostics are heuristics. They cover free wall endpoints, openings near junctions, selected furniture overlaps and stairs above 210 mm rise or below 220 mm run, landing mismatches and slab conflicts. These thresholds are design prompts, independent of any local code. They do not establish safe circulation.

## Rendering

The builder batches repeated geometry by material into instanced meshes. Each instance carries an entity ID and story index for ray picking. Polygon faces use local UVs, box texture UVs are scaled in the shader. Seeded materials and vegetation are generated locally. The scene uses hemispheric light, directional shadows, up to 12 emissive fixtures with point lights and filmic tone mapping. Fixtures are illustrative. Shadow maps are cached during orbit. The renderer schedules frames on change and while walking. Animated sunlight uses recalculated solar vectors. The fallback for unavailable WebGL is SVG drafting.

GLB export expands instances into ordinary mesh nodes with shared geometry. Materials that depend on custom UV projection may look different. Elevations use depth-sorted projected faces. Sections use plane intersections of footprints and roof faces. Furniture symbols and cut silhouettes are schematic. Complex oblique occlusion and overlapping roofs require visual checking.

## Release

Node 22.16 was used for development. Run npm ci, npm test, npm run build and npm run e2e. The production-only test expects a static preview via HABITAT_URL. The Pages workflow runs on pushes to main in an explicitly approved public repository. Select GitHub Actions as the Pages source before the first deployment. Inspect the workflow and open the published URL in a new browser profile. Verify loading, editing, reloading, offline operation and downloads there.

The application, generated textures, procedural furniture, planting, sample designs and brand artwork are original to this workspace. The owner has not selected a redistribution license for the application. Third-party terms, including Inter, Manrope, Lucide, React and Three.js, are bundled in [notices.txt](../public/notices.txt). Run node scripts/credits.mjs after changing dependencies. Test tools and compilers remain development dependencies as recorded in package-lock.json.
