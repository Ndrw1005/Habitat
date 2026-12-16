# Engineering notes

## Boundaries

The application uses React, TypeScript, Zustand, SVG and Three.js. Vite builds relative-path assets. There is no application server, analytics endpoint or runtime third-party content. UI source is under src/ui. The project is the only persisted design state.

| Source | Role |
|---|---|
| locale/ | English source messages, Taiwan Traditional Chinese catalogue, browser preference, template names and fixed-width sheet typography |
| model/schema.ts | Zod version 1 decoder and discriminated entities |
| model/catalog.ts, examples.ts, generators.ts | Parametric object defaults, materials and eight editable designs |
| model/geometry.ts | Projection, cuts, polygons, enclosure discovery and area |
| model/operations.ts, links.ts | Validated transformations, dependent stair cuts, splitting and duplication |
| model/analysis.ts, envelope.ts | Area, facade classification, double-height volume and diagnostics |
| model/daylight.ts, shadows.ts, scene/daylight.worker.ts | Solar samples and projected shadow grids |
| model/layout.ts, circulation.ts, walk.ts | Arrangements, repeated layouts, floor clearance and movement |
| model/roomLinks.ts, program.ts | Signed wall-face matching, label recovery, area targets and door topology |
| model/site.ts, stairs.ts, roofs.ts | Shared terrain, tread and panel construction |
| model/documentation.ts | Print scale selection, opening marks, issue page order |
| scene/build.ts, viewport.ts, materials.ts | Mesh generation, instancing, lighting, cameras and pick references |
| model/drawings.ts, ui/Drawing.tsx, ui/Sheets.tsx | SVG drafting, projection, sections and drawing sheets |
| store.ts, io/storage.ts | Edit transactions, undo, optimistic storage and snapshots |
| io/library.ts, ui/Transfer.tsx | Versioned library backups, ownership validation and copy restoration |
| model/compare.ts, ui/Compare.tsx | Level matching, object comparison and building metric deltas |
| io/exchange.ts | DXF, CSV and on-demand binary glTF |
| scripts/offline.mjs | Static asset manifest and scoped cache generated after bundling |

## Geometry and consistency

Lengths in the project are metres. A plan point is [x,y] with Y down. World coordinates are [x,elevation,y]. Rotation is clockwise in plan degrees. Story elevations are the base datum plus lower floor-to-floor heights. A zero wall height follows its story. Opening position u is a normalized center on the wall. A fixed minimum jamb and a separation tolerance protect wall segments. Rejecting an invalid edit leaves the prior revision intact.

Default walls have square end caps extending half their thickness. Optional level.miter resolves two-way nodes with matching heights. The solver intersects offset face lines and accepts both ends together, bounding the trim by available length, opening clearance and a miter limit. Opposite collinear walls meet flush. The profile drives room discovery, slabs, wall prisms, sections, DXF, shadows and path clearance. Front and back surface quantities include the signed change in length. Gross wall area still uses centerlines. Unresolved nodes retain the legacy geometry. Vertex calculations round to one micrometre where appropriate. The polygon-clipping library unions physical wall footprints. Interior rings are candidates for rooms. Isolated solids, nested enclosures and explicit cuts are subtracted. Polylabel finds interior label points. Room metadata uses a persistent point in plan. Moving the boundary beyond that point can orphan the metadata. A WeakMap memoizes geometry by immutable level. The slab is a union of solids and enclosed interior faces minus voids. Triangulation uses Earcut. Intersecting render boxes can have coincident faces even when their 2D union is correct.

Walls are divided into sill, header and full-height spans so openings are true holes. Hosts own dimensions and references, while independent objects retain positions and rotations. Groups select, translate and rotate about a shared bounding center. A pattern remaps group membership independently for each copy. Splitting and copy operations remap host IDs. A stair can follow its level height. A dependent opening stores the stair ID and a margin in the upper level. The transaction resolves dependencies before validation. Import checks the saved dimensions against the lower stair. Copying the cut creates a freestanding aperture. Deleting the stair removes its dependent aperture. Changing story adjacency detaches an existing opening in place. Plan and 3D both route edits through validation and the same history. Undo has 80 project revisions per session. The local record uses a read-write IndexedDB transaction comparing expected revision. Multiple tabs cannot silently replace newer work. File imports receive fresh project IDs. The schema supports defaults for fields added within version 1. Unsupported major versions are rejected. Add explicit migrations and golden file tests before writing version 2.

