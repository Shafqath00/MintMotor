# Input

Single-line text entry with a visible label above, optional help text below, and an inline error.

- Always show a `label` (14/500, `ink`); placeholders are examples ("e.g. LS1 4AP"), never the label.
- Border is `subtle` (3.2:1, meeting the 3:1 rule for control boundaries) on `surface`; hover and focus turn it `ink`, and focus adds the `focus` ring.
- Errors: `danger` border plus a message with an alert icon that says how to fix it. Link the message with `aria-describedby` and set `aria-invalid`.
- Prefixes (£) and suffixes (miles) sit inside in `muted`; numbers use tabular numerals.
- Height 48 by default, and 56 inside the search bar.

Consumer provides: label, value, placeholder, help, error message, optional leading icon, and input mode (`numeric` for money and mileage, `postal-code` autocomplete for postcode).
