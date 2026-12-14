# MintMotor redesign: Phase 1 audit and research

Date: 14 Dec 2026. Sources: live site https://mintmotor.co.uk (home, /search), the `frontend/` codebase, the three reference images, and AutoTrader (see the note in section 2).

---

## 1. What is weak on the live site

### Brand and colour
- **The brand is not "mint" anywhere.** The logo is a red/navy "M", the docs (`frontend/docs/design-system.md`) say the brand colour is red `#CB302B`, and `src/index.css` actually ships a saturated blue (`--primary: 240 100% 32%`). Token names add to the confusion: `gold` maps to primary, `--red-*` holds blue values, and there are also `navy`, `obsidian`, `charcoal` and `silver`.
- **Three type systems.** Tailwind sets Outfit + DM Sans, the docs specify Barlow Semi Condensed + Source Sans 3, and the live page renders a geometric display face. There is no single source of truth.

### Layout and hierarchy
- **The hero is generic.** "Your next chapter starts here / Find the right car, faster" could belong to any marketplace. The stock dark-blue saloon photo does not match the user-uploaded listing photos below it.
- **The search bar is weak.** Postcode, make, model and "More options" all look alike, the "Search cars" button is outlined rather than filled, and there are no tabs for used/new or a price field.
- **Every section looks the same:** a title-case heading, a grey sub-line, a row of cards and a "View …" link. Nothing gives the page rhythm, there is no proof (counts, reviews, trust) and there is no emotional moment.
- **Heading case is inconsistent:** "Featured Cars", "Sell or Value Your Car" and "Buying Essentials" use title case, while body copy uses sentence case.

### Content and data presentation
- **Listing cards break with real data.** Most featured and recent cards show grey placeholders because the images are missing. The "Recently Added" section stayed on skeletons during the review.
- **Titles are inconsistent:** "Bmw 330d M Sport Auto", "MERCEDES-BENZ S CLASS" and "BMW 5 SERIES" mix case. The design needs a title formatter (`make` + `model` + `variant`) instead of raw seller text.
- **Cards show almost nothing.** They have price, year and mileage, but no fuel, gearbox, location/distance, seller type, monthly price, or "great price" signal.
- **The search page shows a 2-column grid with a long, unstyled filter column.** It has no active-filter chips, no result summary or save-search option, and the sort control is easy to miss.
- **Photography is inconsistent:** seller phone photos, stock renders and empty tiles sit side by side. The design must make mixed-quality photos look intentional (fixed aspect ratio, neutral backdrop, a consistent crop).

### Bugs and polish spotted
- **The footer brand blurb wraps one word per line** on desktop (a column-width bug).
- **The footer is sparse:** links sit in one row, with no sections, app or newsletter links, or social links.
- **Unused home components** (`FinanceSection`, `Testimonials`, `WhyChooseUs`) are not mounted, and `FinanceSection` advertises "APR from 6.9%", which may not be a real offer.

---

## 2. Competitor and reference review

> **AutoTrader:** the site returned a Cloudflare bot-verification page (HTTP 403) to the review browser. I did not try to get around it. The notes below come from AutoTrader's well-known public patterns. If you want a screen-by-screen review, send screenshots.

### AutoTrader: what to learn
- **Search comes first.** The postcode, make, model and price fields plus a large search button are the whole hero. It answers "show me cars near me" in one step.
- **Result counts appear on the button** ("Search 412,000 cars"), so search feels live and has scale.
- **Listing cards carry rich data:** a price indicator (great/good/fair), monthly finance, mileage, year, fuel, gearbox, distance and seller rating.
- **Filters are deep but grouped,** with counts per option and the ability to save a search and get alerts.
- **Trust is built in:** vehicle checks, dealer reviews and the price-indicator methodology.

### AutoTrader: what to avoid
- **Ad clutter and too many competing modules.**
- **Dense, utilitarian cards** with many badges at the same visual weight.
- **A corporate, interchangeable visual identity.**

