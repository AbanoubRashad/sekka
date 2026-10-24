# Sekka design reference

Brand direction: **Microbus Y2K** — Cairo microbus sticker culture meets the 2000s. Violet, mint, pink and butter, with the rounded font Baloo Bhaijaan 2.

Open any file in `html/` directly in a browser (it needs internet for the Google Font). Screenshots of every screen are in `screenshots/`.

## Screens

| File | Screen | Route in the app | Size |
|---|---|---|---|
| `WebHome.html` | Website home (desktop): hero with address search, popular restaurants, areas, how it works, footer | `/[locale]` | fluid, designed at 1440 |
| `WebRestaurant.html` | Restaurant page (desktop): 3 columns — categories, items grid, sticky cart. Interactive: "+" adds to cart, steppers change qty | `/[locale]/r/[slug]` | fluid, 1440 |
| `WebTracking.html` | Live tracking (desktop): big map + side panel (ETA, timeline, courier, delivery code, receipt) | `/[locale]/orders/[id]` | fluid, 1440 |
| `Main.html` | Home (mobile) | `/[locale]` at 390px | 390×844 |
| `Menu.html` | Restaurant menu (mobile). Interactive qty stepper | `/[locale]/r/[slug]` at 390px | 390×844 |
| `Tracking.html` | Live tracking (mobile): map + bottom sheet | `/[locale]/orders/[id]` at 390px | 390×844 |
| `CourierOffer.html` | Courier: incoming offer with live 30s countdown ring | `/[locale]/courier` | 390×844 |
| `CourierTrip.html` | Courier: on delivery, turn instruction, delivery-code entry | `/[locale]/courier/trip/[id]` | 390×844 |
| `Partner.html` | Partner live orders board (Kanban). Interactive: Accept / Ready move cards | `/[locale]/partner` | fluid, 1440 |
| `Brand.html` | Brand sheet: logo, colors, type, rules | — | 880×844 |

## Tokens

`tokens.css` (CSS variables) and `tokens.json` (same values) — map them into the Tailwind theme.

## Notes for implementation

- All screens are Arabic RTL. Use logical properties so English (LTR) mirrors correctly.
- The HTML files use inline styles and a tiny runtime (`html/support.js`) only so they can be previewed. Rebuild them as React components; do not copy the markup.
- Restaurant/item images are colored tiles with a letter in the design; the real app uses uploaded photos with the tile as the fallback.
- Maps in the design are drawn SVG; the app uses MapLibre with a custom style using the map tokens.
