# Habitat studio guide

[繁體中文入門指南](GUIDE.zh-TW.md)

## Language

Use **EN** or **繁中** at the top right of the home page or the bottom right of the studio. The studio switches immediately between English and Traditional Chinese. A Traditional Chinese browser starts in Chinese. Your explicit choice takes precedence on this device. Saved names, notes and project descriptions retain their original text. In Chinese, you can search the library and command menu in either language.

Habitat is for sketching buildings and comparing early design options. Draw in Plan, orbit or walk in 3D, then prepare a printable drawing in Sheets. The same project drives every view.

## Linked views

Press **4** for **Split**. Put the plan beside a 3D view, an elevation or a section. **Model and section** keeps all three visible. The row icon stacks the panes. Drag the divider or focus it and use the arrow keys. Double-click it to restore equal sizes. The arrangement is saved on this device. Phones stack automatically.

Try Lantern Studio. Choose **Elevation → South**, select a pane of glass and raise its sill by typing `+=50mm`. The window stays selected through undo and redo. Switch to **Model and section**. With Select active, drag the blue line across the plan or use the slider. The direction is the side you look from. Zoom the drawing with the wheel and pan from a blank area or with the middle button. Double-click to refit. Use **1** for the plan and **2** for the model.

These vertical drawings use the full building, independently of the scene camera, roof switch, isolation and layer visibility. The projection includes simplified context. A hidden or locked object cannot be selected there. A section position here is temporary. Set a cut in Sheets to save it for publication.

![Window inspection in plan, 3D and section](gallery/linked.png)

## Learn by doing

Open **Guide → Start a guided project** for an eight-step studio exercise. Each new lesson is an independent local file. Draw a garden studio, frame the view, place a desk, add shelter, check the sunlight and compose a portfolio page. The card tracks your actual edits. Collapse its heading to see more of the plan or use × to finish early. The project remains editable.

![The garden studio exercise](gallery/lesson.png)

## First session

1. Choose **New project**. Keep Empty plot to set the site dimensions, or choose Pavilion or Gallery to generate an editable building with a live preview. Open studio restores your recent local design. On a fresh installation it opens a copy of Courtyard House.
2. On an empty plot press **B**, choose the first corner, type `8,6` and press Enter. Habitat draws an eight-by-six room in the active length unit, measured at wall centerlines. Net area is smaller because it excludes wall thickness.
3. Press **W**. Click the midpoint of one wall, then the opposite wall. Press Escape. The two enclosures now report their own areas. Click a room label, rename the room, and choose a floor finish. An Outside marker omits the enclosed floor slab. Void also suppresses the finish.
4. Press **D** and click the partition. Adjust width and hinge direction in Inspect. Use **N** for a window. Openings stay at their relative center along a host when its length changes. Select a long wall and choose Window array to generate a row of openings. If an edit would make openings intersect or project past the host, the last valid state is retained.
5. Open Library, pick a chair and click to place it. R rotates before or after placement. Shift keeps placement active. Use Layers for visibility, locking and finding objects behind others. Select multiple items to group, align or distribute them.
6. Choose Roof and click two opposite corners. Edit pitch, overhang and thickness. Roofs sit at the story height plus the specified offset. Hand-drawn roofs have independent footprints until you link them to walls. Select roof outlines or use the Layers list.
7. Switch to 3D. Drag to orbit, right-drag to pan and scroll to zoom. Select an object, then drag again to translate in the horizontal plane. Move a selected opening along its host the same way. Use the bottom controls to hide roofs or isolate a story. Scene offers section clipping, exploded stories, material, clay and wireframe styles, time of day and saved perspective cameras.
8. Open Sheets. Pick the level and drawing, adjust the title and use Export sheet SVG or Print / Save PDF. For accurate sheet proportions, use A3 landscape at 100% with browser headers and footers off. Read dimensions and scale bars on the drawing. Full-page drawings show a standard scale chosen to fit the model. Portfolio insets each use a graphic scale.

In 3D, **Frame building** keeps your viewing angle and fits the visible building without terrain, trees, paths and stones. Select an object and press **F** to fit just the selection. Use the first framing button to restore a view of the entire plot. If a wall or roof obscures the selection, change the viewing angle, hide the roof or isolate a level.

## Room program and area plan

In **Study → Room program**, choose a level and click a space on the map or in the list. Set a name, function and optional area target. **Apply room** commits those changes together. Targets use the project's square metres or square feet. Leave the target empty to remove it. Example targets are editable design exercises, not recommended sizes.

![Area targets and color-coded plan](gallery/program.png)

The top line covers all levels. **Project net area** includes every interior space. **Allocated / target** compares only rooms that have targets. **Total shortfall** adds the deficits room by room. A larger bedroom cannot cancel a smaller kitchen. The color bar and list cover the selected level. **Show in plan** returns to that level for editing.

Choose **Door links** to see which rooms share doors. The number counts the fewest door crossings to open air on this level. An enclosed outdoor space counts as open air. A dash means no such chain was found. The lines connect room labels through door centers. They can cross a wall or slab cut in the diagram. Use **Study → Test clear paths** for a floor clearance study. Neither study verifies safe or accessible egress.

**Follow boundary edits** is on by default. Try moving a partition past the room label. Habitat matches the enclosing wall faces and carries the label, target, finishes and ceiling to the changed space. Clear the checkbox to leave the marker at a fixed point. After a split, the part containing the marker normally keeps the name. A merge or an ambiguous edit can leave a label unplaced. In **Room program**, choose the unplaced label, preview an unlabeled space, then confirm placement. **Detach label** keeps the data for reassignment. Undo reverses each operation. Outside and Void assignments affect slab geometry, so check the plan after detaching one.

For presentation, choose **Sheets → Area plan** to print the colored plan and area legend. Use **Schedule → Room program** for measured areas, targets, variances and door counts. **Schedules CSV** includes the same fields in metric units.

![Area plan sheet](gallery/area-plan.png)

## Going further

### Fit a wall corner

