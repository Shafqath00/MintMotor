# DealerCard

Represents a dealer in the directory, on Home ("Trusted dealers") and on car detail pages (seller block).

- Logo or monogram (56px, `radius-md`, `fog`), name (h4), location · distance.
- Rating with count, plus a Verified badge only if the dealer passed checks.
- Base row: stock count and a "View dealer" link.
Consumer provides: dealer {name, logo?, location, distance?, rating?, reviewCount?, verified, stockCount}.