## Calculations

- Net floor area sums enclosed interior polygons with wall faces, holes and islands excluded. Outside and Void tags exclude enclosures from the sum. Perimeter includes hole edges.
- Gross slab area sums slab polygons per level. Footprint is their projected union across levels. Coverage divides footprint by the area of the plot boundary polygon. Floor area ratio divides gross slab area by the same plot area. Decks and independent volumes are excluded.
- Room volume starts at net area times floor-to-floor height. The intersection of the room with consecutive upper-story slab voids inside enclosures contributes additional volume. A specified ceiling subtracts its finished area times the height between its underside and the next datum. Its panel excludes skylight apertures and voids above. Unlined roof spaces and structural thicknesses are omitted.
- Window area is the sum of rough window widths times heights. The building ratio uses every wall centerline length times wall height, including partitions. The facade study splits walls at centerline intersections and probes both sides of each span, 6 mm beyond its faces. One enclosed side identifies a candidate exterior span. Windows and sliding or glazed door openings contribute to its glazing ratio. The outward normal and project north determine the cardinal bin. Conduction is U × area × temperature difference for opaque and glazed surfaces separately. This simplification omits infiltration, roof, slab, thermal bridges, solar gains and soil temperature. Quantities sum both longitudinal wall faces less openings with room floors and specified ceiling panels by material. Caps, reveals, junction corrections, construction waste and costs are excluded.
- Solar declination in degrees is 23.45 sin(2π(284 + ordinal day)/365). Hour angle is 15° times solar hours from noon. Latitude rotates the equatorial vector into east, north and up. Plan north rotates the horizontal component. Time is apparent solar time with no time-zone or equation-of-time correction. The UI uses 2025 as a non-leap reference calendar.
- The window table tests the center in half-hour bins against other same-story wall centerlines. Both directions of a window are considered and obstructing walls are opaque. Floor exposure uses a separate worker. The worker projects the faces of opaque wall segments, door panels, glazing frames, roof panels, skylight frames, upper slabs, fins and selected solids onto the study plane at every sunlit hourly midpoint. Scanline spans fill a shadow mask with even-odd parity for holes. Cell centers inside room polygons accumulate unshaded hours. The grid spacing is at least 0.2 m, bounded by the longer dimension divided by 108 and a target of 5,000 cells. The top floor receives a flat ceiling if it has no roof. A partial roof leaves the rest exposed. The map excludes geometry on lower stories, terrain, planting, furniture, external context, glass transmittance, reflections, diffuse skylight and weather. The orientation comparison reuses the faces for March 22, June 21 and December 21 at eight north angles. These estimates measure geometric exposure only.
- The site is a polygon on a tilted plane. Slope and aspect determine an elevation gradient, with a small offset below the zero datum. Terrain rendering removes below-grade slab footprints. The model has no terrain survey, graded pads or cut-and-fill solver. A roof has a local coordinate frame, pitch, overhang and optional rectangular aperture. A clipping pass subdivides each pitched panel into opaque, frame and glazing polygons. Stair symbols, section solids, 3D treads and walk samples use the same layout routine.
- Diagnostics are heuristics. They cover free wall endpoints, openings near junctions, selected furniture overlaps and stairs above 210 mm rise or below 220 mm run, landing mismatches and slab conflicts. These thresholds are design prompts, independent of any local code. They do not establish safe circulation.

### Optional branch fitting

With both miter and fitBranches enabled, a terminating partition intersects the near face of one continuous host. Its two trim distances are resolved independently. The projected width reduces the covered host finish on the appropriate side. For a shared endpoint of three or more arms, sort outward rays by angle, intersect consecutive offset face lines and add the common center to each ring. All wedges must pass the span, height and opening tests before applying a node. Earcut triangulates the resulting four to six vertex profiles, including concave seams. Quantities account for both skew and inset. Free wall caps remain outside the face estimate. Coincident overlapping branches can still double-count hidden surfaces.

