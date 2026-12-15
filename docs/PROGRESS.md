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