Open **Inspect → Current level → Miter wall corners** with nothing selected. Two walls of matching height at one endpoint can meet along a cut that follows their thicknesses and angle. Straight continuations meet end to end. The displayed number counts fitted joints. A short return, sharp angle, nearby door or window, change in wall height or shared node with three or more ends may retain square ends. Check the corners in Plan and 3D after changing the geometry.

This is optional per level. It can change slab outlines, room areas and material quantities. Save a snapshot first to compare alternatives.

[Import this editable workshop](examples/Oblique-workshop.habitat) and turn the corner setting off and on. In 3D choose **Frame building** to center the workshop without fitting the entire site.

![Workshop with oblique corners and two different wall finishes](gallery/oblique.png)

### Fit branches and continuous walls

Open [Cedar Reading House](examples/Cedar-Reading-House.habitat) or choose it in the project collection. Its three reading spaces share a timber Y junction. The other end of each dividing wall meets an uninterrupted exterior wall. In **Inspect → Current level**, turn **Fit branch walls** off and back on under **Miter wall corners**. Select a partition, press F, zoom in at the joint and compare both settings. The same cuts appear in the 3D model and exports.

![Reading house plan and fitted branches](gallery/reading-plan.png)

For a new T, snap a wall end onto another wall's centerline. For a Y or crossing node, draw the individual arms from the same endpoint. Keep the heights equal. Two continuous walls that cross without endpoints do not form a fitted node. A very acute angle, a short piece, unequal heights or an opening too close to the cut can leave a square end. Branch fitting is optional per level and remains off in earlier designs.

![Cedar Reading House with the butterfly roof](gallery/reading-house.png)

### Design an assembly hall

Use **New project → Assembly hall** for a flat recital hall, or choose **1,000-seat hall** to start with 25 rows in four blocks. Adjust the blocks, seats per block, row count, row spacing, aisle width and rise per row. The plan and profile update together. Choose a wall finish and upholstery. Create the project to work on its individual components.

[Generator](gallery/assembly-hall.png) · [Building](gallery/alder-hall.png) · [Editable Alder Hall](examples/Alder-Hall.habitat)

Every chair has a row, block and seat identifier. For example, 06–C02 is the second seat in the third block of row 6. The generated identifiers are names. Moving or copying a chair preserves its name. Select it in plan or 3D to edit. Use **Scene** to recall the [entrance court](gallery/hall-court.png), [stage](gallery/hall-stage.png) or [stalls](gallery/hall-seats.png). Open **Sheets → Saved sheets** to print the [seating plan](gallery/hall-seating.png) or a [section through the chairs](examples/Alder-section.svg). The saved section cuts through a chair leg in each row.

This is a conceptual layout. The generator creates independent decks for a raised floor. Walking and route analysis assume a flat floor there. The seat count describes the chairs in the model. Check aisles, accessible routes, tier edges, headroom, sightlines, structure and exits separately. Larger options can take time to export and approach the 5,000-entity limit on a level.

### Check the view from a seat

Open [Alder Hall](examples/Alder-Hall.habitat) and choose **Study → Seat sightlines**. On a phone, use the command search. The study uses chairs on one level, including those on hidden layers. It starts 1.25 m above the largest raised deck. Without a deck the target starts 3 m in front of the first chair. Confirm the point in your project with **Set target on plan** or enter coordinates. Measure target height from the floor and seated eye height from the chair base.

![Seat rays and the obstructions along a section](gallery/sightlines.png)

- Select the nearest chair on the plan or enter **25-C01** in the seat field. Use **Next blocked seat** to review obstructions. If several chairs have the same name, typing the name selects the first match. The blue line ends at the first obstruction. Read the distance to the obstruction, the distance to the target and the upward or downward angle.
- The [section](examples/Alder-sightlines.svg) shows a vertical slice through the selected view. Its height is exaggerated. Switch off **Include audience** to keep only modeled obstructions. Changing the cylinder above eye level or its radius applies to every other chair. The audience is hypothetical.
- Drag across **Clear seats by target height** or focus it and use the arrow keys. The button tries the lowest sampled height that gives the most clear rays. The graph checks regularly spaced heights up to the story height. The current field accepts intermediate values. The stored target is fixed in local coordinates when you move the stage.
- **Save study** keeps one set of inputs per level. Save a [seat camera](gallery/seat-camera.png) to add a normal editable perspective to the project using the current eye and target. The camera shows the modeled room without people. Export an A3 SVG or PNG for the selected seat and [CSV for all chairs](examples/Alder-sightlines.csv). CSV distances and coordinates are in metres. The first obstruction is measured from the eye along the ray.

For the 1,000-seat layout, the target 2.03 m above the floor has 746 clear rays with the default audience and 1,000 without it. Moving this one point to 4.50 m gives 1,000 clear rays. A person, a screen and the stage floor are different targets. Test several points before drawing conclusions.

The study tests a single ray per chair regardless of its facing direction. It includes wall solids, opaque opening parts, furniture, columns, decks, beams, railings, screen slats and stair treads on that level. Some objects use solid outer bounds. It omits roofs, ceilings, other floors, vegetation, lighting fixtures, pergolas, stair handrails and transparent panes. It cannot assess posture, field of view, comfort, accessibility or regulatory compliance.

### Lay out windows across floors

Select a wall and choose **Inspect → Window array**. Choose equal bays, alternating widths or narrow ends. The count is the number of potential bays on each floor. The glazing slider controls rough opening width relative to each bay. Minimum pier reserves a strip of solid wall between openings. Set sill and height, choose a window type and assign a frame finish and glazing. Verify the dimensions after changing to or from clerestory.

![Preview of alternating window widths above an entrance](gallery/facade.png)

**Align matching levels** includes other floors with a single wall matching both selected endpoints within 1 mm, in either direction. Overlapping partial spans and split walls do not qualify. Scroll the elevation list to review each level. Green indicates a new window. Select its number or click the preview to leave it out. A dashed frame marks that choice. Changing the bay count clears manual omissions. Orange bays have a conflict or insufficient space. Existing doors and windows stay in place.