## Room identity and planning

A version 1 room marker can carry optional function, target (square metres), follow and unplaced fields. During structural edits, compare the signed wall IDs supporting the outer edges of each net room polygon. An exact signature takes precedence over the old point. When a new partition breaks that signature, prefer the containing region, then overlapping regions with supporting faces. Opposite partition faces cannot inherit one another's labels. Each room accepts one claim. Losing claims and ambiguous splits remain stored with unplaced set. Explicitly moved markers and pins keep their coordinates. Recovery is a separate edit. Reading a file never runs this matching pass.

Room functions group interior polygons only. Project shortfall sums max(target − measured, 0) independently by room. The adjacency graph samples door centers and two offsets at 40% of rough width, 10 mm beyond each wall face. Consistent samples on both sides yield one edge. A breadth-first search starts at doors leading outside the outer solid boundary or into a room marked Outside. Slab voids and windows do not create edges. The result describes door connectivity only. It ignores door height, grade, furniture, access restrictions and stairs.

## Spatial studies

Furniture arrangements use six curated sets, aligned to candidate inner wall edges. A reserved area in front of the set, approached doors and bounding rectangles are checked with polygon operations. The search stops at twelve alternatives. It can miss a valid layout. This is a quick placement aid with no structural, reach or accessibility judgment.

The circulation analysis samples slab occupancy at a spacing of at least 35 mm, increasing for plans wider or deeper than 450 cells. It excludes walls across the nominal 0.02–1.95 m height range, narrow jambs, slab holes, stairs, structural volumes and optionally furniture. A separable squared Euclidean distance transform estimates clearance. A sample passes when twice its obstacle distance less one grid step equals or exceeds the requested width. The route uses an eight-neighbor flood fill, with adjacent orthogonal cells required for diagonal moves. Its length follows the grid. The route is feasible in the sampled model and may differ from the shortest physical path. Thin obstacles and narrow pinch points near the grid interval can be missed. The width test assumes a circular footprint and open doors. Movable leaves, door swings, ramps, head turning, handrails, level changes and local regulations need separate review.

A free walk uses wall collision, open door intervals, stair traversal and slab checks. The guided walk follows the chosen polyline by cumulative distance at 1.4 m/s with a short look-ahead. Keyboard movement or drag returns control to the visitor. There is no full physics simulation.

## Rendering

The builder batches repeated geometry by material into instanced meshes. Each instance carries an entity ID and story index for ray picking. Polygon faces use local UVs, box texture UVs are scaled in the shader. Seeded materials and vegetation are generated locally. The scene uses hemispheric light, directional shadows, up to 12 emissive fixtures with point lights and filmic tone mapping. Fixtures are illustrative. Shadow maps are cached during orbit. The renderer schedules frames on change and while walking. Animated sunlight uses recalculated solar vectors. The fallback for unavailable WebGL is SVG drafting.

GLB export expands instances into ordinary mesh nodes with shared geometry. Materials that depend on custom UV projection may look different. Sections intersect the actual cut with footprints and roof panels. Elevation and section background faces carry affine depth planes in view space. The visibility pass clips to the far side of the cut, bounds candidate overlaps and subtracts only the part of each mask closer to the observer. This preserves occlusion at crossing depths and projects opaque roof, curb and glass polygons with interior rings. Glazing uses an opaque drawing fill. Frame offsets, roof end closures and door details are schematic. Large views over 4,500 faces or unsuccessful polygon operations use labeled mean-depth sorting. Surfaces are cached by project identity, orientation and most recent cut.

Opening geometry is defined in wall-local coordinates, x along the host and y along its perpendicular. The hinge and side flags mirror the complete mechanism. Merging a reversed host toggles both to preserve world orientation. The assembly supplies frame, panel, glass, handle and cap primitives. Native data stores the travel fraction and optional even panel count, bay depth and glazing material. Plan and DXF project panel centerlines. GLB and WebGL use rotated parts, with polygonal bay caps. Section, elevation and direct-sun geometry use the same prisms, omitting handles. A visibility preprocessing pass rejoins coplanar wall fragments around the actual cut. Folding leaves rotate together at alternating angles with a thickness-dependent upper bound. Pocket geometry stops at the host reveal. Pocket depth, hinges, transmittance and hardware are schematic. Walking treats doors as passable.

