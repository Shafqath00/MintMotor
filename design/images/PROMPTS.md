# MintMotor image prompts

Generated in ChatGPT (image generation) through Claude in Chrome on 14 Dec 2026.

## House style (included in every prompt)

> Photorealistic studio product photograph. Seamless warm light-grey studio floor and backdrop (close to #ECEEEB), soft overcast diffuse lighting, gentle floor reflection and soft contact shadow, low camera height, calm and minimal, generous empty space around the subject. No people, no text, no logos, no badges, no number plates with readable characters. The car is a fictional, unbranded modern design that does not resemble any real manufacturer's model.

## Images

| # | File | Used in | Ratio | Prompt (after the house style) |
|---|---|---|---|---|
| 1 | `hero-car.png` | Home hero | 16:10 (landscape) | A sleek, unbranded modern compact crossover in matte graphite grey, three-quarter front view facing left, wheels turned slightly, whole car in frame with space around it. |
| 2 | `ev-car.png` | Home electric band | 1:1 | An unbranded modern electric hatchback in pale silver, three-quarter front view facing right, plugged into a minimalist white wall charger by a dark charging cable, on the same studio floor. |
| 3 | `guide-check.png` | Guide: How to check a used car | 16:10 | Close-up of the front wheel and tyre of an unbranded graphite car, showing the tyre tread and alloy wheel detail, shallow depth of field. |
| 4 | `guide-range.png` | Guide: Real-world range | 16:10 | Close-up of the charging port of an unbranded pale silver electric car, with a charging connector plugged in, shallow depth of field. |
| 5 | `guide-photos.png` | Guide: Photos that sell | 16:10 | Rear three-quarter view of an unbranded graphite compact car in the studio, with a camera on a tripod in the soft-focus foreground. |

## Notes

- Keep the same backdrop, light and camera height for any future image so they read as one set.
- All five were generated in one ChatGPT conversation ("Create Crossover Image"), each prompt after the first saying "same studio, lighting and floor as before" to keep the set consistent.
- Images 2–5 were sent as short follow-ups in that chat; the table gives the full intent of each.

## Status (14 Dec 2026)

| # | Status | Review |
|---|---|---|
| 1 | Generated | Graphite crossover, facing left, clean studio. No badges or plate. |
| 2 | Generated | Silver hatchback on a white wall charger, facing right. Matches 1. |
| 3 | Generated | Wheel close-up. Matches. |
| 4 | Generated | Charging port close-up. Matches. |
| 5 | Generated | Rear three-quarter view with a tripod camera in front. Matches. |

Downloaded to `design/images/` as PNG originals (1.6–2.0 MB each), with web JPGs (85–160 KB). The JPGs are uploaded to the homepage canvas at `project/images/` and replace all five picture placeholders (version 1797265085-b321). Vehicle card photos are still the grey car silhouette.

## Homepage hero (monochrome theme, 2026-12-14)

File: `hero-black-saloon.png` (original), web copy `frontend/src/assets/generated/home/hero-black-saloon.webp`.

> Create an image: a single sleek modern black luxury sports saloon car, original generic design with no brand logos, badges or readable number plate. Three-quarter front view with the car facing to the left. Premium automotive studio product shot, crisp detail, glossy black paint with subtle reflections, dark tinted windows, large dark alloy wheels. TRANSPARENT BACKGROUND (PNG, no backdrop, no floor), only a soft realistic contact shadow directly under the tyres. Wide landscape 3:2 framing with the whole car visible and a little empty space around it.

## Sign-in / sign-up side panel (2026-12-14)

File: `auth-panel.png`, web copy `frontend/src/assets/generated/home/auth-panel.webp`.

> Create an image: dark moody automotive studio photograph, close-up detail of a sleek black performance saloon: the front headlight and wheel arch with a dark alloy wheel, cinematic rim lighting on the glossy black paint, deep black to charcoal background, subtle reflections. Original generic design, no logos, no badges, no text, no number plate. Premium minimalist car-brand mood, tall portrait 4:5 framing.

## Dealer portal showroom (2026-12-14)

File: `dealer-showroom.png`, web copy `frontend/src/assets/generated/home/dealer-showroom.webp`.

> Create an image: premium minimalist car dealership showroom at night, polished dark concrete floor, warm grey walls, floor-to-ceiling glass, soft architectural lighting, three sleek black modern cars (saloon, SUV, coupe) parked in a row at an angle, glossy black paint with subtle reflections. Original generic car designs, no logos, no badges, no text, no number plates, no people. Cinematic, monochrome mood with neutral greys. Wide landscape 16:9 framing with calm empty space on the left side.

## hero-night-gt.png (homepage hero, 2026-12-15)
ChatGPT image prompt:
> Create an image: ultra-wide cinematic 21:9 photograph for a luxury car marketplace website hero. A sleek, unbadged black luxury grand tourer coupe, three-quarter front view facing LEFT, parked on the RIGHT half of the frame on a glossy black reflective studio floor. Deep black studio background with very soft smoky haze. Dramatic low-key lighting: thin crisp white rim light tracing the roofline, bonnet and wheel arches, plus a single subtle deep red (#C62D23) light streak reflecting along the side and on the floor. The LEFT half of the image is empty dark negative space for headline text. Photorealistic, high-end automotive advertising, sharp detail, no logos, no badges, no number plate, no text, no people.

Used as `frontend/src/assets/generated/home/hero-night-gt.webp` (+ `-960` mobile size).

## hero-golden-street.png (homepage hero, replaces hero-night-gt, 2026-12-15)
ChatGPT image prompt:
> Create an image: wide 21:9 lifestyle photograph for the homepage of a friendly UK car marketplace. A modern pearl-white family SUV parked on the RIGHT third of the frame on a quiet, tree-lined British residential street with warm brick houses and green hedges, late afternoon golden-hour sunshine. Bright, airy, warm and welcoming mood: soft warm sunlight, gentle lens flare, creamy pale sky, light beige and soft green tones, shallow depth of field. The LEFT half of the frame is calm and bright (soft blurred street, sky and foliage) with clean space for headline text. Natural, premium, editorial automotive lifestyle photography, true-to-life colours, not dark, not dramatic, no people, no logos, no badges, no readable number plate, no text.

Used as `frontend/src/assets/generated/home/hero-golden-street.webp` (+ `-1100` smaller size). The dark `hero-night-gt` version was rejected as too aggressive.

## handover-uk.png (homepage "Sell privately" card and Value page, 2026-12-15)
Replaces the earlier handover photo so the people look British and the street is a UK one.
> Create an image: warm, natural lifestyle photograph, 16:9 landscape, for a UK car marketplace. A friendly British man in his 40s with short light-brown hair, wearing a casual navy jumper, hands a set of car keys to a smiling British couple (a woman with shoulder-length brown hair in a light raincoat and a man in a checked shirt) on a typical UK suburban residential street with red-brick terraced houses, parked hatchback behind them, soft overcast-bright British daylight, shallow depth of field. Genuine, trustworthy, welcoming mood, true-to-life skin tones and colours, editorial quality, no text, no logos, no readable number plates.

## budget-range-1..4.png ("Find cars within your budget" cards, 2026-12-15)
Four original, unbranded cars in real colours on a white background, generated one after another in the same chat. Each prompt: "Create an image[, same style and framing as the previous ones]: a single studio product render of an original, unbranded <car>, <colour> paint, three-quarter front view facing left, glossy realistic paint, clean alloy wheels, subtle soft ground shadow, on a pure plain white background. 3:2 landscape, car centred and filling most of the frame. No logos, no badges, no text, no number plate, no people."
- Range 1 (Under £10,000): compact city hatchback, vibrant ocean-blue metallic
- Range 2 (£10,000–£20,000): family saloon / sedan, rich metallic silver
- Range 3 (£20,000–£35,000): modern crossover SUV with roof rails, deep forest-green metallic
- Range 4 (£35,000+): luxury full-size SUV with chrome trim, deep burgundy-red metallic
Used as `frontend/src/assets/generated/budget/range-1..4.webp` (background pushed to pure white so they sit on the white cards).
