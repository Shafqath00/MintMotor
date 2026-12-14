// Generates project/components/<Comp>/preview.html + README.md for the MintMotor design system.
// Run: node design/system/build-components.js
const fs = require("fs");
const path = require("path");
const OUT = path.join(__dirname, "project", "components");

// Lucide icons (ISC licence), 24px grid, stroke 1.5
const P = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  ok: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  filter: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  fuel: '<path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  compare: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
  searchx: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="m13.5 8.5-5 5"/><path d="m8.5 8.5 5 5"/>',
  wifi: '<path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><path d="m2 2 20 20"/>',
};
const I = (n, cls = "") => `<svg class="mm-ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const STAR = (off) => `<svg viewBox="0 0 24 24" class="${off ? "off" : ""}" aria-hidden="true">${P.star}</svg>`;
const stars = (n) => `<span class="mm-stars" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => STAR(i > n)).join("")}</span>`;

// Neutral side-profile silhouette used in every image placeholder (not a real model)
const CAR = '<svg class="mm-car" viewBox="0 0 240 90" aria-hidden="true"><path d="M12 66c0-8 6-14 16-16l34-5c14-13 34-21 60-21 27 0 45 8 63 19l30 6c10 2 15 8 15 17v6H12z"/><circle cx="62" cy="70" r="15" fill="#fff"/><circle cx="62" cy="70" r="9"/><circle cx="186" cy="70" r="15" fill="#fff"/><circle cx="186" cy="70" r="9"/></svg>';
const ph = (extra = "") => `<div class="mm-ph ${extra}" role="img" aria-label="Car photo placeholder">${CAR}</div>`;

// Body-type outline icons, 96 x 40 (MintMotor originals)
const BODY = {
  SUV: '<path d="M6 31V20l10-3 10-9h40l12 9 10 2 2 12z"/><circle cx="25" cy="31" r="5"/><circle cx="73" cy="31" r="5"/>',
  Hatchback: '<path d="M6 31v-7l14-4 12-10h30l12 10 14 3 2 8z"/><circle cx="24" cy="31" r="5"/><circle cx="72" cy="31" r="5"/>',
  Saloon: '<path d="M4 31v-6l16-4 14-9h26l14 9 16 2 2 8z"/><circle cx="24" cy="31" r="5"/><circle cx="74" cy="31" r="5"/>',
  Estate: '<path d="M4 31v-7l16-4 12-10h46l10 10 4 3v8z"/><circle cx="24" cy="31" r="5"/><circle cx="74" cy="31" r="5"/>',
  Coupe: '<path d="M4 31v-5l18-5 18-9h18l20 9 14 3 0 7z"/><circle cx="24" cy="31" r="5"/><circle cx="74" cy="31" r="5"/>',
  MPV: '<path d="M6 31V18l8-3 8-9h48l14 11 6 3v11z"/><circle cx="25" cy="31" r="5"/><circle cx="73" cy="31" r="5"/>',
};
const body = (k) => `<svg class="mm-body" viewBox="0 0 96 40" aria-hidden="true">${BODY[k]}</svg>`;

const doc = (marker, inner) => `${marker}\n<!DOCTYPE html>\n<html lang="en">\n<body>\n${inner.trim()}\n</body>\n</html>\n`;
const card = (group, height, subtitle) => `<!-- @dsCard group="${group}" height=${height} subtitle="${subtitle}" -->`;
const lbl = (t) => `<div class="mm-demo-label">${t}</div>`;

const vehicle = ({ make = "BMW 3 Series", variant = "330e M Sport 4dr Auto", year = "2021", miles = "28,400", fuel = "Plug-in hybrid", gear = "Auto", price = "£21,995", mo = "£497/mo", badge = '<span class="mm-badge mm-badge--positive">' + I("check", "mm-ico-sm") + 'Great price</span>', loc = "Leeds · 12 miles", saved = false, state = "" } = {}) => `
<a class="mm-card mm-vc ${state}" href="#" style="width:300px">
  <div class="mm-vc-media">${ph()}
    <div class="mm-badges">${badge}</div>
    <button class="mm-save" type="button" aria-label="Save ${make}" aria-pressed="${saved}">${I("heart")}</button>
    <span class="mm-badge mm-badge--overlay mm-vc-count">${I("camera", "mm-ico-sm")}24</span>
  </div>
  <div class="mm-card-body">
    <div><h4 class="mm-vc-title">${make}</h4><p class="mm-vc-variant">${variant}</p></div>
    <div class="mm-specs"><span>${year}</span><span>${miles} mi</span><span>${fuel}</span><span>${gear}</span></div>
    <div class="mm-vc-price"><b>${price}</b><span class="mm-mo">${mo} est.</span></div>
    <div class="mm-vc-foot">${I("pin", "mm-ico-sm")}${loc}</div>
  </div>
</a>`;

const C = {};

C.Button = {
  group: "Actions", height: 420, sub: "Primary, accent, secondary, ghost, danger; every state",
  html: `<div class="mm-demo">
${lbl("Variants")}<div class="mm-demo-row">
<button class="mm-btn mm-btn--primary">Contact seller</button>
<button class="mm-btn mm-btn--accent">${I("search")}Search 1,240 cars</button>
<button class="mm-btn mm-btn--secondary">Save search</button>
<button class="mm-btn mm-btn--ghost">Reset filters</button>
<button class="mm-btn mm-btn--danger">Delete advert</button></div>
${lbl("States (primary)")}<div class="mm-demo-row">
<button class="mm-btn mm-btn--primary">Default</button>
<button class="mm-btn mm-btn--primary is-hover">Hover</button>
<button class="mm-btn mm-btn--primary is-active">Pressed</button>
<button class="mm-btn mm-btn--primary is-focus">Focus</button>
<button class="mm-btn mm-btn--primary" disabled>Disabled</button>
<button class="mm-btn mm-btn--primary is-loading" aria-busy="true"><span class="mm-spin"></span>Sending…</button></div>
${lbl("Sizes, icon-only and links")}<div class="mm-demo-row" style="align-items:center">
<button class="mm-btn mm-btn--primary mm-btn--lg">Large · 56</button>
<button class="mm-btn mm-btn--primary">Default · 48</button>
<button class="mm-btn mm-btn--secondary mm-btn--sm">Small · 40</button>
<button class="mm-btn mm-btn--secondary mm-btn--icon" aria-label="Save">${I("heart")}</button>
<button class="mm-btn mm-btn--ghost mm-btn--sm mm-btn--icon" aria-label="Close">${I("x")}</button>
<a class="mm-link" href="#">View all cars</a>
<a class="mm-link mm-link--arrow" href="#">See finance options ${I("arrow", "mm-ico-sm")}</a></div>
</div>`,
  md: `# Button