The grade locator projects the nearest edge of the union of excavated slabs. Disjoint edges cannot change order between vertex events. The sweep compares active edges by depth and interpolates between separate wings. A second mode uses an offset plane. Both traces clip to the site polygon, including re-entrant boundaries, before mapping to negative world height. This is a projected ground reference. Section earth bands instead intersect the subtracted terrain at a single cut plane. Furniture symbols and cut silhouettes are schematic. Complex oblique occlusion and overlapping roofs require visual checking.

## Issuing drawings

A sheet has a 1260 × 891 viewBox on 420 × 297 mm paper. A drawing at 1 to N uses 3000/N drawing units per metre. The full-page fit chooses the first supported denominator large enough to include the model and annotation allowance. Miniatures use independent graphic scales. The portfolio checkbox adds print-only siblings for each generated sheet. Saved sets use the optional version 1 sheets array. An entry stores its level UUID, view and drawing settings, and can carry a snapshot of camera parameters. Plans referencing deleted floors remain explicitly unassigned until repaired. A schedule expands at print time according to its row count. The active page can occur anywhere in the print DOM. Only that page is visible on screen. The optional titleBlock applies to every template and saved sheet.

Presentation boards store bounded frames in integer units of one third of a millimetre. Each frame has an identifier local to the sheet. A frame may override its level, cut, camera or finish. The drawing and the room legend both use the current model. The board clips each figure to its allocated rectangle. Overlaps are intentional and follow list order. Pointer capture transforms screen coordinates through the board matrix. The active preview transforms the SVG during motion and commits a single frame change on release. Editing controls are omitted from serialized sheets and hidden by the print stylesheet.

The sheet renderer reuses distinct camera images within a scene. Offscreen viewports release their contexts after capture. Raster export draws a standalone SVG, including embedded images, into a 4200 × 2970 canvas. ZIP export loads the MIT-licensed fflate module shipped with Three.js on demand. A3 scale applies to physical print at 100%. Opening marks are numbered by type in project order. They coordinate references within a revision. They can change after deletion or reordering. Internal host links use stable UUIDs. DXF uses metres with plan Y inverted. CSV escapes formula prefixes and uses SI values independently of display units.

## Release

Node 22.16 was used for development. Run npm ci, npm test, npm run build and npm run e2e. The production-only test expects a static preview via HABITAT_URL. The Pages workflow runs on pushes to main in an explicitly approved public repository. Select GitHub Actions as the Pages source before the first deployment. Inspect the workflow and open the published URL in a new browser profile. Verify loading, editing, reloading, offline operation and downloads there.

The application, generated textures, procedural furniture, planting, sample designs and brand artwork are original to this workspace. The owner has not selected a redistribution license for the application. Third-party terms, including Inter, Manrope, Lucide, React and Three.js, are bundled in [notices.txt](../public/notices.txt). Run node scripts/credits.mjs after changing dependencies. Test tools and compilers remain development dependencies as recorded in package-lock.json.

## Display, offline cache and build identity

Scene framing computes world bounds for individual mesh instances and projects all eight corners along the current camera axes. Display quality is a local workspace preference. The default renderer check recognizes common software backends without storing or transmitting a device identifier. Draft uses at most one device pixel per CSS pixel and 1,024-pixel shadows. Interactive display settings do not change project geometry.

Actions provides the commit SHA used in the HTML build stamp. Installation hashes the app shell and every offline asset with SHA-256. If any fetched file disagrees with the generated manifest, the service worker installation fails and an existing active cache stays usable. This detects inconsistent publication and does not authenticate third-party content. Existing tabs can request activation after saving. The waiting worker checks for other controlled and uncontrolled clients in the studio scope. The release verifier in scripts/check-pages.mjs independently fetches the home page, worker and listed assets without browser state.