**Insert windows** applies the visible choices in a single undo step. The openings are independent after insertion. Check the real model for projection direction, clashes and clearances. The window-to-wall percentage includes existing and proposed window rough openings divided by the length times height of the walls in the preview. It excludes doors. The pier setting is a layout parameter and makes no structural assessment.

### Coordinate walls across floors

Open **Layout grid** in the plan toolbar or **Layers**. [Preview the grid](gallery/layout-grid.png) over the active level. **Fit to wall axes** initializes an unrotated rectangle from the extreme wall endpoints. With no walls, the starting rectangle is 12 × 10 m. Set the A1 coordinates and rotation. Positive rotation turns clockwise on the plan.

- Numbered axes advance across the drawing and lettered axes advance down it, before rotation. Enter widths in project units. For example, `2x4, 2.5` makes three bays measuring 4, 4 and 2.5. Each direction takes 1–19 bays.
- To place square columns, select **Add columns on this level** and check the preview in orange. Habitat creates one independent editable column per unoccupied intersection, with the current level height. It skips column centers within 1 mm. Check for collisions with existing walls and openings. Placement makes no structural assessment.
- Apply the grid and use Snap to draw on a line or at a crossing. Hold Alt to bypass snapping. Use **Layers → Show grid axes** to hide the grid and disable its snap targets. The grid belongs to the project. Moving or removing it leaves existing components in place.
- **Sheets → Floor plan → Grid axes** includes the grid on individual drawings. The plan DXF includes it on GRID and GRID_ID. A crowded view can suppress neighboring bubbles. Zoom in to read them.

### Precision and shape

The inspector accepts signed numbers. For lengths in metres or feet, try `3.5m + 150mm`, `(3m + 90cm) / 2` or `5ft 6in`. A number without a suffix uses the project unit. Use `+=5cm` to add to the existing distance or `/=2` to halve it. Up and Down step the draft, Shift multiplies the step by ten and Alt divides it by ten. Read the result beneath the field. Escape discards the draft. An invalid expression leaves the model unchanged. Press Enter or leave a field to commit. Set metres or decimal feet under Project. The grid is configured independently. Snap tracks endpoints, midpoints, intersections and wall projections. Hold Alt to bypass it. Hold Shift while drafting a wall to constrain its direction in 45° increments. A single number gives length along the pointer direction. Two numbers give signed X and Y offsets from the previous point.

For keyboard drafting choose Wall, Room, Roof, Measure, Polygon or Arc wall. Lengths in coordinate pairs and polar distances also accept expressions. Use * for multiplication because x separates coordinates. For polygons, press Enter again after the last point to close the profile. For arcs, enter the start, a point on the curve and the end. Enter a point and press Enter, or use the return button on the coordinate bar. The dot previews the exact target. Start with `=` or `@` to keep the 1, 2 and 3 view shortcuts available. You can also click the field and enter the first pair directly.

| Input | Result |
|---|---|
| `=-4,-2` | Absolute plan coordinates from the origin |
| `@B3` | Intersection of visible layout axes B and 3 |
| `8,0` | Move 8 project units along positive X from the last point |
| `4<90` | Move 4 project units at 90° clockwise from positive X |
| `2.5` | Move 2.5 project units toward the pointer |

Try pressing W, then entering `=-4,-2`, `8<0`, `4<90`, `-8,0` and `=-4,-2`, pressing Enter after each. Press Escape to leave Wall. Full-width numerals and commas work in the field. Invalid entries stay selected for correction.

Right-click a wall in Select to insert an opening at the pointer or split there. The inspector can give its right face a second finish, looking from A to B. Drag a selected wall's endpoint handles to stretch connected edges. Drag its body to translate it. Exact endpoint joins and endpoints resting on a moved wall follow. Split at midpoint preserves hosted openings on either side. Merge two adjacent collinear walls to use the first wall's finish and thickness. Select using Shift or drag a marquee on open space.

Use **A** and pick a start, a point on the arc and an end. This creates a chain of editable straight walls. **P** starts a custom polygon. Click its corners and press Enter or return to the first point. Backspace removes the last uncommitted corner. Drag the finished polygon's corner handles. Width, depth, height, elevation, rotation and finish turn a polygon into a plinth, terrace, canopy or building mass.

### Moving doors, projecting bays and high windows

Open **Lantern Studio** and select the zigzag door along the terrace. In **Inspect**, change **Folding panels** and drag **Open fraction**. The detail above the slider shows the front and top of the assembly. Try reversing the hinge or flipping the swing. The same leaf positions appear in 3D, drawings, direct-sun obstructions and the GLB. Set 0% to review a closed assembly. Plan swing arcs and dashed paths describe potential motion.

- Single, double and glazed doors swing through 90°. A pocket leaf retracts into the host and a sliding pair runs on separate tracks. Folding glass doors use 2, 4, 6 or 8 equal panels. **Open fraction** describes travel, not the available clear width.
- Windows include fixed glass, casements, sliding pairs, clerestories, bays, ribbons and curtain walls. Choosing **Clerestory** places a short window near the wall head. Adjust height and sill after choosing the style. A **Bay** has two angled returns, a front pane and top and bottom caps. Set the projection from the wall surface and flip sides as needed.
- **Glass finish** is separate from the frame material. The bronze and smoke choices affect appearance. The light study treats the glass as clear and checks opaque frames and panels. Area and envelope figures use the rectangular wall opening. A projecting bay does not add floor area. The system does not size pockets, engineer hinges or check weather sealing.

![Lantern Studio folding door, detail and project plan](gallery/folding-door.png)

[Editable Lantern Studio](examples/Lantern-Studio.habitat) includes a saved board with a garden view, floor plan, south elevation and east section in the drawing set. Import the project and open Sheets → Saved sheets.

### Ceilings

Click an interior room and enable Suspended ceiling. Choose the clear height above the floor and a finish. Allow 40 mm below the upper slab or story limit. The ceiling follows the room, with cutouts for skylights on this level and slab openings on the next. Hide roofs to remove the lining in the live model. Check the Ceiling plan sheet for finish and height. A full set includes a ceiling plan for each level with a specified ceiling.

