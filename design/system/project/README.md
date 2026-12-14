MintMotor is a UK car marketplace: used and new cars from verified dealers and private sellers. The identity is **Graphite & Mint**: calm, precise and honest. Near-black graphite carries type and actions, and a single fresh mint marks the one moment that matters on each screen, usually search. Everything else steps back: white surfaces, a mist ground and generous space.

Light theme only. Load `tokens.css` and `components/bundle.css`; every component class starts with `mm-`.

## Principles

1. **Search is the product.** The search panel is the clearest thing on any page it appears on. Only search gets the `mint` button.
2. **One accent, one action.** Each view has at most one `mm-btn--primary` (ink) and at most one `mm-btn--accent` (mint). If two things compete, one becomes secondary.
3. **Cards carry decisions, not decoration.** Price, monthly estimate, year, mileage, fuel, gearbox and distance on every vehicle card, with at most two badges.
4. **Show trust; don't claim it.** Use live counts, real reviews, history checks and verified badges. No invented statistics or "best deals" language.
5. **Calm rhythm.** Alternate dense sections (listings) with airy ones (story, steps). One dark `ink` band per page at most, plus the footer.

## Content fundamentals

- **Voice:** a knowledgeable friend who's into cars, not a salesperson. Plain, specific and short. Say "Check the history before you travel", not "Unlock peace of mind".
- **Person:** "you" for the user and "we" for MintMotor. Sellers are "the seller" or the dealer's name.
- **Case:** sentence case everywhere: headings, buttons, tabs and badges ("New arrivals", not "New Arrivals"). Makes and models keep their own styling (BMW, ID.3, MINI).
- **Car titles** are built from data, never pasted seller text: line 1 *Make Model* (`BMW 3 Series`), line 2 *variant* (`330e M Sport 4dr Auto`).
- **Numbers:** `£21,995` (no pence), `28,400 miles` (spelled out in prose, `mi` in dense specs), `2021 (71 reg)`, and `£497/mo est.`. Prices and specs use tabular numerals (`.mm-num`, `price`, `price-l`, `stat`).
- **Finance:** any rate or monthly figure says "est." and links to a representative example (FCA requirement). Never present illustrative finance as an offer.
- **Buttons** are verbs: "Search 212 cars", "Contact seller", "Request test drive", "Get my valuation".
- **Errors** say what happened and how to fix it: "Enter a full UK registration, like AB12 CDE."
- **No emoji** in UI copy.

## Visual foundations

### Colour
- Text is `ink` on `surface` or `mist`; secondary text is `muted` (≥5.4:1 on every light ground).
- The page ground is `mist`; cards, panels, header and inputs are `surface`. Placeholders and skeletons are `fog`.
- `mint` is a **fill only**, always with `on-mint` (ink) text: search CTAs, the active search-scope tab, price-histogram bars, step numbers and the saved-count dot. Never set mint as text or as an icon on a light ground (1.9:1). When mint must be text, such as links, monthly prices or success, use `mint-deep`.
- Badges: positive `mint-tint` + `mint-deep`, neutral `fog` + `ink`, warning `warning-tint` + `warning`, danger `danger-tint` + `danger`. Every coloured status also has a word.
- Control boundaries (inputs, selects, checkboxes) use `subtle` (3.2:1). `line` is only for decorative hairlines between things that are already distinct.
- Dark band and footer: `ink` ground, `on-ink` headings, `on-ink-muted` body.

### Type
- One family: **Geist** (Google Fonts, OFL), with Geist Mono only for registration plates and VINs. Hierarchy comes from size and weight, never from a second display face.
- Use the styles as named: `display-xl` for the home hero (`display-l` on mobile), `h1` for page and car titles, `h2` for section headings, `h3` for panels, `h4` for card titles, `body` by default, `body-s` for meta, `label` for form labels and chips, `caption` and `overline` sparingly.
- Mobile steps: `display-xl` → 40px, `h1` → 32px, `h2` → 26px. Measure for body copy: 60–72 characters.

### Space and layout
- Use the 8px scale only: `space-4` … `space-128`. Section padding is `space-96` on desktop and `space-64` on mobile; heading to content is `space-32`.
- Grid: 12 columns from 1024px (`container-max` 1280, `gutter-desktop` 32 outer, 24 column gap), 8 columns from 640px (`gutter-tablet`), and 4 columns below (`gutter-mobile`).
- Vehicle grids: 4 per row ≥1280, 3 ≥1024, 2 ≥640, and 1 or a horizontal rail below.
- Controls are `control-height` 48 (40 small, 56 search). Touch targets are never below 40×40.

### Shape, depth, motion
- Radii: `radius-md` controls, `radius-lg` cards, `radius-xl` panels and modals, `radius-2xl` hero and feature blocks, `radius-full` chips and pills.
- Borders first. `shadow-sm` for card hover, `shadow-md` for floating UI (search panel, menus, sticky header), and `shadow-lg` for modals and toasts.
- Motion is quiet: `duration-fast` for colour changes, `duration-base` for menus and card lift, and `duration-slow` for sheets, all on `ease-out`. Nothing bounces or parallaxes. Everything turns off under `prefers-reduced-motion`.

### States and focus
- Hover: borders go to `ink` (inputs, chips, tiles) or the fill darkens (buttons). Pressed: 1px down. Disabled: `fog` fill and `subtle` text, with the reason given nearby.
- **Focus ring:** a solid 2px `focus` (`mint-deep`) outline with a 2px offset on every interactive element. It is ≥3.5:1 on `surface`, `mist` and `ink`. Never remove it.
- Loading: skeletons that match the final layout, shown after 150ms; buttons keep their width, show a spinner and set `aria-busy`.

## Imagery

- Vehicle photos are 4:3 on cards, 16:10 in galleries and articles, and cover-cropped.
- The **house style for brand imagery** (hero, EV band, guides) is a three-quarter front view from a low camera height, soft overcast daylight, the car on a seamless warm-grey studio floor (close to `mist` and `fog`), no reflections of people and no text. Generated or commissioned images must follow it; the prompts are logged in `design/images/PROMPTS.md`.
- Seller photos vary in quality, so the card ground and the fixed crop keep grids even. A missing photo always shows the silhouette placeholder (`.mm-ph`), never an empty box.
- No stock people, handshakes or keys-in-hand clichés.

## Iconography

- **Lucide** (already used in the codebase), 1.5px stroke, round caps, `currentColor`; 20px in controls and 16px in specs and badges (14px inside badges).
- Icons support a label; they never replace one, except on universally understood icon buttons (close, save heart, menu), which then need an `aria-label`.
- Body-type pictograms are MintMotor's own 96×40 outline drawings in the same 1.5 stroke (see BrandTile).
- Manufacturer logos are not used in the UI; makes are set in type.

## Logo

The current mark (`assets/Logos/mintmotor-logo-current.png`) is red and navy and does **not** match this palette. Until it is redrawn, set the wordmark in type: "MintMotor" in Geist 700, `ink`, 20px, letter-spacing −0.03em, preceded by a 12px `mint` dot with a 4px `mint-tint` halo (`.mm-logo`). On `ink` the word turns `on-ink`. Don't recolour or redraw the existing mark by hand.

## Accessibility

- WCAG 2.2 AA: every text pair in the token notes is ≥4.5:1; large text and UI marks are ≥3:1.
- All flows work by keyboard: tabs and listboxes use arrow keys, modals trap focus, and Esc closes overlays.
- Status is never colour alone: use a word, an icon, or both.
- Respect `prefers-reduced-motion`; disable the skeleton shimmer and transitions under it.
