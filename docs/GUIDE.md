# Habitat studio guide

Habitat is for sketching buildings and comparing early design options. Draw in Plan, orbit or walk in 3D, then prepare a printable drawing in Sheets. The same project drives every view.

## First session

1. Choose **New project**. Keep Empty plot to set the site dimensions, or choose Pavilion or Gallery to generate an editable building with a live preview. Open studio restores your recent local design. On a fresh installation it opens a copy of Courtyard House.
2. On an empty plot press **B**, choose the first corner, type `8,6` and press Enter. Habitat draws an eight-by-six room in the active length unit, measured at wall centerlines. Net area is smaller because it excludes wall thickness.
3. Press **W**. Click the midpoint of one wall, then the opposite wall. Press Escape. The two enclosures now report their own areas. Click a room label, rename the room, and choose a floor finish. An Outside marker omits the enclosed floor slab. Void also suppresses the finish.
4. Press **D** and click the partition. Adjust width and hinge direction in Inspect. Use **N** for a window. Openings stay at their relative center along a host when its length changes. Select a long wall and choose Window array to generate a row of openings. If an edit would make openings intersect or project past the host, the last valid state is retained.
5. Open Library, pick a chair and click to place it. R rotates before or after placement. Shift keeps placement active. Use Layers for visibility, locking and finding objects behind others. Select multiple items to group, align or distribute them.
6. Choose Roof and click two opposite corners. Edit pitch, overhang and thickness. Roofs sit at the story height plus the specified offset. They have independent footprints, so move or resize them after changing the footprint below. Select roof outlines or use the Layers list.
7. Switch to 3D. Drag to orbit, right-drag to pan and scroll to zoom. Select an object, then drag again to translate in the horizontal plane. Move a selected opening along its host the same way. Use the bottom controls to hide roofs or isolate a story. Scene offers section clipping, exploded stories, material, clay and wireframe styles, time of day and saved perspective cameras.
8. Open Sheets. Pick the level and drawing, adjust the title and use Export sheet SVG or Print / Save PDF. For accurate sheet proportions, use A3 landscape at 100% with browser headers and footers off. Read dimensions and scale bars on the drawing. The fitting scale varies between drawings.

## Going further

### Precision and shape

The inspector accepts signed numbers. Press Enter or leave a field to commit. Set metres or decimal feet under Project. The grid is configured independently. Snap tracks endpoints, midpoints, intersections and wall projections. Hold Alt to bypass it. Hold Shift while drafting a wall to constrain its direction in 45° increments. A single number gives length along the pointer direction. Two numbers give signed X and Y offsets from the previous point.

Drag a selected wall's endpoint handles to stretch connected edges. Drag its body to translate it. Exact endpoint joins and endpoints resting on a moved wall follow. Split at midpoint preserves hosted openings on either side. Merge two adjacent collinear walls to use the first wall's finish and thickness. Select using Shift or drag a marquee on open space.

Use **A** and pick a start, a point on the arc and an end. This creates a chain of editable straight walls. **P** starts a custom polygon. Click its corners and press Enter or return to the first point. Backspace removes the last uncommitted corner. Drag the finished polygon's corner handles. Width, depth, height, elevation, rotation and finish turn a polygon into a plinth, terrace, canopy or building mass.

### Stories and movement

Use the plus beside Levels to add above, duplicate or insert a basement below the lowest story. Story elevations accumulate from the base datum. Changing a lower level height moves upper levels. Trace level below under Layers to align a new story. Duplicating a level includes landscape, roofs and furnishings, so remove anything you do not want repeated.

A stair climbs toward its plan arrow. Set the count, run (depth) and height. Add an upper level, select the stair on the lower level and use **Cut slab above**. A slab opening is independently editable. Use a larger opening for a double-height space. Walk uses WASD, arrow keys to turn and drag to look. Straight stairs have continuous ramp traversal when they meet the next level and have clearance. Doors are open in Walk. Collision covers walls and upper slab openings. Furniture, terrain following and guardrails are not collision obstacles. Escape leaves Walk.

### Daylight

Set latitude, plot slope and north under Inspect with nothing selected. North is clockwise in the plan. Under Study choose a date from the reference year and apparent solar time. Click the sun path or compare June and December. In 3D select Clear to see calculated shadow direction. Studio uses a fixed light for presentation. Map direct sun on plan overlays hourly floor samples. The endpoints of the color legend are zero and six or more sunlit sample hours. Use these as comparative design cues. See [methods](ARCHITECTURE.md) for assumptions.

![Sunlight study](gallery/sunlight.png)

### Keep work recoverable

Edits save in IndexedDB in this browser, profile and origin. Your local development server and a published website have separate libraries. Private browsing, clearing storage and browser eviction can remove data. Wait for Saved. Export the project to a .habitat file regularly. Use Versions to save a named snapshot or create a copy. Opening a snapshot, imported file or example creates a new project ID. An existing library entry opens for editing in place. A stale tab reports a conflict instead of overwriting a more recent revision. Choose Save as a copy or export your tab's state.

After a successful production visit, the service worker caches the code, fonts, geometry worker and export module. Reopen that same URL while offline. Development mode intentionally has no service worker. Close older tabs to activate a newly cached release.

### Exchange

| Output | Contents |
|---|---|
| .habitat | Versioned JSON with all stories, objects, custom materials, site, lighting, description and saved camera views |
| GLB | Complete 3D scene, in metres. Standard mesh nodes share geometry. The receiving viewer may display materials differently. |
| PNG | Current 3D view at 3000 px width, including the current view style, cuts and selection highlight |
| DXF | Active level, ASCII R12 linework in metres. Wall section at 1 m, outlines, symbols and basic text. Non-ASCII text becomes question marks. |
| SVG | Current A3 drawing sheet, including an embedded raster view in the portfolio template |
| CSV | Room and opening schedules and combined floor and wall finish estimates |

Only native Habitat files are editable imports. Print through the browser to produce PDFs. The drawing controls adjust the current presentation. The project description persists, while temporary sheet overrides are session controls.

## Key commands

| Key | Action |
|---|---|
| V, H | Select, pan |
| B, W, A, P | Rectangular room, wall, arc wall, polygon |
| D, N, M | Door, window, dimension |
| 1, 2, 3 | Plan, 3D, Sheets |
| Escape | Finish a tool, clear selection, leave a modal or exit Walk |
| F, G, R | Fit, snap, rotate |
| Space + drag | Pan plan |
| Arrow keys | Nudge by the grid step. Shift uses one metre. |
| Shift + click | Extend selection |
| Cmd or Ctrl + Z, Shift + Z | Undo, redo |
| Cmd or Ctrl + A, C, V, D | Select all, copy, paste, duplicate |
| Cmd or Ctrl + K, S | Commands, save |
| Backslash, ? | Focus, guide |

Habitat does not determine building-code compliance, structural adequacy, accessibility, egress or energy performance. Engage qualified professionals before using design work for construction.