Buttons trigger one action; every view has at most one \`primary\` button and at most one \`accent\` (mint) button.

- **Primary** (\`.mm-btn--primary\`, ink fill): the main action of a view, such as Contact seller, Continue or Publish advert.
- **Accent** (\`.mm-btn--accent\`, mint fill, ink text): reserved for **search** (the home hero, the search page and the filter sheet "Show 1,240 cars"). Never use it for anything else; mint is the brand moment.
- **Secondary** (outline in \`subtle\`): the alternative to a primary action (Save search, Request test drive).
- **Ghost**: low-emphasis actions in toolbars (Reset, Cancel in a modal footer).
- **Danger**: destructive actions only, always behind a confirm modal.

Sizes: 56 (hero/search), 48 (default), 40 (dense UI, cards, filters). Labels are verbs in sentence case, 1–3 words, no trailing full stop. Icon-only buttons need an \`aria-label\`.

States: hover darkens (\`ink-soft\` / \`mint-hover\` / \`fog\`), pressed moves 1px down, focus shows the 2px \`focus\` ring with a 2px offset, disabled uses \`fog\` and \`subtle\`, and loading keeps the width, shows a spinner and a progressive label ("Sending…"), and sets \`aria-busy\`.

Consumer provides: label, variant, size, optional leading icon (Lucide 20px), and \`disabled\`/\`loading\`.
`,
};

C.Input = {
  group: "Forms", height: 360, sub: "Text input with label, help, error; all states",
  html: `<div class="mm-demo" style="grid-template-columns:repeat(3,minmax(0,280px))">
<div class="mm-field"><label class="mm-label" for="a">Postcode</label><div class="mm-input">${I("pin")}<input id="a" placeholder="e.g. LS1 4AP"></div><span class="mm-help">We use it to sort cars by distance.</span></div>
<div class="mm-field"><label class="mm-label">Hover</label><div class="mm-input is-hover"><input value="LS1 4AP"></div></div>
<div class="mm-field"><label class="mm-label">Focus</label><div class="mm-input is-focus"><input value="LS1 4A"></div></div>
<div class="mm-field"><label class="mm-label" for="e">Registration</label><div class="mm-input is-error"><input id="e" value="AB12 C" aria-invalid="true" aria-describedby="e-err"></div><span class="mm-error" id="e-err">${I("alert", "mm-ico-sm")}Enter a full UK registration, like AB12 CDE.</span></div>
<div class="mm-field"><label class="mm-label">Disabled</label><div class="mm-input is-disabled"><input disabled placeholder="Not available"></div></div>
<div class="mm-field"><label class="mm-label" for="p">Deposit</label><div class="mm-input"><span class="mm-prefix">£</span><input id="p" inputmode="numeric" value="3,000" class="mm-num"></div></div>
</div>`,
  md: `# Input

Single-line text entry with a visible label above, optional help text below, and an inline error.

- Always show a \`label\` (14/500, \`ink\`); placeholders are examples ("e.g. LS1 4AP"), never the label.
- Border is \`subtle\` (3.2:1, meeting the 3:1 rule for control boundaries) on \`surface\`; hover and focus turn it \`ink\`, and focus adds the \`focus\` ring.
- Errors: \`danger\` border plus a message with an alert icon that says how to fix it. Link the message with \`aria-describedby\` and set \`aria-invalid\`.
- Prefixes (£) and suffixes (miles) sit inside in \`muted\`; numbers use tabular numerals.
- Height 48 by default, and 56 inside the search bar.

Consumer provides: label, value, placeholder, help, error message, optional leading icon, and input mode (\`numeric\` for money and mileage, \`postal-code\` autocomplete for postcode).
`,
};

C.Select = {
  group: "Forms", height: 380, sub: "Select trigger and dropdown menu, with empty state",
  html: `<div class="mm-demo" style="grid-template-columns:280px 280px 280px">
<div class="mm-stack"><div class="mm-field"><span class="mm-label">Make</span><div class="mm-input mm-input--select" role="combobox" aria-expanded="false"><span>Any make</span>${I("chevron")}</div></div>
<div class="mm-field"><span class="mm-label">Model</span><div class="mm-input mm-input--select is-disabled" aria-disabled="true"><span>Choose a make first</span>${I("chevron")}</div></div></div>
<div class="mm-stack"><div class="mm-field"><span class="mm-label">Make</span><div class="mm-input mm-input--select is-focus" role="combobox" aria-expanded="true"><span>BMW</span>${I("chevron")}</div></div>
<div class="mm-menu" role="listbox"><div class="mm-menu-head mm-cap">Popular</div>
<div role="option" aria-selected="true">BMW <span class="mm-cap">(212)</span></div>
<div role="option" class="is-hover">Audi <span class="mm-cap">(184)</span></div>
<div role="option">Ford <span class="mm-cap">(240)</span></div><div class="mm-menu-sep"></div>
<div role="option" aria-disabled="true">Alpine <span class="mm-cap">(0)</span></div></div></div>
<div class="mm-stack"><div class="mm-field"><span class="mm-label">Model</span><div class="mm-input mm-input--select is-focus"><input value="Zest" aria-label="Search models">${I("chevron")}</div></div>
<div class="mm-menu"><div class="mm-menu-empty">No models match “Zest”. Check the spelling or <a class="mm-link" href="#">browse all BMW</a>.</div></div></div>
</div>`,
  md: `# Select

A trigger that opens a listbox of options; use it for make, model, year, price band, sort and similar fixed lists.

- The trigger looks like an \`Input\` with a chevron. Its placeholder value is "Any make", "Any model" and so on, so an empty filter reads naturally.
- The menu sits on \`surface\` with a \`line\` border and \`shadow-md\`. The hovered row is \`fog\`, and the selected row is 600 weight. Show result counts in \`muted\`; options with zero results are disabled, not hidden.
- Long lists (make, model) are type-to-filter comboboxes with a "Popular" group first.
- Empty search shows a one-line message and a way out.
- Dependent selects (Model) stay disabled with the hint "Choose a make first".

Keyboard: arrow keys move, Enter selects, Esc closes, and typing jumps. Consumer provides: options \`{label, value, count?, disabled?}\`, groups, value, and placeholder.
`,
};

