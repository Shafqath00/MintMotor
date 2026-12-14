# Select

A trigger that opens a listbox of options; use it for make, model, year, price band, sort and similar fixed lists.

- The trigger looks like an `Input` with a chevron. Its placeholder value is "Any make", "Any model" and so on, so an empty filter reads naturally.
- The menu sits on `surface` with a `line` border and `shadow-md`. The hovered row is `fog`, and the selected row is 600 weight. Show result counts in `muted`; options with zero results are disabled, not hidden.
- Long lists (make, model) are type-to-filter comboboxes with a "Popular" group first.
- Empty search shows a one-line message and a way out.
- Dependent selects (Model) stay disabled with the hint "Choose a make first".

Keyboard: arrow keys move, Enter selects, Esc closes, and typing jumps. Consumer provides: options `{label, value, count?, disabled?}`, groups, value, and placeholder.
