# Habitat

A local-first architectural design studio for the browser. Draw a plan, modify the model in 3D, compare sunlight and publish a drawing sheet from one editable project.

![Courtyard House in the plan editor](docs/gallery/plan.png)

## Getting started

Use Node 22.16 or newer. Run `npm ci` and `npm run dev`. The production build is static and uses relative paths. No account, backend or API key is required.

| Task | Command |
|---|---|
| Kernel tests | `npm test` |
| Type check and bundle | `npm run build` |
| Browser checks | `npm run e2e` |
| Serve production build | `npm run preview` |

The local Playwright suite uses Chrome. CI installs Chromium instead. Use the latest stable desktop browser with WebGL 2 for 3D. Project data lives in IndexedDB on the current origin. Export .habitat files for backups and moves between devices. This is a conceptual design tool, with indicative geometry and daylight studies. Obtain professional review before relying on drawings for construction.

## Examples

The collection includes Courtyard House, Pine Cabin, Foundry Loft and Hillside Residence. Every design opens as an independent project. [Download Hillside](docs/examples/Hillside.habitat) or inspect the [drawing examples](docs/examples).