C.Controls = {
  group: "Forms", height: 200, sub: "Checkbox and switch",
  html: `<div class="mm-demo"><div class="mm-demo-row" style="gap:32px">
<label class="mm-check"><span class="mm-box"></span>Petrol <span class="mm-cap">(412)</span></label>
<label class="mm-check"><span class="mm-box is-on">${I("check", "mm-ico-sm")}</span>Electric <span class="mm-cap">(96)</span></label>
<label class="mm-check" style="color:var(--subtle)"><span class="mm-box" style="border-color:var(--line)"></span>Hydrogen (0)</label></div>
<div class="mm-demo-row" style="gap:32px">
<label class="mm-check"><span class="mm-switch is-on" role="switch" aria-checked="true"></span>Email me new matches</label>
<label class="mm-check"><span class="mm-switch" role="switch" aria-checked="false"></span>Include cars with a deposit taken</label></div></div>`,
  md: `# Controls

Checkboxes are for multi-select filters (fuel, gearbox, features); switches are for settings that apply immediately (alerts, preferences).

- Checkbox: a 20px box with a \`subtle\` border; when checked it is an \`ink\` fill with a white tick. The label is clickable; counts are shown in \`muted\`.
- Switch: 44×24, \`ink\` when on. Use it only when the change saves without a submit.
- Focus ring on the box or track, never on the label.

Consumer provides: label, checked, disabled, optional count.
`,
};

C.Slider = {
  group: "Forms", height: 300, sub: "Range slider with histogram for price and year",
  html: `<div class="mm-demo" style="grid-template-columns:320px 320px">
<div class="mm-stack"><span class="mm-label">Price</span>
<div><div class="mm-histo" aria-hidden="true">${[3, 5, 8, 12, 18, 24, 30, 26, 22, 16, 12, 9, 6, 4, 3, 2].map((h, i) => `<i style="height:${h * 3}%"${i > 2 && i < 11 ? ' class="is-in"' : ""}></i>`).join("")}</div>
<div class="mm-slider"><div class="mm-slider-track"></div><div class="mm-slider-range" style="left:18%;right:31%"></div><div class="mm-slider-thumb" style="left:18%" role="slider" aria-label="Minimum price" aria-valuetext="£8,000"></div><div class="mm-slider-thumb is-focus" style="left:69%" role="slider" aria-label="Maximum price" aria-valuetext="£30,000"></div></div></div>
<div class="mm-row" style="flex-wrap:nowrap"><div class="mm-input mm-btn--sm" style="height:40px"><span class="mm-prefix">£</span><input class="mm-num" value="8,000" aria-label="Minimum price"></div><span class="mm-muted">to</span><div class="mm-input" style="height:40px"><span class="mm-prefix">£</span><input class="mm-num" value="30,000" aria-label="Maximum price"></div></div></div>
<div class="mm-stack"><span class="mm-label">Year</span>
<div class="mm-slider" style="margin-top:48px"><div class="mm-slider-track"></div><div class="mm-slider-range" style="left:40%;right:0"></div><div class="mm-slider-thumb" style="left:40%"></div><div class="mm-slider-thumb" style="left:100%"></div></div>
<p class="mm-help" style="margin:0">2018 to 2026</p>
<span class="mm-label" style="margin-top:8px">Disabled</span><div class="mm-slider is-disabled"><div class="mm-slider-track"></div><div class="mm-slider-range" style="left:0;right:50%"></div><div class="mm-slider-thumb" style="left:50%"></div></div></div>
</div>`,
  md: `# Slider

A two-thumb range for continuous numeric filters: price, monthly budget, year and mileage.

- Always pair it with number inputs below, which are the accessible and precise way to set it; the slider is a shortcut.
- The price slider shows a histogram of listings: bars in range are \`mint\`, the rest \`fog\`. This is one of the few sanctioned mint fills.
- Track \`line\`, range \`ink\`, thumbs 24px white with an \`ink\` border; focus ring on the thumb.
- Steps: price £500, monthly £10, year 1, mileage 5,000.

Keyboard: arrows step, Page Up/Down step ×10, Home/End jump. Each thumb has \`role="slider"\` and an \`aria-valuetext\` like "£8,000".
Consumer provides: min, max, step, value [lo, hi], format function, and optional histogram buckets.
`,
};

C.SearchBar = {
  group: "Search", height: 300, sub: "Hero search panel: tabs, four fields, mint CTA",
  html: `<div class="mm-demo" style="background:var(--mist)">
<form class="mm-search" role="search" aria-label="Find a car">
<div class="mm-tabs mm-tabs--accent" role="tablist"><button class="mm-tab" role="tab" aria-selected="true" type="button">All cars</button><button class="mm-tab" role="tab" aria-selected="false" type="button">Used</button><button class="mm-tab" role="tab" aria-selected="false" type="button">New</button><button class="mm-tab" role="tab" aria-selected="false" type="button">Electric</button></div>
<div class="mm-search-fields">
<label class="mm-input">${I("pin")}<span class="mm-k"><small>Postcode</small><span><input value="LS1 4AP" aria-label="Postcode"></span></span></label>
<div class="mm-input mm-input--select is-focus"><span class="mm-k"><small>Make</small><span>BMW</span></span>${I("chevron")}</div>
<div class="mm-input mm-input--select"><span class="mm-k"><small>Model</small><span>Any model</span></span>${I("chevron")}</div>
<div class="mm-input mm-input--select"><span class="mm-k"><small>Max price</small><span>£30,000</span></span>${I("chevron")}</div>
<button class="mm-btn mm-btn--accent mm-btn--lg" type="submit">${I("search")}Search <span class="mm-num">212</span> cars</button></div>
<div class="mm-search-foot"><span>Popular: <a class="mm-link" href="#">Electric under £20k</a> · <a class="mm-link" href="#">7 seaters</a> · <a class="mm-link" href="#">First cars</a></span><a class="mm-link mm-link--arrow" href="#">${I("filter", "mm-ico-sm")}More filters</a></div>
</form></div>`,
  md: `# SearchBar

The hero search: the most important component on MintMotor. Use it on Home, Used/New landings and the dealer profile.

- A white panel (\`radius-xl\`, \`shadow-md\`) that overlaps the bottom edge of the hero by 50%.
- Tabs (All cars · Used · New · Electric) set the inventory scope; the active tab has a 3px \`mint\` underline.
- Four 56px fields on \`mist\` with stacked mini-labels: Postcode, Make, Model, Max price. On mobile they become a 2-column grid with postcode and the button full width.
- The **accent** button shows a live result count ("Search 212 cars"). Update the count on change, debounced 300ms; while loading, keep the last number and add \`aria-busy\`.
- Footer row: 3 popular searches and "More filters" (opens the filter sheet).

Error: invalid postcode shows an inline error under the field; zero results changes the button to "No exact matches, search anyway".
Consumer provides: scope, values, options per field, count, and onSubmit (navigates to /search with query params).
`,
};