### Reference 1 (premium landing page with a search hero)
- **Learn:** one confident headline, one hero vehicle, a search panel that overlaps the hero edge, tabs (All/New/Used/CPO) above the fields, a filled primary search button and a calm brand grid.
- **Avoid:** a cold blue wash, logo walls of manufacturer marks (trademark-heavy, and they add little), and small spec chips that float over the image.

### Reference 2 (listings dashboard)
- **Learn:** a clear "N cars found" header, active-filter chips you can remove, a price-range slider with a histogram, a "Reset" link, bookmark icons on cards, cut-out cars on a neutral card ground and one coloured badge per card.
- **Avoid:** the heavy black top bar, the location dropdown in the header, and the jumble of badge colours.

### Reference 3 (luxury dark-hero landing page)
- **Learn:** an editorial rhythm with large photography, short steps ("in only 3 simple steps"), alternating image and text blocks, and generous whitespace.
- **Avoid:** a dark theme as the default, which is too heavy for a daily-use marketplace. It works for one hero moment, not for every page.

### Principles to carry forward
1. **Search is the product.** Make it the clearest thing on the home page.
2. **One accent and one action per view.** Mint marks the moment, and ink is the action.
3. **Cards carry decision data,** not decoration.
4. **Trust is shown, not claimed:** checks, verified dealers, counts and real reviews.
5. **Calm editorial rhythm:** alternate dense (listings) and airy (story) sections.

---

## 3. Feature inventory

Legend: ✅ exists, 🟡 partial, ❌ missing, ❓ please confirm

| Feature | Status | Evidence / note |
|---|---|---|
| Used-car search + filters | ✅ | `/search`: make, body, fuel, gearbox, price, sort, grid/list toggle |
| New cars | 🟡 | `/new-cars` is an explainer page (`MarketplaceExplainer`), not a new-car inventory |
| Certified / approved used | ❌ | No CPO concept |
| **Rent / lease** | ❌ ❓ | Nothing in the code. Do you want this designed? |
| Car detail page | ✅ | `/car/:id`: gallery, facts grid, history panel, contact card |
| Enquiry to seller | ✅ | `CarContactCard` (`sendEnquiry`), distance lookup |
| Saved cars | 🟡 | Heart on the detail page, stored in **localStorage only**; no Saved page, no sync to the account |
| Compare | ❌ | Only a "Compare your options" link that goes to search |
| Finance calculator | ❌ | `FinanceSection` is marketing copy and unmounted; no calculator, no monthly price on cards |
| Value your car | ✅ | `/value` |
| Sell your car (private) | ✅ | `/seller/*` flow: find car, details, price, description, features, publish/subscription |
| Part-exchange / trade-in | ❌ | Value exists, but no trade-in against a purchase |
| Test drive booking | ❌ | Enquiry only |
| Vehicle history check | ✅ | `/vehicle-check`, report, sample, previous checks |
| Dealer directory + profiles | ✅ | `/dealers`, `/dealers/:id`, plus dealer microsites (dealer.mintmotor.co.uk) |
| Car reviews (editorial) | ✅ | `/reviews` |
| User reviews / testimonials | 🟡 | `Testimonials` component exists but is unmounted; no dealer review system seen |
| Saved searches / price alerts | ❌ | |
| Accounts | ✅ | Sign in/up, `/profile`, security, billing |
| Seller public page | ✅ | `/seller/:ownerId` |
| Guides / articles | 🟡 | "Buying essentials" tiles only |
| Legal pages | ✅ | `/legal/:slug` |
| Admin / dealer portal | ✅ | Out of scope for this consumer redesign unless you want them restyled |

### Proposed scope
- **Design fully:** the features that exist, plus **Saved (page)**, **Compare**, **Finance calculator** (as a design and a placeholder; no real lender offers), **Saved searches/alerts** and **Test drive request** (as an enquiry type).
- **Design only if you say yes:** Rent/lease, Certified used, Part-exchange.
