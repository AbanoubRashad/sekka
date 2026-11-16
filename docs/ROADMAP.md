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
  - [x] Phone OTP sign-in: number → 6-digit SMS code (`requestPhoneCode` / `verifyPhoneCode`, Supabase Auth). The form shows when `NEXT_PUBLIC_PHONE_OTP=1`; local test numbers in `supabase/config.toml` cover it in E2E. **To go live:** connect an SMS provider in Supabase Auth and set the flag
  - [x] Enforce opening hours in `place_order` (see Phase 2)
- [x] **Phase 2 — Partner dashboard (week 4)**
  - [x] Live order board (Realtime + chime + tab counter): accept with prep time, reject with reason, preparing → ready
  - [x] Open/closed switch, today's orders and sales, menu availability (sold out) reflected on the customer page
  - [x] Column-level rights: owners can only change `is_open` / `busy_until` / `avg_prep_minutes`
  - [x] Opening hours enforced in `place_order` (`restaurant_open_now`, Cairo time, overnight windows); demo restaurant 24/7
- [x] **Phase 3 — Courier section + dispatch (week 5)**
  - [x] Online/offline, nearby unassigned orders (`available_orders`), atomic `claim_order` (one winner)
  - [x] Pickup → delivered with the customer's 4-digit code; the code lives in `order_secrets`, readable by the customer only
  - [x] Location sharing (`report_location`, throttled `watchPosition`) and a ride simulator for demos
  - [x] pgTAP `03_partner_courier` (18 tests)
- [x] **Phase 4 — Live tracking + demo (week 6)**
  - [x] Customer map: pickup, drop-off, courier marker that glides on Realtime `courier_locations` inserts, trail, ETA, courier name/vehicle/plate (`order_tracking`)
  - [x] `/demo`: one-click automatic demo (real order; restaurant and courier played server-side through the real RPCs and RLS with the demo accounts) + per-role entry buttons
  - [x] Admin overview: KPIs (open-now uses the same rule as ordering), live latest orders, couriers, restaurants
- [ ] **Phase 5 — Payments, polish and launch (week 7)**
  - [x] Production build clean (PPR on all routes), 390 px / 1440 px overflow check, security advisor review
  - [x] README for the portfolio, docs updated
  - [x] Promo codes: preview at checkout (`check_promo`), applied in `place_order`; expiry, minimum, per-customer and total limits (race-safe row lock)
  - [x] Ratings: stars for food and courier + comment on delivered orders (`rate_order`), averages kept up to date; pgTAP `04_promos_ratings`
  - [x] Courier PWA: installable courier app (own manifest + icons, scoped to `/{locale}/courier`), install button, offline screen via a service worker that never caches live data
  - [x] Partner menu editor: add/edit/delete items and categories, prices, descriptions, popular flag, photo upload (WebP in the browser → `menu-images` bucket); restaurant pages read the menu from the database (`use cache` + `updateTag` on every edit)
  - [x] Admin manage page (`/admin/manage`): approve / suspend / reinstate restaurants (`admin_set_restaurant_status`, a suspended restaurant's page disappears at once), zone names, fees and on/off with a map; switched-off zones take no orders; pgTAP `05_menu_admin`
  - [x] Playwright E2E (`pnpm e2e`): cross-role order journey (customer → restaurant → courier → delivered with a wrong-code check), SEO HTML without JS, axe (0 serious/critical), smoke at 1440 px and 390 px — 34 tests, green on dev and production builds
  - [x] Lighthouse (`scripts/lighthouse.mjs`, production build): accessibility, best practices and SEO 100 on all key pages; performance desktop 98–100, mobile 83–94 (restaurant pages 76–83, see below)
  - [x] CI: E2E job against local Supabase added (runs on the first push)
  - [x] Restaurant pages, mobile: the item, cart-sheet and switch-restaurant dialogs (and Radix Dialog with them) load on demand and are prefetched when the browser is idle; restaurant-only JavaScript at first load went from ~87 KB to ~21 KB. On the same machine they now score with the home and area pages (76–87, runs are noisy); what's left is React and the router, shared by every page
  - [x] Receipts, the restaurant board and the courier card show item names in the reader's language (order lines keep both names, `000013`)
  - [x] Menu editor: sizes and extras per dish (option groups with required / up to N picks and extra prices; kept options keep their ids so open carts stay valid); replaced or deleted dish photos are removed from storage (`000014`, `000015`)
  - [x] Courier approval: pending / approved / suspended, set by the admin on `/admin/manage`; only approved couriers go online, see or claim orders, and suspended ones see why (`000016`)
  - [x] E2E for the option editor and courier approval — 36 tests
  - [ ] Mobile performance ≥ 85 on every run. Done so far: the menu cards are server HTML (plain `<img>`, no per-dish client components) and one client island handles taps, the cart and live sold-out state. Not confirmed yet: on this machine three runs before and after overlap (median 60 → 52 while the machine's CPU index fell from ~700 to ~470; JavaScript size unchanged at ~201 KB), so measure with `scripts/lighthouse-runs.mjs` on a quiet machine or in CI
  - [ ] Card / wallet payments with Paymob (needs a merchant account; UI already shows "soon")
  - [x] Hosted map tiles: all three maps read `src/lib/map-tiles.ts`; set `NEXT_PUBLIC_MAPTILER_KEY`, `NEXT_PUBLIC_STADIA_KEY` or `NEXT_PUBLIC_MAP_TILES_URL` to leave the public OSM server. **To go live:** create a key, restrict it to the domain, add it on Vercel
  - [ ] Turn on leaked-password protection in Supabase Auth (a dashboard switch; needs a paid Supabase plan)
  - [x] Live demo on Vercel (https://sekka-eight.vercel.app, functions in fra1 next to the database); the full E2E suite passes against it
  - [ ] Separate production Supabase project and Git-connected deploys. Blocked: the free plan allows two active projects and both slots are used by other projects, so **sekka-dev is paused** (2026-11-16) and the live demo cannot sign in or order until it is restored or the plan is upgraded. Development and all tests now run on local Supabase (Docker)

## Deferred (after launch)

- Zone border editing (zones are rectangles mirrored in `src/lib/zones.ts`; move the site to read shapes from the DB first)
- Courier sign-up (couriers are created by the seed; new ones would start as pending)
- New restaurants created in the DB need listing/zone data from the DB too (restaurant pages still start from the sample catalog)

- In-app chat between customer and courier
- Real push notifications
- Batching several orders per courier trip
- Native apps (React Native / Expo)