C.Tabs = {
  group: "Search", height: 240, sub: "Underline tabs and segmented control",
  html: `<div class="mm-demo">
${lbl("Underline tabs: page sections")}
<div class="mm-tabs" role="tablist"><button class="mm-tab" role="tab" aria-selected="true">Overview</button><button class="mm-tab" role="tab" aria-selected="false">Specification</button><button class="mm-tab" role="tab" aria-selected="false">History check</button><button class="mm-tab" role="tab" aria-selected="false">Finance</button><button class="mm-tab" role="tab" aria-disabled="true">Reviews (soon)</button></div>
${lbl("Segmented control: view switches")}
<div class="mm-row"><div class="mm-seg" role="group" aria-label="Layout"><button aria-pressed="true">Grid</button><button aria-pressed="false">List</button></div>
<div class="mm-seg" role="group" aria-label="Price display"><button aria-pressed="false">Total price</button><button aria-pressed="true">Monthly</button></div></div>
</div>`,
  md: `# Tabs

Underline tabs switch between sibling panels of one page (car detail sections, Saved cars/searches, account areas). The segmented control switches how the same data is shown (grid/list, total/monthly).

- Inactive tabs are \`muted\` 14/500, active \`ink\` 600 with a 2px \`ink\` underline. Only the search-scope tabs use the \`mint\` underline (\`.mm-tabs--accent\`).
- Never more than 6 tabs; on mobile the tab row scrolls horizontally with no wrapping.
- Use \`role="tablist"\`; arrow keys move between tabs.

Consumer provides: items \`{label, value, disabled?}\`, value, and onChange.
`,
};

C.FilterChip = {
  group: "Search", height: 220, sub: "Toggle chips, active-filter chips, counts",
  html: `<div class="mm-demo">
${lbl("Quick filters (toggle)")}<div class="mm-demo-row" style="gap:8px">
<button class="mm-chip" aria-pressed="true">${I("zap", "mm-ico-sm")}Electric <span class="mm-count">96</span></button>
<button class="mm-chip" aria-pressed="false">Automatic <span class="mm-count">640</span></button>
<button class="mm-chip is-hover" aria-pressed="false">Under 30k miles <span class="mm-count">318</span></button>
<button class="mm-chip" aria-pressed="false">ULEZ compliant</button>
<button class="mm-chip is-disabled" disabled>7 seats <span class="mm-count">0</span></button></div>
${lbl("Active filters (removable)")}<div class="mm-demo-row" style="gap:8px;align-items:center">
<span class="mm-chip mm-chip--removable">BMW<button aria-label="Remove BMW">${I("x", "mm-ico-sm")}</button></span>
<span class="mm-chip mm-chip--removable">£8,000 – £30,000<button aria-label="Remove price filter">${I("x", "mm-ico-sm")}</button></span>
<span class="mm-chip mm-chip--removable">Within 25 miles<button aria-label="Remove distance">${I("x", "mm-ico-sm")}</button></span>
<a class="mm-link" href="#" style="font-size:14px">Clear all</a></div>
</div>`,
  md: `# FilterChip

Two kinds of chip: toggle chips set a quick filter in one tap, and removable chips show which filters are active above the results.

- Toggle: pill, \`subtle\` border; selected is an \`ink\` fill with white text (\`aria-pressed="true"\`). Show the result count in \`muted\`; a zero count disables the chip.
- Removable: \`mint-tint\` ground with a 24px × button (\`aria-label="Remove BMW"\`). Always end the row with "Clear all".
- Height 36; 8px gap; the row scrolls horizontally on mobile.

Consumer provides: label, optional icon, count, pressed, and onToggle / onRemove.
`,
};

C.Badge = {
  group: "Feedback", height: 230, sub: "Listing badges: price, fuel, trust, status",
  html: `<div class="mm-demo">
${lbl("Positive (mint-tint)")}<div class="mm-demo-row" style="gap:8px">
<span class="mm-badge mm-badge--positive">${I("check")}Great price</span>
<span class="mm-badge mm-badge--positive">${I("zap")}Electric</span>
<span class="mm-badge mm-badge--positive">${I("shield")}Verified dealer</span>
<span class="mm-badge mm-badge--positive">Free test drive</span></div>
${lbl("Neutral, strong, warning, danger")}<div class="mm-demo-row" style="gap:8px">
<span class="mm-badge mm-badge--neutral">Hybrid</span>
<span class="mm-badge mm-badge--neutral">${I("clock")}Listed 2h ago</span>
<span class="mm-badge mm-badge--strong">Best seller</span>
<span class="mm-badge mm-badge--warning">${I("alert")}Price reduced £500</span>
<span class="mm-badge mm-badge--danger">${I("alert")}Sold</span></div>
${lbl("Over images")}<div style="background:var(--ink-soft);padding:16px;border-radius:12px;display:flex;gap:8px"><span class="mm-badge mm-badge--overlay">${I("camera")}24</span><span class="mm-badge mm-badge--overlay">New arrival</span></div>
</div>`,
  md: `# Badge

Short, factual labels on cards and detail pages. **At most two badges per vehicle card**, chosen in this priority: status (Sold, Reserved) › price indicator › fuel (Electric) › trust (Verified dealer, Free test drive) › freshness.

- Positive: \`mint-tint\` + \`mint-deep\` (4.8:1): Great price, Electric, Verified dealer, Free test drive.
- Neutral: \`fog\` + \`ink\`: fuel types, freshness.
- Strong: \`ink\` + white: Best seller. Use only one per page section.
- Warning: \`warning-tint\` + \`warning\`: Price reduced, MOT due.
- Danger: \`danger-tint\` + \`danger\`: Sold, Withdrawn.
- Overlay: translucent white on photos (photo count, New arrival).

Every coloured badge also carries a word; an icon is optional (14px). Sentence case, ≤3 words.
Consumer provides: tone, label, and optional icon.
`,
};

