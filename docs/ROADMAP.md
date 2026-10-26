# Roadmap

Phases (7 weeks).

- [x] **Phase 0 — Foundation:** app skeleton, locales, route groups + role guards, design tokens and base components (`/ar/ui`), schema, RLS, order state machine, seed, pgTAP, CI.
- [ ] **Phase 1 — Customer website (weeks 2–3):** home with address search, area/cuisine SEO pages, restaurant page (3 columns), item modal, guest cart, sign-in at checkout, `place_order`, orders history.
  - [x] Home: cuisine picker + restaurant grid (sample catalog), cards link to restaurant pages
  - [x] Restaurant page `/[locale]/r/[slug]`: cover + info card, scroll-spy categories, 2-column items, sticky cart; mobile tabs + floating cart bar; SSG for all 20 restaurants with metadata and Restaurant JSON-LD
  - [x] Item dialog with option groups (min/max), quantity and notes; quick add for items without options
  - [x] Guest cart in localStorage (single restaurant, switch confirmation, min order, fee breakdown), header cart link
  - [x] Area, cuisine and area × cuisine landing pages (SSG, canonical + hreflang, BreadcrumbList + ItemList JSON-LD, cross links); `sitemap.xml` (114 URLs) and `robots.txt`
  - [x] Home area search (typed area or browser location → area page) and "where we deliver" section
  - [x] Map pin picker when adding an address (Leaflet + OSM, zones drawn, "my location", exact point saved)
  - [x] Sign-in at checkout (email/password + one-tap demo accounts), cart survives sign-in, saved addresses + add address
  - [x] `place_order` RPC (COD): server-side repricing, idempotency, zone + min-order + option rules; exact `delivery_quote` at checkout, out-of-zone addresses blocked
  - [x] Order page with status timeline and realtime updates; orders history
  - [ ] Phone OTP sign-in (needs an SMS provider)
  - [ ] Enforce opening hours in `place_order`
- [ ] **Phase 2 — Partner dashboard (week 4)**
- [ ] **Phase 3 — Courier section + dispatch (week 5)**
- [ ] **Phase 4 — Live tracking + demo (week 6)**
- [ ] **Phase 5 — Payments, polish and launch (week 7)**

## Deferred (after launch)

- In-app chat between customer and courier
- Real push notifications
- Batching several orders per courier trip
- Native apps (React Native / Expo)