## Presentation output

The regular PNG action renders the active canvas once. The optional presentation renderer creates a separate snapshot, without selection highlights. A base-2/base-3 low-discrepancy sequence jitters the subpixel location, and a golden-angle disk sequence varies the directional light within a configured angular radius. Each sample updates the shadow map. The renderer adds each contribution in linear color to a half-float target, then tone maps and converts the composite for PNG encoding. Rendering in tiles no larger than 1,100 pixels per side bounds the GPU target sizes. The assembled canvas still needs memory for the full image. This is raster supersampling and shadow integration. It does not compute global illumination. The GPU must support floating-point render targets.

## Language and project data

The React root subscribes to the language preference through `useSyncExternalStore`. The browser preference `habitatLanguage` is separate from undo history and IndexedDB. With no saved choice, Traditional Chinese script tags and the Taiwan, Hong Kong and Macau locales use `zh-TW`. Other languages default to English.

Use `tr` for interface strings and named placeholders for their variable parts. Add the matching entry in `src/locale/zhTW.ts`. Keep select values, commands, material IDs, schema keys and units language independent. Localize names once when creating a new example or object. Render inferred room numbers and unchanged catalogue finish names in the selected language. Never translate user-entered text.

The SVG sheet layout budgets two columns for Han characters. Traditional Chinese CSV downloads include a UTF-8 byte order mark. DXF uses ASCII Unicode escapes for non-ASCII room labels and notes. Keep presentation strings out of the design decoder. Run `npx playwright test traditional` for language and input-method checks.

## Panel clearance

The inspector and the route grid both consume the same panel poses as the model. In motion.ts, straightGap projects leaf corners onto the host axis, clips to the jambs and measures the longest remaining continuous interval. The travel overlay unions consecutive convex hulls from 24 pose intervals for rotating assemblies and one interval for translation. Conflicts use a height filter before intersecting plan polygons. Comparisons keep other assemblies stationary. Weak level keys bound the cache lifetime. Grid occupancy includes panel thickness even below cell size. Door position and furniture options are part of the field cache key. These inspection settings stay outside project history.

## Roof relationships and clearance

A roof optionally stores the IDs of captured walls on its own level. During plan drag and again on commit, followRoofs projects their endpoints onto the roof's rotated axes and fits the local rectangle. The normalized skylight travel is measured between inset limits, independently of its aperture width. Split and merge rewrite membership. Partial copies and deletions with inadequate supporting geometry keep a free roof. Imports check the supplied rectangle, IDs and skylight clearance without silently refitting.

roofFaces builds a skirt and inset hip or gable for dual pitches. roofPanels solves an affine height function for each facet and uses the norm of its surface gradient to convert projected areas. The same plane survives aperture clipping and drives 3D, GLB, sections, elevations, shadows and stair clearance. roofEdges closes the profile along the wall line. For headroom, clip each tread's intersection to overhead material first, then clip the result to the target plane for the highlighted region. A tiny overlap can matter even when the stair centreline is clear.

## Survey surfaces and earthworks

Site spots are absolute local metre triples. An unmeasured perimeter vertex samples the legacy slope. Delaunator triangulates the active points and perimeter in XY, then polygon-clipping intersects each facet with a nonrectangular plot. The surface cache uses immutable sites. gradeAt evaluates barycentric coordinates. gradeKnots splits section, elevation and excavation edges where their lines cross the terrain triangulation. Terrain top and bottom faces share a single render batch with skirts only on cut or exterior edges. The site remains intact for estimating and contouring. Render and section masks use excavations at or below datum. The gradeOffset relationship is solved at an item's centre when its location, the reference elevation or the site changes.

The whole-plot estimate sums each triangle's plan area times its mean signed height above target. Where a horizontal plane crosses a triangle, the smaller triangle on the one-vertex side is integrated separately to recover gross cut and gross fill. The mean existing height is the zero-balance target. The integrated sloping area uses a 3D cross product. CSV input is limited to local numeric triples. No geographic reprojection, remote services, compaction or retaining design enters these estimates.

## Opening identity

