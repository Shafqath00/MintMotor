# Button

Buttons trigger one action; every view has at most one `primary` button and at most one `accent` (mint) button.

- **Primary** (`.mm-btn--primary`, ink fill): the main action of a view, such as Contact seller, Continue or Publish advert.
- **Accent** (`.mm-btn--accent`, mint fill, ink text): reserved for **search** (the home hero, the search page and the filter sheet "Show 1,240 cars"). Never use it for anything else; mint is the brand moment.
- **Secondary** (outline in `subtle`): the alternative to a primary action (Save search, Request test drive).
- **Ghost**: low-emphasis actions in toolbars (Reset, Cancel in a modal footer).
- **Danger**: destructive actions only, always behind a confirm modal.

Sizes: 56 (hero/search), 48 (default), 40 (dense UI, cards, filters). Labels are verbs in sentence case, 1–3 words, no trailing full stop. Icon-only buttons need an `aria-label`.

States: hover darkens (`ink-soft` / `mint-hover` / `fog`), pressed moves 1px down, focus shows the 2px `focus` ring with a 2px offset, disabled uses `fog` and `subtle`, and loading keeps the width, shows a spinner and a progressive label ("Sending…"), and sets `aria-busy`.

Consumer provides: label, variant, size, optional leading icon (Lucide 20px), and `disabled`/`loading`.