### Roofs that follow walls

With nothing selected, choose **Inspect → Current level → Roof over walls**. For a wing, Shift-select its walls and choose **Roof over selection**. Both commands start a gable parallel to the longest chosen wall. To adapt a hand-drawn roof, choose **Link to current walls**. That keeps its existing rotation.

A linked roof spans a rectangle around those wall axes. Check the overhang against wall thickness and review any courtyards or projecting walls. New unrelated walls stay outside the link. Use **Select linked walls** to check membership and **Detach roof** to position or size it by hand. Splitting a wall carries both pieces forward. Copy the roof and all its linked walls together to preserve their relationship. A roof copied alone is independent. Removing too many walls can detach the roof at its last size.

Moving the walls preserves the skylight size and relative offset within the available range. Reduce a large skylight before narrowing a wing. The **Rotation** setting changes the ridge direction and recalculates the rectangle.

### Broken pitches

[Open the editable cabin variation](examples/Mansard.habitat) or try Pine Cabin. Select its roof in Layers, then change Profile to **Mansard** for four sloping sides or **Gambrel** for two. Set the lower and upper pitches independently. **Break position** is measured in percent from the eave toward the ridge, including overhang. A smaller percentage shortens the steep skirt. Set the upper pitch to zero to explore a flat crown.

The inspector draws the uncut section through the ridge. Rise is measured from the roof base to the highest underside. Surface area includes glazing and framing on the sloped planes. The diagram omits openings. Check the actual cut geometry in Sheets or 3D. DXF separates the footprint, roof edges and skylight onto ROOF, ROOF_PROFILE and SKYLIGHT layers.

![Mansard with an editable section and skylight](gallery/mansard.png)

### Terrain study

Open [Hillside Residence with an editable survey](examples/Valley.habitat) or start with the built-in Hillside Residence. Clear the selection and choose **Inspect → Site → Terrain study**. You can also search for Terrain study with Ctrl/⌘ K. The [sample CSV](examples/Valley-survey.csv) uses local coordinates developed for the example. No geographic data service is involved.

![Survey points, triangulation and the lower floor](gallery/valley.png)

1. Set the plot and initial slope first. Click the map to add a spot at the interpolated height. Drag its marker or enter X, Y and **Spot height**. Use the point selector for close or overlapping labels. Survey heights are absolute elevations on the same datum as the floors. Project units apply to the editor.
2. **Import CSV** replaces the points in this draft. Use up to 256 local x,y,z rows in metres with an optional x,y,z header. X increases right, Y down the plan and Z upward. Coordinates are independent of project north. Points must be at least 1 cm apart. No latitude, longitude or coordinate conversion is applied. Keep a compatible plot around your dataset. Outside points remain in the file and become active if you expand the plot to include them.
3. Plot corners use the original slope until a point occupies that corner. Set the contour interval and check the mesh around ridges. The displayed interval increases for a range exceeding 80 steps. Terrain cuts in 3D and sections follow ground and basement slabs. The site plan and DXF show the full survey.
4. **Cut and fill** compares the terrain to a horizontal target. Orange must be cut and blue needs fill. **Balance cut and fill** sets the target to the plot's area-weighted mean height. It does not flatten the model. The volumes cover the entire plot before building excavation. They exclude compaction, material suitability, retaining structures and soil expansion.
5. The undo and redo buttons act on the draft. Closing the window discards it. **Apply terrain** creates one project edit. To follow later terrain changes, check **Link outdoor trees and rocks**. This affects unlinked trees, pines and boulders outside ground and basement footprints. In the object inspector, **Follow terrain** tracks the grade at an object's centre and allows a vertical offset. The object stays upright. **Set base to terrain** is a one-time alignment.

![Cut and fill after a survey edit](gallery/earthworks.png)

The surface uses straight triangles between points. It can smooth across ridges or hollows without enough samples. The editor has no retaining breaklines, geological data or survey certification. See the [3D result](gallery/valley-model.png) and [Traditional Chinese phone layout](gallery/terrain-mobile.png).

### Site, roof and furniture

- Select an outlined polygon and convert it to a site boundary. This replaces the plot shape and consumes the polygon. Undo reverses both changes. Adjust the plot dimensions, slope, slope turn and ground material in Inspect. Align individual trees or other items to the grade at their center after adjusting the site.
- Select a roof and enable Skylight. Edit its dimensions and offset in roof coordinates. It must stay 0.10 m inside the roof. The opening can cross the ridge of a pitched roof. Check Roof plan and Section in Sheets.
- Click an enclosed room and choose **Suggest furniture**. Choose a set and use Next to review alternatives. Only Place furniture modifies the project. The new objects are individually editable. A missing suggestion means no candidate passed the floor test. You can always furnish manually.
- When a desk, sofa, shelving unit or similar object is near a compatible wall, its back can snap to the wall face. Hold Alt to bypass. Inspect also offers **Align to nearest wall**.
- Group selected items to move and turn them together. **Repeat objects** previews a grid or circular array. Grid spacing measures center-to-center offsets. A radial pattern uses the original as the first position. Enter the desired radius and starting angle. Each copy remains editable. Check overlaps before accepting.

![Comparing candidate bedroom layouts](gallery/layout.png)

### Finish samples

Select a surface, choose an Inspector swatch and open Edit material. The beveled panel and sphere show the pattern and response to studio light. Edit the tile size, angle, color, texture, roughness, metallic value or opacity. Changes affect every use of that finish. Use Duplicate & assign to selection before editing to keep other uses unchanged.

![Material editor](gallery/material.png)

### Stories and movement

Use the plus beside Levels to add above, duplicate or insert a basement below the lowest story. Story elevations accumulate from the base datum. Changing a lower level height moves upper levels. Trace level below under Layers to align a new story. Duplicating a level includes landscape, roofs and furnishings, so remove anything you do not want repeated.

