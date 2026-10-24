# Roadmap

Phases (7 weeks).

- [x] **Phase 0 — Foundation:** app skeleton, locales, route groups + role guards, design tokens and base components (`/ar/ui`), schema, RLS, order state machine, seed, pgTAP, CI.
- [ ] **Phase 1 — Customer website (weeks 2–3):** home with address search, area/cuisine SEO pages, restaurant page (3 columns), item modal, guest cart, sign-in at checkout, `place_order`, orders history.
  - [x] Home: cuisine picker + restaurant grid (sample catalog), cards link to restaurant pages
  - [x] Restaurant page `/[locale]/r/[slug]`: cover + info card, scroll-spy categories, 2-column items, sticky cart; mobile tabs + floating cart bar; SSG for all 20 restaurants with metadata and Restaurant JSON-LD
  - [x] Item dialog with option groups (min/max), quantity and notes; quick add for items without options
  - [x] Guest cart in localStorage (single restaurant, switch confirmation, min order, fee breakdown), header cart link
  - [ ] Address search + picker, area and cuisine SEO pages, sitemap
  - [ ] Sign-in at checkout, `place_order` (COD), confirmation, orders history (needs the database running)
- [ ] **Phase 2 — Partner dashboard (week 4)**
- [ ] **Phase 3 — Courier section + dispatch (week 5)**
- [ ] **Phase 4 — Live tracking + demo (week 6)**
- [ ] **Phase 5 — Payments, polish and launch (week 7)**

## Deferred (after launch)

- In-app chat between customer and courier
- Real push notifications
- Batching several orders per courier trip
- Native apps (React Native / Expo)
