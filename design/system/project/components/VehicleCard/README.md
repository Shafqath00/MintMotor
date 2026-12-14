# VehicleCard

The listing card used in every grid: home rails, search results, saved, dealer stock, and similar cars.

Anatomy, top to bottom:
1. **Photo** at 4:3 (cover crop). Up to two badges top-left, a Save heart (40px, `aria-pressed`) top-right, and the photo count bottom-right. Missing photo → the silhouette placeholder, never a blank box.
2. **Title**: *Make Model* (17/600) on line one, *variant* in `muted` on line two, truncated. Titles are formatted from data (`make`, `model`, `variant`), never raw seller text, so "BMW 5 SERIES" and "Bmw 330d" become consistent.
3. **Specs**: year · mileage · fuel · gearbox in `body-s` `muted`.
4. **Price row** above a hairline: price (`price`, tabular) and the estimated monthly in `mint-deep` with "est.".
5. **Footer**: seller type (if private) and location · distance.

States: hover → `subtle` border and `shadow-md`; saved → filled heart; sold → a Sold badge and greyed photo; loading → the skeleton in EmptyState. The whole card is one link; Save is a separate button inside it.
Consumer provides: listing {make, model, variant, year, mileage, fuel, gearbox, price, monthly?, badges[], photos, location, distance?, sellerType}, saved, and onSave.
