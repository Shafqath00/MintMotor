# FilterChip

Two kinds of chip: toggle chips set a quick filter in one tap, and removable chips show which filters are active above the results.

- Toggle: pill, `subtle` border; selected is an `ink` fill with white text (`aria-pressed="true"`). Show the result count in `muted`; a zero count disables the chip.
- Removable: `mint-tint` ground with a 24px × button (`aria-label="Remove BMW"`). Always end the row with "Clear all".
- Height 36; 8px gap; the row scrolls horizontally on mobile.

Consumer provides: label, optional icon, count, pressed, and onToggle / onRemove.
