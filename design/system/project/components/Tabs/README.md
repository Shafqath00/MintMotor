# Tabs

Underline tabs switch between sibling panels of one page (car detail sections, Saved cars/searches, account areas). The segmented control switches how the same data is shown (grid/list, total/monthly).

- Inactive tabs are `muted` 14/500, active `ink` 600 with a 2px `ink` underline. Only the search-scope tabs use the `mint` underline (`.mm-tabs--accent`).
- Never more than 6 tabs; on mobile the tab row scrolls horizontally with no wrapping.
- Use `role="tablist"`; arrow keys move between tabs.

Consumer provides: items `{label, value, disabled?}`, value, and onChange.
