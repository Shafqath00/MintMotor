# SearchBar

The hero search: the most important component on MintMotor. Use it on Home, Used/New landings and the dealer profile.

- A white panel (`radius-xl`, `shadow-md`) that overlaps the bottom edge of the hero by 50%.
- Tabs (All cars · Used · New · Electric) set the inventory scope; the active tab has a 3px `mint` underline.
- Four 56px fields on `mist` with stacked mini-labels: Postcode, Make, Model, Max price. On mobile they become a 2-column grid with postcode and the button full width.
- The **accent** button shows a live result count ("Search 212 cars"). Update the count on change, debounced 300ms; while loading, keep the last number and add `aria-busy`.
- Footer row: 3 popular searches and "More filters" (opens the filter sheet).

Error: invalid postcode shows an inline error under the field; zero results changes the button to "No exact matches, search anyway".
Consumer provides: scope, values, options per field, count, and onSubmit (navigates to /search with query params).