A stair climbs toward its plan arrow. Set the count, run (depth) and height. Add an upper level, select the stair on the lower level and use **Cut slab above**. New stairs follow the story height unless you disable Follow level height. Cut slab above creates a linked opening that tracks the stair position, footprint and rotation. Use Select opening above to change its edge gap or Detach opening to make it independent. Deleting a stair removes its linked opening, and undo restores both. If a story is inserted between them the existing cut stays in place as an independent opening. Use an independent slab opening for a double-height space. Walk uses WASD, arrow keys to turn and drag to look. Straight stairs use a continuous ramp. L-shaped, U-shaped and spiral stairs follow their generated treads. Align the stair height with the next floor and provide a clear landing. Doors are open in Walk. Collision covers walls and upper slab openings. Furniture, terrain following and guardrails are not collision obstacles. Escape leaves Walk.

Right-click the plan in Select and choose **Walk from here** to start on that floor. A position marker points in your viewing direction. On a touch device, use the movement pad and swipe to turn. In orbit view, select a window and drag the horizontal arrow along its host or the vertical arrow for sill height. Selected objects have movement arrows where supported.

### Stair headroom

Select a stair and turn on **Check headroom**. Read the profile from the first step to the last. Each tread occupies one column, including landings. Orange in the profile shows how much of the target height is missing. Orange in plan locates the actual overlaps. The minimum identifies a step, overhead surface and level. Adjust **Headroom target** to compare options. The general design review uses a fixed 2 m reference.

Use **Cut slab above** and check again. A beam or another flight can still cross the opening. The check measures vertically across tread polygons against floor slabs, modeled ceilings, roof planes, skylight assemblies, beams and other stairs. It excludes rails, fittings and the approaches beyond the first and last steps. An unmarked tread means no shortfall was found among the tested surfaces. Check sections and applicable requirements independently.

![Upper slab and a beam above a flight](gallery/headroom.png)

### Walk a route between floors

Open [Hillside Residence](examples/Hillside.habitat) and choose **Study → Building routes**. A and B start in furnished rooms on opposite levels. Select **Garden floor** to see both stair flights and the path between them.

![A route between the lower guest suite and the upstairs bedrooms](gallery/building-routes.png)

- Use the two room menus or press **A** or **B**, select a floor and place a point on the plan. Room selection uses the closest available cell to the room label at the moment of selection. The endpoints stay fixed while you change width or furniture. If a selected point becomes blocked, place it again.
- Green floor is reachable from A. Rust means a clear area has no connection to A. Dashed orange indicates the stair portion. Pick a route segment to see its floor. Reverse A and B to study the descent.
- Change **Clear width**, **Stair headroom**, **Door positions** and **Include furniture**. Try 1.4 m on Hillside. The connection list reports which flights are too narrow. Select a flight to inspect the stair in plan.
- **Walk route** follows the path in three dimensions. The minimap changes floors mid-flight. Drag or use a movement key to take control. **Export route CSV** records every segment and position in metres, cumulative 3D distance, segment clearance, assumptions and floor numbers starting at 1.

The study searches an eight-neighbor grid and tests straight, L-shaped and U-shaped flights. It expects the stair to meet both levels within 20 mm and tolerates up to 80 mm of slab trim at the ends. These tolerances are modeling assumptions. The stated width combines sampled floor clearances and modeled flight widths. The overhead target applies to stairs. Wall openings use 1.95 m. Trees use their trunks. The test excludes spiral turns, handrail encroachment, gates, turning radii and human movement dynamics. It cannot determine egress, accessibility or compliance. Walk mode hides door panels for navigation even if the route calculation used their positions.

### Clear paths

Open **Study → Circulation**. Set a test width, decide whether to include furnishings, then choose **Test clear paths**. Pick a green starting point A, then a destination B. Rust indicates floor disconnected from A for that width. Pick again to begin another route. Try widening a door, moving a cabinet or switching off furniture. Walk route follows a successful path in first person. Drag or use the movement keys to take control.

The report shows a sampled path distance, its estimated narrowest clear width and the grid interval. Choose **Door positions** to compare the same route through unobstructed frames, with panels as drawn or with panels fully open. This leaves the model untouched. The route stays on one level. Results near the grid interval can change with small edits.

Select an operable door or window and turn on **Check panel travel** in Inspect. Blue shows the full movement. Choose an orange overlap in the inspector to select the obstruction. Flip the opening or move the object, then repeat. For doors, the green line and **Straight gap** show the widest slot for a straight approach perpendicular to the wall past the jambs and panels. Compare that with **At full travel** before you widen a door.

![Chair blocking a hinged door](gallery/swing-study.png)

Movement is sampled against walls, other assemblies at their current positions and solid object footprints at overlapping heights. Handles, pocket cavities and simultaneous movements are excluded. A fully open route assumes the panels can reach that position. Review overlaps and dimensions separately. These estimates do not assess code compliance.

![A route through a new doorway](gallery/route.png)

### Design a sunshade

Open [Shaded Studio](examples/Shaded-Studio.habitat) or choose Lantern Studio. Locate **W03** in **Study → Opening register** and open **Sunshade study** in the inspector. Check the facing angle against true north. Use **Reverse side** if the inferred exterior is wrong. An unbounded wall or a shared partition needs particular attention.

Choose a date and a half hour. The [aperture map](gallery/shade-study.png) shows the opening along its wall direction. Dark green marks existing shade or no incident sun, light green shows the extra shade and gold shows direct light. Try changing the projection, top gap, side extension and fins. Compare December and June before committing. The model uses an 80 mm canopy and optional 60 mm side fins attached to the outer face of the host. **Apply sunshade** updates the plan, [3D view](gallery/canopy.png), sections, elevations, DXF and GLB. Reopen to remove or edit it. Inspect panel swing and overhead stair clearance and look for intersections with eaves and projecting bays.

