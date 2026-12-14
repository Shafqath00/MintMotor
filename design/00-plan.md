# MintMotor redesign: plan

## Decisions (14 Dec 2026)
- **Palette:** B, Graphite & Mint (`palettes.html`).
- **Tool:** Claude Design. The design system will be a Design System artifact and the pages Design artifacts, instead of HTML files in `/design`. `/design` keeps the written docs (audit, IA, image prompts).
- **Dark mode:** none; light only.
- **Extra scope:** none. That rules out rent, certified used and part-exchange. Still in scope: the Saved page, Compare, the finance calculator, saved-search alerts and test-drive requests.

| Phase | Output (in `/design`) | Checkpoint |
|---|---|---|
| 1. Audit + research | `01-audit.md`, `palettes.html` | **Now:** pick a palette and answer the open questions |
| 2. Information architecture | `02-ia.md`: sitemap, homepage section map, page inventory, URL plan matching the current routes | Summary to you |
| 3. Design system | `tokens.css` (single source of truth), `system.html` (living style guide with every component, state and card type) | Review in browser |
| 4a. Homepage | `index.html` (desktop + mobile, responsive) | Review |
| 4b. Search results, car detail | `search.html`, `car.html` | Review |
| 4c. Remaining pages | compare, saved, sell, value, finance, vehicle check, dealers, dealer profile, reviews/guides, account, sign in, about/contact, 404 | Review |
| Images | Generated in ChatGPT via Claude in Chrome. Prompts are logged in `images/PROMPTS.md`, and placeholders are used until then | You approve the style first |

## Defaults I chose (tell me if you want any changed)
- **Type:** Geist (UI and headings, OFL licence) with tabular numerals for prices and specs. One family keeps things calm; hierarchy comes from size and weight.
- **Grid:** 4 columns (mobile), 8 (tablet), 12 (desktop). Max width 1280, gutters 16/24/32.
- **Spacing:** 8px base (4 for hairline tweaks): 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- **Radii:** 8 (controls), 12 (cards), 16 (panels), 24 (hero/feature blocks), full (chips/badges).
- **Elevation:** borders first; 3 soft shadow levels for floating UI only (search panel, menus, modals).
- **Motion:** 150/250/400 ms with ease-out. Everything is disabled under `prefers-reduced-motion`.
- **Icons:** Lucide (already in the app), 1.5px stroke, 20/24px.
- **Copy:** sentence case everywhere, and car titles are formatted as *Make Model* + *variant* on a second line.
- **Logo:** the current mark is a red PNG that can't be cleanly recoloured. Until it is redrawn, the UI uses a type wordmark ("MintMotor" in Geist 700 with a mint dot).
- **Scope:** consumer site only; the dealer and admin portals are excluded.

## Progress
- Phase 1 done: `01-audit.md`, `palettes.html`.
- Phase 2 done: `02-ia.md`.
- Phase 3 done: the design system is in Claude Design at https://claude.ai/artifact/2bMo9QP2jhcY9SyHdj4z5J. Its source is in `design/system/project/`; the component previews are regenerated with `node design/system/build-components.js`. `design/system/preview-all.html` shows every preview on one local page.
- Phase 4 in progress, all page designs in one Claude Design canvas: https://claude.ai/artifact/4bj5wpP6x41NaYVHWLigTp. Source: `design/home-canvas/`.
  - Homepage: desktop and mobile, with the generated images (`design/images/`, prompts in `design/images/PROMPTS.md`).
  - Search results: desktop and mobile. The list/grid toggle works.
  - Car detail: desktop and mobile. The gallery, the finance calculator (deposit and term) and Save work.
  - The inner pages are built by `design/home-canvas/src/build.py`, which copies the header and footer from `Main.dc.html`.
  - Still to do: compare, saved, finance, sell/value, vehicle check, dealers, guides, about, sign-in.
