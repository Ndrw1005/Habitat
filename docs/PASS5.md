# Professional studio release

## Starting point · 17 December 2026

Working tree clean at 6086093, following application revision f318939. The public server returned the expected revision and all 17 assets passed their hash checks. Inspected the existing editor using a new Chrome profile, opened Cedar Reading House, switched from plan to 3D, framed the building, exported its editable 96-entity file and inspected its portfolio. The browser produced a single A3 page measuring 1191.12 × 841.92 points. The project has no saved perspective. Existing classroom exercises start with a small garden studio.

The plan, model and drawing set share the same project. They compete for a single canvas area. Switching modes resets selection and the model camera. The inspector accepts plain numbers, with implicit conversion to feet. Keyboard points cover four drafting tools. Matching-height junction fits, room links and the drawing register already exist. Crossings, changes of height, partial overlaps, and hidden or duplicate material remain important regression cases. The current model offers no coordinated set of reusable window types. The residential landing view presents the editor well but leaves public architecture, studio projects and teaching material hard to find.

## Release plan

1. **Critical improvements.** Preserve native compatibility, undo, links, offline startup and bilingual interaction. Add unit arithmetic and reliable keyboard editing. Coordinate plan, 3D and vertical drawings. Improve intersection handling and test quantities and downstream references. Establish repeatable production benchmarks.
2. **Major enhancements.** Use an urban civic library brief to test two alternative organizations, a multistory atrium, public and staff areas, a daylight strategy, a shared façade system, circulation, saved views and an issue set. Focus on editable components, material and camera quality, tracing, drawing calibration and a reviewable program. Test an actual revision after native reimport. Publish real examples with a student-oriented entry point.
3. **Stretch objectives.** Extend custom forms, contextual landscape, analysis and the family library. Add flagship projects that exercise independent workflows. Pursue file formats only with credible independent validation. Keep unresolved requirements in the roadmap.

At each milestone run focused tests and inspect the relevant visual output. Release from a verified production build on the Pages subpath. Keep private projects out of the repository. Record measurements, limitations and handoff notes separately from the plan.

### Linked workspace

Verified the new expressions and typed profiles in isolation and with the previous release suite. Added source selection to projected drawings and live plan sections. A real browser drag revealed a non-interactive parent group on the cutting line. Resizing exposed overlapping phone panels and an unwanted jump from whole-project framing to a selected object. Fixed each and added a bilingual regression. A print test also triggered the sidebar breakpoint during PDF production. Scoped it to screen media and restored pre-resize panel preferences.

### First deployment and coordination

The linked workspace (7a3b06a) passed 169 unit tests and 67 production Chrome workflows. All three GitHub verification jobs passed. The public build returned that revision and 18 matching assets totaling 2,468,421 bytes. Four public Chrome checks exercised mixed units, keyboard drafting, linked selection and a clean offline reload with GLB export.

39df242 introduced independent wall ownership. The new optional setting avoids changing existing projects on import. The test corpus includes 1,000 deterministic arrangements with between two and six intersecting walls. Comparing horizontal volume integrals exposed the disappearance of a return when a multi-mask sweep changed order. Independent convex clipping now keeps that leg. The test compares each pair of overlapping height ranges by intersecting triangles. An exported 400 × 200 mm junction with a 2 m common height removed 0.160 m³ and yielded twelve wall edges in DXF. The GLB validator reported no warnings or errors.

### Opening library

Type definitions are embedded in projects and portable .habtype files. Linked windows work in the multilevel array editor. A copied floor keeps the definition and gets new instance IDs. Five focused browser cases passed in development in each of WebKit and Firefox. Further refinements to the editor and a phone-width Traditional Chinese check passed in Chrome. The production suite now passes 179 unit and 69 browser cases. Scale remains separately opt-in.

Next build the Civic Library brief, alternatives and developed project. Exercise type changes in a reimported building and record what happens to the room program, cut, schedule and published board. Include an independent scale test. The original progression and the studio release plan above remain active.