For each day, the two totals integrate 48 half-hour midpoint samples in solar time. The test uses the closed rough opening minus jambs, head and window sill. It treats this rectangle as transmitting uniformly, including on a bay. Existing terrain, walls, roofs and modeled obstructions stay in both cases. The selected opening’s canopy and fins appear only in the proposed case. The normal beam and effective gain factor are adjustable scenario inputs and reset on closing the dialog. Export the study CSV to keep them with the fractions and kW samples. These idealized direct gains exclude weather, trees, diffuse sky, reflections, thermal storage and cooling systems. Do not use them to predict bills or comfort.

### Daylight and envelope

Set latitude, plot slope and north under Inspect with nothing selected. North is clockwise in the plan. Under Study choose a date from the reference year and apparent solar time. Click the sun path or compare June and December. In 3D select Clear to see calculated shadow direction. Studio uses a fixed light for presentation. Map direct sun on plan overlays hourly floor samples. The endpoints of the color legend are zero and six or more sunlit sample hours. The legend reports the percentage of sample points lit at least once and their mean sun hours. **Compare orientations** evaluates eight directions on three dates. Select a row to see coverage. Apply rotates north while preserving the plan. Undo restores the previous north.

The facade study infers external wall spans from room boundaries. Try different wall and glazing U-values and temperature gaps to compare illustrative heat flow. Its exterior ratio includes glazed doors. The separate building-wide windows-to-walls ratio counts all walls and windows. Use these as comparative design cues. See [methods](ARCHITECTURE.md) for assumptions.

![Sunlight study](gallery/sunlight.png)

### Views and drawing sets

In Scene, turn off Orthographic and save two or more perspectives from different angles. Set a duration and preview the path. Video records the canvas in real time where supported. Keep the tab in the foreground. A 3D image export captures the current scene, including selection coloring. Deselect before exporting a clean image.

Use **Scene → Display quality** to change the interactive viewport. **Draft** reduces pixel density and uses a smaller shadow map. **Full** uses up to two device pixels per CSS pixel. **Automatic** selects Draft on recognized software renderers. The setting is local to the browser and applies to real-time video capture. The quick PNG still has a width of 3,000 pixels and uses the selected shadow detail. Sheet renders and progressive presentation exports use full detail.

For a higher-quality still, leave Walk and choose **Export → Presentation image**. Select a long edge of 1,600, 3,000 or 4,096 pixels. More samples improve fine edges and soft shadows at the cost of render time. Sun radius controls the angular spread of the directional light. Try 4 samples first. The capture hides highlights automatically. You can cancel during rendering. If your graphics hardware cannot blend HDR frames, use the standard PNG action.

Choose **Preview lighting** to render an 800 px comparison. Drag the divider or use its arrow keys. **Natural** adds contact shading, **Neutral** removes it and leaves color unchanged, **Warm print** shifts the balance toward amber and **Silver print** gives a monochrome study. Adjust warmth, saturation and contrast as needed. If you change the lighting, refresh the preview. Rendering always uses your latest settings.

**Contact radius** sets the reach in metres, subject to a screen size limit. Contact shadows can miss occluders behind the camera or glass. Try reducing strength around thin details. The style resets on closing the dialog. Scene lighting, project finishes and numeric studies are unaffected by these export settings.

![Comparing a perspective with Silver print](gallery/proof.png)

### Time of day

In Lantern Studio, choose **3D → Scene → From the garden**. Under **Sun & sky**, change **Lighting** to compare these views. Each preset sets clear skies and an initial exposure. Try Overcast for diffuse light or Studio for a constant key light. Use the arrow keys on Solar time for one-minute steps. Orthographic views keep the plain drafting background.

| Noon | Golden hour | Sunset | Dusk |
|---|---|---|---|
| ![Noon](gallery/lantern-noon.png) | ![Golden hour](gallery/lantern-gold.png) | ![Sunset](gallery/lantern-sunset.png) | ![Dusk](gallery/lantern-dusk.png) |

Reapply the preset when changing the date or latitude. The app calculates the time at selection and stores that solar time in the project. Sunrise and sunset use a level horizon at zero degrees, golden hour uses the evening crossing of 6° and dusk uses −5°. A missing crossing disables that option. These times omit refraction, local topography and time zones. The generated clouds and sky colors are visual approximations.

### Floor plan dimensions

Choose **Sheets → Floor plan → Dimensions**. The setting travels with each saved sheet. **Exterior chains** on a new sheet measures between projected corners and exposed rough opening edges, plus the total extent from outside face to outside face. Metric labels are in millimetres, imperial labels in decimal feet. Check the printed unit note and actual scale at the bottom. [Download the Pine Cabin sheet](examples/Cabin-dimensions.svg).

- Each side looks straight along a plan axis. For an angled opening, the chain uses its wider projection. A partly obscured opening can be omitted. Use **Wall axes** for wall centerline lengths or the register for actual opening widths.
- A narrow gap can shift a number into a second or third row. If a label still cannot fit, the sheet reports the count beside the units. Choose a larger print scale when space permits or place a separate measurement in plan.
- **Overall extents** retains the four totals. **Off** hides generated dimensions. Dimensions and notes you drew remain. Older saved plans retain **Wall axes** until you choose another mode.

### Opening register and illustrated schedules

Choose **Study → Opening register**, search for it in Commands, or open it from a selected door or window. Search by name, mark, style or finish. Filter by floor and category. Sort by model order, mark or width. The area beside the count is the sum of the visible opening rectangles. **Locate in plan** selects the opening on its own level. Use **Export visible rows** for CSV in the displayed order.

![Window marks in Lantern Studio](gallery/register.png)

Door and window numbers stay with the original object as the model changes. Deleting D01 leaves D02 in place. Copies get new numbers. Older files start with their previous numbering. Undo and restored versions also restore their numbering state.