The optional project register maps model IDs to serial numbers and optional printed labels. Older files enumerate doors and windows in model order. At the first membership change, retainMarks derives the starting numbers from the previous project and allocates new numbers monotonically by type. A copied object has a fresh ID. Serial counters survive deletions. Custom entries are normalized and checked against every current automatic and custom mark before a batch is committed. Revisions and undo keep the register with the project. Floor-plan tags, printed schedules, CSV, DXF and solar reports consume the same lookup. schedulePages coordinates pagination in saved sets and exports.

## Direct gain through one opening

An optional shade belongs to its door or window. Local coordinates run from the start to the end of the wall. A separate normal flag chooses the outside face and survives host reversal. Assembly parts drive all solid projections and exports as well as overhead and travel checks. The shade is omitted from the register's diagram of the opening itself.

The shading worker clips geometry against the plane of the aperture and projects the incident half-space onto a 32 × 24 grid. Each cell has equal physical area. The unshaded reference keeps other modeled obstacles in place. That cache is independent of the proposed overhang and finishes. Each UI revision projects the new canopy and fins against the cache. Integrated energy in kWh is the sum of half an hour times the normal beam in kW/m², incidence cosine, sunlit clear area and assumed gain factor. The regular grid and half-hour integration trade precision for responsive iteration. Tests include an equinox reference, a blocked face, side reversal, canopy clearance and fin interference.

## A3 dimension strings

The floor plan projects the union of the wall footprints before cutting apertures. Each edge of the sheet measures the frontmost outline in increasing X or Y. A jamb pair is accepted on its dominant axis when the center and both ends on the outer face meet that outline. Opposite sides can differ. Rounding is per interval. Text widths, tick lengths and offsets live in paper space. The fit algorithm reserves an outside band, packs numeric labels in up to three rows and retries with a smaller scale if the rows would exceed the reserved margin. It annotates omitted labels. Manual dimensions remain model entities. Imported sheets without a dimension preference retain the axis rendering.

## Project layout grid

One optional grid stores A1 in world metres, two lists of positive bay widths and a clockwise plan angle. Local cumulative offsets transform to world coordinates for the overlay, DXF, snapping and column placement. Snapping transforms the pointer back to the grid frame and tests nearest stations in each direction. The grid is a drawing aid. Columns created in the same history transaction are ordinary entities. They have no dependency on subsequent grid edits. Plan visibility is temporary and sheet visibility is saved per drawing.

## Building routes

Both circulation tools share the occupied-cell raster, squared distance transform and corner-cutting rules. The quick tool flood-fills one level. Building routes builds all levels in a dedicated worker and caps the field at 3.5 million cells. It offsets each level's indices into a common address space. Grid steps cost their Euclidean length. One bidirectional edge per eligible staircase costs the 3D length along the treads and approaches.

The stair check looks at both floor elevations, flight width, overhead surfaces, supported slab strips and collisions with solids at matching heights. Landing centers extend from the stair edge by half the required width, a small modeling tolerance and a raster allowance. The spiral case needs separate geometry. Dijkstra's algorithm keeps the predecessor tree for the last origin. A destination change reuses it. Reconstruction splits the result at the stair edges. The itinerary drives the measured path CSV and the camera, which interpolates elevation and changes minimap levels between steps. Measurement and rendering remain independent of browser frame rate.

## Spatial queries and large instances

A static bounding volume hierarchy recursively splits each set on its wider axis. Nodes store enclosing rectangles and leaves store at most 12 entries. Intersection tests are inclusive and return source order, which preserves tie breaking and the order of diagnostic messages. The wall tree lives in a weak map keyed by immutable level. Pointer events query only nearby centerlines, including the optional underlay. The overlap report queries possible furniture collisions before the original height and polygon intersection tests. The plan memoizes the drawing subtree independently of cursor and camera movement. The language is part of its render identity.

The assembly hall generator returns regular model entities and a saved drawing set. A single path draws seat positions in the small configuration preview. The editor exposes every seat as an individual object. Chair, sofa, bench, bed, table and desk parts drive both instanced rendering and section intersections. Raised seat decks remain independent items and do not change the story's walking plane.