C.Toast = {
  group: "Feedback", height: 330, sub: "Toasts and inline notices",
  html: `<div class="mm-demo">
<div class="mm-demo-row">
<div class="mm-toast" role="status">${I("ok")}<div class="mm-toast-body"><strong>Saved to your list</strong>BMW 3 Series 330e M Sport. <a href="#">View saved</a></div><button aria-label="Dismiss">${I("x", "mm-ico-sm")}</button></div>
<div class="mm-toast mm-toast--error" role="alert">${I("alert")}<div class="mm-toast-body"><strong>Message not sent</strong>Check your connection and try again. <a href="#">Retry</a></div><button aria-label="Dismiss">${I("x", "mm-ico-sm")}</button></div></div>
<div class="mm-stack" style="max-width:640px">
<div class="mm-notice mm-notice--info">${I("info")}<span>Monthly prices are estimates based on a 10% deposit over 48 months at 9.9% APR representative. Your rate may differ.</span></div>
<div class="mm-notice mm-notice--warning">${I("alert")}<span><strong>MOT due in 3 weeks.</strong> Ask the seller whether a new MOT is included.</span></div>
<div class="mm-notice mm-notice--error">${I("alert")}<span>We couldn't load this car's history. <a class="mm-link" href="#" style="color:inherit">Try again</a></span></div></div>
</div>`,
  md: `# Toast

Toasts confirm a completed action or report a failure without blocking. Notices are inline, persistent messages within the page.

- Toast: \`ink\` ground, white title, \`on-ink-muted\` body, \`mint\` success icon; it appears bottom-centre on mobile and bottom-left on desktop, stays 5 seconds (errors stay until dismissed), and offers at most one action link.
- Error toast: \`danger-tint\` with \`danger\` text, \`role="alert"\`.
- Notices: info (\`info-tint\`), warning, and error. Use them for finance disclaimers, vehicle warnings and failed sections.
- Write what happened and what to do next: "Message not sent. Check your connection and try again."

Consumer provides: tone, title, body, optional action {label, onClick}, and duration.
`,
};

C.Modal = {
  group: "Feedback", height: 470, sub: "Dialog: test-drive request",
  html: `<div class="mm-scrim" style="min-height:470px">
<div class="mm-modal" role="dialog" aria-modal="true" aria-labelledby="t">
<div class="mm-modal-head"><h3 class="h3" id="t" style="font-size:20px;line-height:28px">Request a test drive</h3><button class="mm-btn mm-btn--ghost mm-btn--sm mm-btn--icon" aria-label="Close">${I("x")}</button></div>
<div class="mm-modal-body"><p class="mm-muted" style="margin:0;font-size:14px">BMW 3 Series 330e M Sport · Northside Motors, Leeds</p>
<div class="mm-field"><span class="mm-label">Preferred day</span><div class="mm-input mm-input--select"><span>Saturday 19 December</span>${I("chevron")}</div></div>
<div class="mm-field"><span class="mm-label">Time</span><div class="mm-row" style="gap:8px"><button class="mm-chip" aria-pressed="false">Morning</button><button class="mm-chip" aria-pressed="true">Afternoon</button><button class="mm-chip" aria-pressed="false">Evening</button></div></div>
<div class="mm-field"><label class="mm-label" for="ph">Phone</label><div class="mm-input"><input id="ph" placeholder="07700 900123" inputmode="tel"></div></div></div>
<div class="mm-modal-foot"><button class="mm-btn mm-btn--ghost">Cancel</button><button class="mm-btn mm-btn--primary">Send request</button></div>
</div></div>`,
  md: `# Modal

A focused task that must be finished or cancelled before returning: test-drive request, contact seller, confirm delete, save search.

- Max width 480 (640 for forms with two columns), \`radius-xl\`, \`shadow-lg\`, over the \`scrim\`. On mobile it becomes a bottom sheet (\`.mm-sheet\`) with a grabber.
- Header: an h3-level title and a close button. Footer: Cancel (ghost) on the left and one primary action on the right.
- Trap focus, close on Esc and on a scrim click (unless the form is dirty, then confirm), and return focus to the trigger.
- Open with \`duration-slow\` fade and scale 0.98→1; respect reduced motion.

Consumer provides: title, body content, primary action, and onClose.
`,
};

C.EmptyState = {
  group: "Feedback", height: 330, sub: "Empty, error and loading patterns",
  html: `<div class="mm-demo" style="grid-template-columns:repeat(3,1fr)">
<div class="mm-empty"><div class="mm-empty-ico">${I("searchx")}</div><h4>No exact matches</h4><p>Try widening the distance or removing a filter. 14 cars match without “Under 30k miles”.</p><button class="mm-btn mm-btn--secondary mm-btn--sm">Remove “Under 30k miles”</button></div>
<div class="mm-empty"><div class="mm-empty-ico">${I("wifi")}</div><h4>Couldn't load cars</h4><p>Something went wrong on our side. Your filters are saved.</p><button class="mm-btn mm-btn--primary mm-btn--sm">Try again</button></div>
<div class="mm-card" aria-busy="true" aria-label="Loading"><div class="mm-skel" style="aspect-ratio:4/3;border-radius:0"></div><div class="mm-card-body"><div class="mm-skel" style="height:20px;width:70%"></div><div class="mm-skel" style="height:14px;width:50%"></div><div class="mm-skel" style="height:14px;width:85%"></div><div class="mm-skel" style="height:24px;width:40%;margin-top:12px"></div></div></div>
</div>`,
  md: `# EmptyState

What to show when a list has nothing, fails, or is loading.

- **Empty**: a dashed \`subtle\` frame, a 48px icon disc, a short title, one helpful sentence, and **one** action that fixes it (ideally the specific filter to remove, with the count it would give).
- **Error**: same layout, a solid tone, a "Try again" primary button, and reassurance that nothing was lost.
- **Loading**: skeletons that match the final layout (a vehicle-card skeleton for result grids). Show them after 150ms to avoid flicker. Never leave skeletons indefinitely: switch to the error state after 10 seconds.

Consumer provides: icon, title, body, and action.
`,
};

C.Header = {
  group: "Navigation", height: 260, sub: "Desktop and mobile header",
  html: `<div style="display:grid;gap:24px;padding:24px">
<header class="mm-header" style="border-radius:12px;border:1px solid var(--line)"><a class="mm-logo" href="#"><i></i>MintMotor</a>
<nav class="mm-nav" aria-label="Main"><a href="#" aria-current="page">Buy</a><a href="#">Sell</a><a href="#">Value</a><a href="#">Vehicle check</a><a href="#">Dealers</a></nav>
<div class="mm-header-end"><a class="mm-btn mm-btn--ghost mm-btn--sm mm-btn--icon mm-dotcount" href="#" aria-label="Saved cars, 3">${I("heart")}<b>3</b></a><a class="mm-btn mm-btn--ghost mm-btn--sm" href="#">${I("user")}Sign in</a><a class="mm-btn mm-btn--secondary mm-btn--sm" href="#">Sell your car</a></div></header>
<header class="mm-header mm-header--mobile" style="max-width:375px;border-radius:12px;border:1px solid var(--line)"><a class="mm-logo" href="#"><i></i>MintMotor</a><div class="mm-header-end"><a class="mm-btn mm-btn--ghost mm-btn--sm mm-btn--icon mm-dotcount" href="#" aria-label="Saved cars, 3">${I("heart")}<b>3</b></a><button class="mm-btn mm-btn--ghost mm-btn--sm mm-btn--icon" aria-label="Open menu" aria-expanded="false">${I("menu")}</button></div></header>
</div>`,
  md: `# Header

Global navigation. 72px on desktop, 64px on mobile; \`surface\` with a \`line\` bottom border. It becomes sticky with \`shadow-md\` after 8px of scroll; over the home hero it starts transparent.

- Left: the wordmark. The interim mark is the name in Geist 700 with a \`mint\` dot (see Logos); replace it when the logo is redrawn.
- Centre-left: Buy · Sell · Value · Vehicle check · Dealers (\`muted\`, current page \`ink\` 600 with \`aria-current\`).
- Right: Saved (heart with a \`mint\` count), Sign in / account, and "Sell your car" (secondary). Never more than one filled button.
- Mobile: wordmark, Saved and a menu button that opens a full-height sheet with the same groups and a "Sell your car" button at the bottom.

Consumer provides: current section, saved count, and auth state.
`,
};