- Use **Save mark** for an individual change. Letters, digits, dots, hyphens and underscores are accepted, starting with a letter or number. Marks must be unique, up to 12 characters. Latin letters are converted to uppercase. Automatic marks remain reserved for their current objects even if you use a different label.
- To issue a series, filter the list first and choose **Number visible rows**. Check the orange preview and apply. All marks change in one undoable edit. A conflict leaves the project unchanged. To recover an automatic mark, clear that field and save it.
- In **Sheets → Schedule**, choose Doors or Windows and turn on **Illustrated schedule**. Each A3 page fits six diagrams. The front view shows the closed panels. The plan below it shows the current state. Individual diagrams fit their cells independently. Use the printed dimensions for measurements. Save the sheet to the drawing set to retain the layout and automatic page count.

![Illustrated window schedule](gallery/opening-plate.png)

Use **Sheets → Portfolio** for a cover with a design statement, an axonometric or saved view, a plan and an elevation. Swap layout reverses its columns. Enable **Full drawing set** and choose the section view and offset. The locator shows the cut in plan. Print / Save PDF includes the cover, a site plan on the selected level, all floor plans, levels with roofs, four elevations, one section and all nonempty schedules. Use A3 landscape, 100% scale and no print headers. Opening marks match the schedule, CSV and DXF for the same revision. Reissue the set if objects are added or deleted. Export sheet SVG always saves only the current page.

![Hillside portfolio](gallery/portfolio.png)

### Save a custom drawing set

1. In **Sheets**, open a template, choose a level or view, and edit the title. **Print scale** requests a scale for a full drawing on landscape A3. If it would crop the view, Habitat prints a smaller scale and flags the change. Read the scale printed on the page.
2. Choose **Save to drawing set**. Under **Saved sheets**, changes to the selected sheet save to the project automatically. Use **Add another sheet** to return to the templates. The original automatic **Full drawing set** is still available under Portfolio in Templates.
3. Use the arrows to change the order. Duplicate a sheet before trying another direction or cut. A saved schedule includes every page, with 15 table rows or six illustrated entries per page. Page numbers update with the order and the row count. **Title block** sets the studio, author, project code, revision and date for the whole project. Use Undo to reverse edits and deletions.
4. Check **Print saved set** for all saved pages, or clear it for the displayed page alone. **SVG set ZIP** downloads the multi-page selection in page order. Each SVG contains its own graphics. **Export sheet PNG** produces a 4200 × 2970 image of the current A3 page. Use the SVG or the PDF at 100% for scaled printing.
5. Saved drawings regenerate from the model. The portfolio records the camera parameters when you save it. Deleting the original camera does not affect that composition. If you delete a floor, its linked plans show **Missing level**. Select a replacement before printing the set. Keep a PDF and a named project version for a fixed record of each issue.

![A custom drawing set for Hillside Residence](gallery/drawing-set.png)

[Open the five-page critique PDF](examples/Hillside-critique.pdf) · [Download the editable example](examples/Hillside-critique.habitat). Import it from My projects, then choose Sheets and Saved sheets.

### Compose a presentation board

Choose **Sheets → Presentation board → Save to drawing set**. Saving first gives you Undo and recovery when you switch modes. The right inspector provides Studio review, Plans and sections, Finish study and Blank board. **Replace layout** rebuilds the current board. Duplicate a saved sheet before trying a second composition.

![Studio review with the board inspector](gallery/board-editor.png)

- Pick a figure on the sheet or choose it by number. Drag to move it, pull the orange corner to resize, or enter the left and top positions, width and height in millimetres. The origin is the top left corner of A3 paper. Blue guides indicate alignment with a page margin, centerline or another figure. Hold Alt during a drag to bypass alignment. With the board focused, use arrow keys to move 1 mm, Shift for 5 mm and Alt with the arrows to resize. Escape cancels a drag.
- Add up to 30 figures using the plus next to the figure type. Arrows change stacking and caption order. Each plan can follow the sheet floor or an independent level. A section can have its own direction and cut. A model view can use an existing camera, hide roofs or explode levels. Use the legend beside an area plan to show quantities by room function.
- A material sample references a finish from the project. Its swatch shows the texture and rotation, with illustrative pattern size. The text warning identifies a block with hidden lines. Adjust the frame, wording or type size. Check for overlapping figures in Preview. Overlap is allowed.
- **Preview** hides the handles. Printing and SVG, PNG and ZIP export always omit the controls. Diagrams have independent scales. Use the graphic scale within each drawing. The editable file stores layout and material references, with model images generated again when needed.

[Example PDF](examples/Reading-House-board.pdf) · [Open the editable board](examples/Reading-House-board.habitat)

![Finish study with texture samples from the project](gallery/finish-board.png)

### Read the site in vertical drawings

**Exterior ground line.** Open Hillside Residence and choose **Sheets → Elevation → West**. The orange locator in plan follows the nearest ground or basement slab edge. Areas below the resulting grade line fade so that you can still read the foundations. Steps show changes in façade depth. Across gaps between wings the line interpolates, then extends at constant depth to either side, clipped by the site. An elevated or empty building uses the site center. To compare a parallel slice through the original site, choose **Exterior grade → Site profile** and adjust **Profile offset**. Choose **Off** to see the entire elevation. The ground line follows the site slope or triangulated survey. Retaining walls require separate geometry.

Choose **Drawing style** for material colors, grayscale or linework. The style applies to the elevation, the section and these views in the portfolio packet. The section shows cut elements in solid ink and the view beyond in a lighter tone. An **Approximate depth order** label indicates a simplified projection. Check angled overlaps, closely spaced levels and opening details before printing.

![Hillside Residence above and below the west grade line](gallery/hillside-elevation.png)

[View the exported grayscale SVG](examples/Hillside-elevation.svg)

**Reading a grade section.** Choose Section, then change View and slide the cut through the plan locator. The olive band shows the modeled ground at this exact cut. Its elevation marks use the project datum and current units. Terrain stops at the excavations for ground and basement slabs. To keep a building legible on large plots, sections show a margin of terrain beyond the building. The site plan shows the entire plot. The surface uses the slope or supplied spot heights, with a schematic ground thickness. Cut through a room to see inside it. A cut running along a solid wall fills its full profile.

[Open the west section as an SVG](examples/Hillside-section.svg)

