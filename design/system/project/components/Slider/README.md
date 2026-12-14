# Slider

A two-thumb range for continuous numeric filters: price, monthly budget, year and mileage.

- Always pair it with number inputs below, which are the accessible and precise way to set it; the slider is a shortcut.
- The price slider shows a histogram of listings: bars in range are `mint`, the rest `fog`. This is one of the few sanctioned mint fills.
- Track `line`, range `ink`, thumbs 24px white with an `ink` border; focus ring on the thumb.
- Steps: price £500, monthly £10, year 1, mileage 5,000.

Keyboard: arrows step, Page Up/Down step ×10, Home/End jump. Each thumb has `role="slider"` and an `aria-valuetext` like "£8,000".
Consumer provides: min, max, step, value [lo, hi], format function, and optional histogram buckets.