C.Footer = {
  group: "Navigation", height: 430, sub: "Site footer with newsletter",
  html: `<footer class="mm-footer"><div class="mm-footer-grid">
<div class="mm-stack"><a class="mm-logo" href="#"><i></i>MintMotor</a><p style="margin:0;font-size:14px;line-height:20px;max-width:260px">Good cars, honestly priced. Search used and new cars from verified UK dealers and private sellers.</p>
<form class="mm-stack" style="gap:8px;max-width:300px"><label class="mm-label" for="nl" style="color:var(--on-ink)">Price drops and new arrivals, monthly</label><div class="mm-row" style="flex-wrap:nowrap;gap:8px"><div class="mm-input" style="flex:1;height:40px"><input id="nl" placeholder="you@example.com" type="email"></div><button class="mm-btn mm-btn--accent mm-btn--sm">Subscribe</button></div></form></div>
<div><h4>Buy</h4><ul><li><a href="#">Used cars</a></li><li><a href="#">New cars</a></li><li><a href="#">Electric cars</a></li><li><a href="#">Saved cars</a></li></ul></div>
<div><h4>Sell</h4><ul><li><a href="#">Sell your car</a></li><li><a href="#">Value your car</a></li><li><a href="#">Seller plans</a></li></ul></div>
<div><h4>Tools</h4><ul><li><a href="#">Vehicle check</a></li><li><a href="#">Finance calculator</a></li><li><a href="#">Compare cars</a></li><li><a href="#">Guides</a></li></ul></div>
<div><h4>Company</h4><ul><li><a href="#">About</a></li><li><a href="#">Contact</a></li><li><a href="#">Dealers</a></li><li><a href="#">For dealers</a></li></ul></div></div>
<div class="mm-footer-base"><span>© 2026 MintMotor</span><span class="mm-row" style="gap:24px"><a href="#">Terms</a><a href="#">Privacy</a><a href="#">Cookies</a><a href="#">Refunds</a></span></div></footer>`,
  md: `# Footer

The single dark (\`ink\`) moment that every page shares. Brand column with a one-line promise and the newsletter form, then four link columns (Buy, Sell, Tools, Company), then a base row with © and legal links.

- Link text is \`on-ink-muted\` (8.5:1), hover \`on-ink\` underlined; headings \`on-ink\` 14/600.
- The Subscribe button is the one \`accent\` use outside search, because it's in a dark band with no competing actions.
- Mobile: columns become accordions; the newsletter stays open above them.
- Fixes the live bug where the brand blurb wrapped one word per line: the brand column has a min width of 260px.
`,
};

C.VehicleCard = {
  group: "Cards", height: 520, sub: "Grid card: default, hover, saved, loading-free states",
  html: `<div class="mm-demo"><div class="mm-demo-row">
${vehicle()}
${vehicle({ make: "Volkswagen ID.3", variant: "Pro S 77kWh Life Auto", year: "2022", miles: "14,100", fuel: "Electric", price: "£19,450", mo: "£440/mo", badge: '<span class="mm-badge mm-badge--positive">' + I("zap") + "Electric</span>", loc: "Wakefield · 9 miles", saved: true, state: "is-hover" })}
${vehicle({ make: "Ford Puma", variant: "1.0 EcoBoost Hybrid mHEV ST-Line X", year: "2020", miles: "41,900", fuel: "Hybrid", gear: "Manual", price: "£13,250", mo: "£300/mo", badge: '<span class="mm-badge mm-badge--warning">' + I("alert") + "Price reduced</span>", loc: "Private seller · Harrogate · 18 miles" })}
</div></div>`,
  md: `# VehicleCard

The listing card used in every grid: home rails, search results, saved, dealer stock, and similar cars.

Anatomy, top to bottom:
1. **Photo** at 4:3 (cover crop). Up to two badges top-left, a Save heart (40px, \`aria-pressed\`) top-right, and the photo count bottom-right. Missing photo → the silhouette placeholder, never a blank box.
2. **Title**: *Make Model* (17/600) on line one, *variant* in \`muted\` on line two, truncated. Titles are formatted from data (\`make\`, \`model\`, \`variant\`), never raw seller text, so "BMW 5 SERIES" and "Bmw 330d" become consistent.
3. **Specs**: year · mileage · fuel · gearbox in \`body-s\` \`muted\`.
4. **Price row** above a hairline: price (\`price\`, tabular) and the estimated monthly in \`mint-deep\` with "est.".
5. **Footer**: seller type (if private) and location · distance.

States: hover → \`subtle\` border and \`shadow-md\`; saved → filled heart; sold → a Sold badge and greyed photo; loading → the skeleton in EmptyState. The whole card is one link; Save is a separate button inside it.
Consumer provides: listing {make, model, variant, year, mileage, fuel, gearbox, price, monthly?, badges[], photos, location, distance?, sellerType}, saved, and onSave.
`,
};