![A section through Hillside Residence](gallery/hillside-cut.png)

### Keep work recoverable

Edits save in IndexedDB in this browser, profile and origin. Your local development server and a published website have separate libraries. Private browsing, clearing storage and browser eviction can remove data. Wait for Saved. Export the project to a .habitat file regularly. Use Versions to save a named snapshot or create a copy. Opening a snapshot, imported file or example creates a new project ID. An existing library entry opens for editing in place. A stale tab reports a conflict instead of overwriting a more recent revision. Click Save failed to open Versions. Choose Save as a copy or export your tab's state. Automatic recovery holds up to four prior states across three-minute time buckets. Named snapshots stay separate. Search by name in Projects. Archiving a local design is reversible through Archive.

### Compare a design with a snapshot

Before a major change, open **Versions**, type a name and choose **Save**. After editing, use **Compare** beside that snapshot or an automatic recovery entry. The paired plans share scale and position. Choose a level to see the objects added, edited or removed there. On the snapshot side, highlights include removed objects. On the current side they include additions. Both show directly edited objects. A material definition or story change can affect many objects without changing their own properties.

The table covers the whole project in its current units. Change means current minus snapshot. Choose **Open snapshot as copy** to start an independent branch, or return to Versions to keep working on the current design. Separate copies have separate histories.

![Comparing a thicker basement wall with the saved envelope](gallery/comparison.png)

### Update an offline copy

Keep the studio open on a working connection until it finishes caching. If the browser permits service workers it can reopen the cached application offline. When **Update Habitat** appears, wait for **Saved** and close other Habitat tabs before choosing the update. Updates reload the page, so finish any active drawing or export first. Reopen the project through **Open studio**. Saving files separately protects them against browser cleanup.

### Move a library

1. In the original browser, wait for **Saved** and open **Projects → Transfer library**. On the welcome screen use **My projects**.
2. Check the projects to keep and choose **Back up**. Store the downloaded `.habitat-library` file privately. It contains the selected projects, including archived items and past versions, in plain text. For a library larger than 100 MB, export smaller groups.
3. Open Habitat at the destination. Use **My projects → Transfer library → Open library backup**. Review the projects, uncheck any you wish to leave out and select **Restore**.
4. Open a restored project and check **Versions**. Restoration creates independent copies even if a name already exists. Archived items return to the archive. The original library remains available in its own browser profile.

A single `.habitat` file opens directly in Projects. That format carries only the current design.

After a successful production visit, the service worker caches the code, fonts, geometry worker and export module. Reopen that same URL while offline. Development mode intentionally has no service worker. Close older tabs to activate a newly cached release.

### Exchange

| Output | Contents |
|---|---|
| .habitat | Versioned JSON with all stories, objects, custom materials, site, lighting, description and saved camera views |
| .habitat-library | Selected saved projects with history and archive state for profile transfers |
| GLB | Complete 3D scene, in metres. Standard mesh nodes share geometry. The receiving viewer may display materials differently. |
| PNG | Current 3D view at 3000 px width, including the current view style, cuts and selection highlight |
| DXF | Active level, ASCII R12 linework in metres. Wall section at 1 m, outlines, symbols and basic text. Non-ASCII text uses `\U+XXXX` escapes. Display depends on the CAD reader and font. |
| SVG | Current A3 drawing sheet, including an embedded raster view in the portfolio template |
| CSV | Room and opening schedules and combined floor and wall finish estimates |

Only native Habitat files are editable imports. Print through the browser to produce PDFs. The drawing controls adjust the current presentation. The project description persists, while temporary sheet overrides are session controls.

## Workspace

Drag the inner edge of a desktop side panel to resize. Double-click to reset it. When the divider has keyboard focus, use Left or Right to resize and Home to reset. Panel toggles remain above the viewport. Use the command search to find tools, move with Up and Down, and press Enter to choose. The theme switch is in the footer.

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

## Crossing walls

With no object selected, open **Inspect → Current level → Resolve wall overlaps**. This is a per-floor choice. Miter and branch fitting shape the ends first. Where walls still overlap, the taller wall owns the common volume. Thickness breaks ties, followed by the order walls were added. Compare the net solid volume and removed volume. Check Study for completely buried walls. Their editable axes remain in Layers.

Measure a simple crossing with two perpendicular walls, 400 and 200 mm thick. If the lower wall is 2 m tall, the shared volume is 0.160 m³. Raise one wall and review the return in Split. The two finish quantities account for contact over only the shared height. They include extended face lengths and omit end caps and reveals. The headline wall and glazing ratio still uses nominal axis area.

An operation that puts a second wall through a hosted aperture is refused with this option on. Move the obstruction or adjust the sill first. A temperature, energy or structure check cannot be inferred from the calculated volume. Each floor is resolved separately.

## Opening types

1. Select a window or door in Plan or Split. Open **Inspect → Opening types**, give it a name such as East light and choose **Create type from selection**. The original is now linked. Use **Place on wall** and hold Shift between clicks to repeat. For a row, select the wall and choose **Window array → Opening type**. A typed window keeps its width. Orange bays are too narrow or obstructed. Use matching levels for stacked windows.
2. Change one sill in Inspect. Reopen **Opening types**. Overrides lists the fields that differ from the type. Edit the type dimensions, style or finishes and press **Update type**. All floors update together. A collision or invalid window stops the whole transaction. Override fields keep their individual values unless you check the replacement box. Editing a field back to its shared value makes it follow the next update.
3. Use **Reset instance** for the selected opening, **Detach instance** to keep its dimensions independently, or pick another compatible definition and choose **Apply to selection**. Location, name, mark, operating position, handedness and shade stay with each instance. A style change can alter which parameters are applicable.
4. Use **Duplicate type** for a variation. **Export type** creates a .habtype file with the referenced finishes. **Import type** copies the definition into another project with a fresh identifier. It will not overwrite an existing finish. Use **Opening register** to search by type and export a filtered schedule. Projects with a type library append the type name to the CSV columns.

![Editing the East light type](gallery/types.png)