C.VehicleListCard = {
  group: "Cards", height: 300, sub: "List-view card for search results",
  html: `<div class="mm-demo"><article class="mm-card mm-vc mm-vc--list" style="max-width:900px">
<div class="mm-vc-media">${ph()}<div class="mm-badges"><span class="mm-badge mm-badge--positive">${I("check")}Great price</span></div><button class="mm-save" aria-label="Save" aria-pressed="false">${I("heart")}</button><span class="mm-badge mm-badge--overlay mm-vc-count">${I("camera")}24</span></div>
<div class="mm-card-body"><div class="mm-row" style="justify-content:space-between;align-items:flex-start"><div><h4 class="mm-vc-title" style="font-size:20px;line-height:26px">BMW 3 Series</h4><p class="mm-vc-variant">330e M Sport 4dr Auto · Mineral grey</p></div><span class="mm-badge mm-badge--positive">${I("shield")}Verified dealer</span></div>
<div class="mm-specs">${[["calendar", "2021 (71 reg)"], ["gauge", "28,400 miles"], ["fuel", "Plug-in hybrid"], ["compare", "Automatic"]].map(([i, t]) => `<span>${I(i, "mm-ico-sm")}${t}</span>`).join("")}</div>
<p class="mm-muted" style="font-size:14px;line-height:20px">One owner, full BMW service history, heated seats, Live Cockpit Professional, 2 keys.</p>
<div class="mm-vc-side"><div><div class="price">£21,995</div><span class="mm-cap" style="color:var(--mint-deep)">£497/mo est. · <a class="mm-link" style="color:inherit;font-weight:500" href="#">Representative example</a></span></div><div class="mm-row"><span class="mm-vc-foot">${I("pin", "mm-ico-sm")}Northside Motors · Leeds · 12 miles</span><a class="mm-btn mm-btn--secondary mm-btn--sm" href="#">View car</a></div></div></div></article></div>`,
  md: `# VehicleListCard

The horizontal variant for the search results "List" view: more room for specs, a one-line description and the seller.

- 320px photo on the left (it stacks on top under 640px), body padding 24.
- Specs carry 16px Lucide icons (calendar, gauge, fuel, gearbox).
- The base row holds the price + monthly on the left and seller/location + a secondary "View car" button on the right.
- Same data, states and rules as VehicleCard; at most two badges in total.
`,
};

C.FeaturedVehicleCard = {
  group: "Cards", height: 460, sub: "Large editorial card for a hero listing",
  html: `<div class="mm-demo"><article class="mm-feat">${ph()}
<div class="mm-feat-body"><div class="mm-row" style="gap:8px"><span class="mm-badge mm-badge--strong">Featured</span><span class="mm-badge mm-badge--positive">${I("zap")}Electric</span></div>
<div><h3 class="h1" style="margin:0">Polestar 2</h3><p class="body-l mm-muted" style="margin:4px 0 0">Long Range Single Motor · 2023</p></div>
<dl class="mm-feat-facts"><div><dt>Range</dt><dd>396 mi</dd></div><div><dt>Mileage</dt><dd>9,800</dd></div><div><dt>Owners</dt><dd>1</dd></div></dl>
<div class="mm-row" style="justify-content:space-between"><div><div class="price-l">£28,750</div><span class="mm-cap" style="color:var(--mint-deep)">£650/mo est.</span></div><a class="mm-btn mm-btn--primary" href="#">View car ${I("arrow")}</a></div></div></article></div>`,
  md: `# FeaturedVehicleCard

One per section at most: the "car of the week" on Home or a promoted listing at the top of a dealer profile.

- A 2-column block (\`radius-2xl\`): photo 58% and copy 42%; it stacks on mobile.
- Big title (h1), variant in \`body-l\` \`muted\`, three key facts in a hairline-ruled row, then price-l and one primary button.
- Use the best, consistent photo (see the image style); never the placeholder in production.
Consumer provides: listing, three facts {label, value}, and badge.
`,
};

C.BrandTile = {
  group: "Cards", height: 300, sub: "Brand wordmark tile and body-type tile",
  html: `<div class="mm-demo">
${lbl("Brand tiles: names in type, no manufacturer logos")}<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:12px">
${[["BMW", 212], ["Audi", 184], ["Ford", 240], ["Tesla", 41], ["Kia", 133], ["Volvo", 77]].map(([n, c], i) => `<a class="mm-tile${i === 1 ? " is-hover" : ""}" href="#"><span class="mm-tile-name">${n}</span><span class="mm-tile-count">${c} cars</span></a>`).join("")}</div>
${lbl("Body type tiles")}<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:12px">
${Object.keys(BODY).map((k) => `<a class="mm-tile" href="#">${body(k)}<span class="label">${k}</span></a>`).join("")}</div>
</div>`,
  md: `# BrandTile

Browse entry tiles for make and body type, in grids of 6 (desktop), 4 (tablet) or a horizontal rail (mobile). Height 112.

- **Brand**: the make in type (18/600) and the stock count. Manufacturer logos are deliberately not used; they are trademarks, look cluttered and pull the eye from listings. If logos are wanted later, they must be licensed, single-colour \`ink\` versions at one height.
- **Body type**: MintMotor's own outline icons (1.5 stroke, \`ink\`, 96×40) with a label.
- Hover: \`ink\` border. A count of 0 hides the tile.
Consumer provides: name, count, href, and an icon for body type.
`,
};

C.DealerCard = {
  group: "Cards", height: 300, sub: "Dealer directory and trust card",
  html: `<div class="mm-demo"><div class="mm-demo-row">
${[["NM", "Northside Motors", "Leeds · 2.1 miles", "4.8", 312, 86], ["EV", "Electric Avenue Cars", "York · 21 miles", "4.6", 128, 34]].map(([a, n, l, r, rv, st], i) => `<a class="mm-card${i ? " is-hover" : ""}" href="#" style="width:340px"><div class="mm-card-body" style="padding:24px;gap:16px">
<div class="mm-dealer-head"><div class="mm-avatar">${a}</div><div><h4 class="h4" style="margin:0">${n}</h4><span class="mm-vc-foot">${I("pin", "mm-ico-sm")}${l}</span></div></div>
<div class="mm-row" style="gap:16px"><span class="mm-rating">${I("star")}${r} <small>(${rv} reviews)</small></span><span class="mm-badge mm-badge--positive">${I("shield")}Verified</span></div>
<div class="mm-vc-price" style="padding-top:16px"><span class="label">${st} cars in stock</span><span class="mm-link mm-link--arrow" style="font-size:14px">View dealer ${I("arrow", "mm-ico-sm")}</span></div></div></a>`).join("")}
</div></div>`,
  md: `# DealerCard

Represents a dealer in the directory, on Home ("Trusted dealers") and on car detail pages (seller block).

- Logo or monogram (56px, \`radius-md\`, \`fog\`), name (h4), location · distance.
- Rating with count, plus a Verified badge only if the dealer passed checks.
- Base row: stock count and a "View dealer" link.
Consumer provides: dealer {name, logo?, location, distance?, rating?, reviewCount?, verified, stockCount}.
`,
};

C.ReviewCard = {
  group: "Cards", height: 300, sub: "Customer review / testimonial",
  html: `<div class="mm-demo"><div class="mm-demo-row">
${[["Found a one-owner ID.3 twenty minutes from home. The history check gave me the confidence to go and see it the same day.", "Priya S.", "Bought a Volkswagen ID.3", 5], ["Listed my Golf on a Sunday night, had three serious enquiries by Tuesday. The valuation was spot on.", "Tom R.", "Sold a Volkswagen Golf", 4]].map(([q, n, w, s]) => `<figure class="mm-card mm-review" style="width:380px;margin:0">${stars(s)}<blockquote class="mm-quote" style="margin:0">“${q}”</blockquote><figcaption class="mm-byline"><span class="mm-avatar">${n[0]}</span><span><strong>${n}</strong><br><span class="mm-muted">${w} · Nov 2026</span></span></figcaption></figure>`).join("")}
</div></div>`,
  md: `# ReviewCard

Social proof from real buyers and sellers. Only shown with genuine reviews; the samples here are placeholders and must not ship.

- Stars (\`ink\`, empty \`line\`) with an accessible label, a quote in 17/26, and a byline with first name + initial, what they did, and the month.
- Max 3 per row; no carousel arrows on desktop.
Consumer provides: rating, quote (≤240 characters), name, context, and date.
`,
};

C.FinanceOfferCard = {
  group: "Cards", height: 420, sub: "Finance calculator teaser and offer",
  html: `<div class="mm-demo"><div class="mm-demo-row">
<article class="mm-card mm-fin" style="width:360px"><span class="overline mm-muted">Finance estimate</span><div class="mm-fin-big">£497<small> /month</small></div>
<div class="mm-stack" style="gap:8px"><div class="mm-row" style="justify-content:space-between"><span class="label">Deposit</span><span class="mm-num">£2,200</span></div><div class="mm-slider"><div class="mm-slider-track"></div><div class="mm-slider-range" style="left:0;right:90%"></div><div class="mm-slider-thumb" style="left:10%"></div></div></div>
<div class="mm-seg" role="group" aria-label="Term"><button aria-pressed="false">36 mo</button><button aria-pressed="true">48 mo</button><button aria-pressed="false">60 mo</button></div>
<dl><dt>Cash price</dt><dd>£21,995</dd><dt>Amount of credit</dt><dd>£19,795</dd><dt>Representative APR</dt><dd>9.9%</dd><dt>Total payable</dt><dd>£26,056</dd></dl>
<p class="mm-legal">Illustrative example only. Not an offer of credit. Rates depend on your circumstances.</p>
<button class="mm-btn mm-btn--secondary">Check my eligibility</button></article>
<article class="mm-card mm-fin" style="width:300px;background:var(--mint-tint);border-color:transparent"><span class="mm-badge mm-badge--strong" style="align-self:flex-start">Offer</span><h4 class="h3" style="margin:0">0% APR on selected EVs</h4><p class="mm-muted" style="margin:0">From participating dealers. 36 months, 10% deposit.</p><a class="mm-link mm-link--arrow" href="#">See eligible cars ${I("arrow", "mm-ico-sm")}</a><p class="mm-legal" style="margin-top:auto">Placeholder offer for layout only.</p></article>
</div></div>`,
  md: `# FinanceOfferCard

Two forms: the **calculator teaser** (car detail page, Home finance panel) and a **promo offer** card.

- The calculator shows the monthly figure big (40/600), deposit as a slider, term as a segmented control, then a ruled summary (cash price, credit, APR, total payable) and the legal line.
- All numbers are **illustrative** until a lender is integrated: always label them "est." / "Illustrative example", and show the representative APR. UK FCA rules require a representative example wherever a rate is shown.
- The offer card uses the \`mint-tint\` ground; text is \`ink\` and \`muted\` (5.4:1+).
Consumer provides: price, deposit, term, APR, computed monthly/total, and legal copy.
`,
};

C.ArticleCard = {
  group: "Cards", height: 380, sub: "Guide and review article card",
  html: `<div class="mm-demo"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px">
${[["Buying guide", "How to check a used car in 15 minutes", "6 min read"], ["Electric", "Real-world range: what the numbers mean", "8 min read"], ["Selling", "Photos that sell: a 10-shot checklist", "4 min read"]].map(([c, t, m]) => `<a class="mm-card mm-article" href="#"><div class="mm-media-wrap">${ph()}</div><div class="mm-card-body"><span class="overline mm-muted">${c}</span><h4 class="h4">${t}</h4><span class="mm-cap">${m}</span></div></a>`).join("")}
</div></div>`,
  md: `# ArticleCard

For guides and editorial reviews. A frameless card: a 16:10 rounded image, then category (overline), title (h4) and reading time.
- Hover underlines the title; the image doesn't scale.
- 3 per row on desktop and a rail on mobile.
Consumer provides: category, title, image, read time, and href.
`,
};

C.StepCard = {
  group: "Cards", height: 260, sub: "How-it-works step",
  html: `<div class="mm-demo"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px">
${[["Search", "Filter 1,240 cars by what matters: budget, distance, monthly price."], ["Check", "Every listing links to a vehicle history check before you travel."], ["Drive", "Message the seller or request a test drive in two taps."]].map(([t, d], i) => `<div class="mm-card mm-step"><span class="mm-step-n">${i + 1}</span><h4 class="h3" style="font-size:20px;line-height:26px">${t}</h4><p class="mm-muted">${d}</p></div>`).join("")}
</div></div>`,
  md: `# StepCard

Explains a process in 3 (max 4) steps: how buying works, how selling works, how finance works.
- A numbered \`mint\` disc with \`ink\` numerals, a one-word title, and one sentence.
- Never use icons instead of numbers here; the order is the point.
Consumer provides: number, title, and description.
`,
};

C.StatCard = {
  group: "Cards", height: 200, sub: "Trust-strip statistic",
  html: `<div class="mm-demo"><div style="display:grid;grid-template-columns:repeat(4,1fr);background:var(--surface);border:1px solid var(--line);border-radius:16px">
${[["1,240", "cars for sale today"], ["86", "verified dealers"], ["4.8/5", "average seller rating"], ["12,400", "vehicle checks run"]].map(([n, l], i) => `<div class="mm-card mm-stat" style="${i ? "border-left:1px solid var(--line);border-radius:0" : ""}"><b>${n}</b><span>${l}</span></div>`).join("")}
</div><p class="mm-cap">Sample numbers. Use live counts only; hide the strip if a value is unavailable.</p></div>`,
  md: `# StatCard

Proof points in the home trust strip and on the dealer landing page.
- A big number (\`stat\`, tabular) and a short lower-case label; 4 in a row divided by \`line\` hairlines, 2×2 on mobile.
- **Only real, live numbers.** Never round up or invent; if the API can't supply one, drop that card.
Consumer provides: value and label.
`,
};

for (const [name, c] of Object.entries(C)) {
  const dir = path.join(OUT, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "preview.html"), doc(card(c.group, c.height, c.sub), c.html));
  fs.writeFileSync(path.join(dir, "README.md"), c.md);
}
console.log("wrote", Object.keys(C).length, "components");
module.exports = { I, CAR, BODY };
