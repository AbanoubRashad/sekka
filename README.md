# Sekka · سكة

**A real-time food delivery platform for Greater Cairo — customer site, restaurant dashboard, courier app and admin, in one Next.js app on Supabase.**

Arabic-first (RTL) with full English, built to show how a Talabat-style product works end to end: server-priced orders, a database-enforced order state machine, row-level security for four roles, and live tracking over Postgres changes.

> منصة توصيل أكل لايف لمصر: موقع العميل، لوحة المطعم، صفحة المندوب ولوحة الإدارة في تطبيق Next.js واحد مع Supabase. عربي أولًا، وفيه نسخة إنجليزي كاملة.

![Live tracking with the automatic demo](design/screenshots/phase1/p7-tracking-live.png)

## Try it in one minute

**Live:** https://sekka-eight.vercel.app ([English demo](https://sekka-eight.vercel.app/en/demo) · [العربي](https://sekka-eight.vercel.app/ar/demo))

> The demo's database (Supabase free plan) is paused at the moment, so the public pages load but signing in and ordering do not. Everything runs locally with `pnpm db:start`.

Open **`/ar/demo`** and press **Start the demo**. It signs you in as a demo customer and places a real order. Then the restaurant accepts it, a courier claims it, and you watch the courier move on the map until the order is delivered with the customer's code. The restaurant and courier moves are played server-side **through the same RPCs and RLS as the app**, using the seeded demo accounts. Nothing bypasses security.

Demo accounts (password `sekka-demo-2026`): `customer@sekka.demo`, `partner@sekka.demo`, `courier01@sekka.demo` … `courier12@sekka.demo`, `admin@sekka.demo`. Open each role in its own private window to see them update each other live.

## What each role gets

| Role                        | Highlights                                                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Customer**                | Area search (typed or GPS), area / cuisine SEO pages, restaurant menus with option groups, guest cart, sign-in at checkout, map pin for the exact door, exact delivery fee before ordering, cash on delivery, live order page with courier map and ETA |
| **Restaurant** (`/partner`) | Live order board with a chime and a tab counter, accept with prep time or reject with a reason, preparing → ready, open/closed switch, sold-out items, menu editor with photos, sizes and extras, today's orders and sales                             |
| **Courier** (`/courier`)    | Go online, nearby unassigned orders with payout and distance, atomic claim, pickup, delivery closed by the customer's 4-digit code, location sharing, ride simulator for demos                                                                         |
| **Admin** (`/admin`)        | Live KPIs, latest orders, couriers online/busy, restaurants open right now; approve or suspend restaurants and couriers, delivery zone fees on a map                                                                                                   |

## How it works

- **Next.js 16** (App Router, Cache Components / Partial Prerendering, Server Actions, `proxy.ts`) with React 19, TypeScript strict and Tailwind CSS v4. Native i18n through `next/root-params`, with no i18n library.
- **Supabase**: Postgres + PostGIS, Auth, and Realtime (`orders`, `order_events`, `courier_locations`).
- **The database owns the rules.** Clients never send prices, totals or statuses:
  - `place_order` reprices the basket from the menu. It checks the delivery zone with `ST_Covers`, the minimum order, option min/max, opening hours (Cairo time, including overnight windows), and an idempotency key.
  - `transition_order` enforces the order state machine per role (`order_transitions` table) and logs every step to `order_events`.
  - `claim_order` lets exactly one courier win. `report_location` streams positions. `order_tracking` returns what the order map needs.
- **Row-level security on every table**, with helpers in a non-exposed `private` schema:
  - Column-level grants stop owners and couriers from editing fields like approval status or ratings.
  - The delivery code lives in a locked `order_secrets` table that only the customer can read through an RPC. A courier can't close an order without meeting the customer.
- **Maps**: Leaflet + OpenStreetMap. The address pin picker draws the delivery zones, and the courier marker glides between Realtime updates (it respects reduced motion).
- **SEO**: statically generated area, cuisine and area × cuisine pages with canonical and hreflang, `Restaurant` / `ItemList` / `BreadcrumbList` JSON-LD, plus `sitemap.xml` (114 URLs) and `robots.txt`.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Quality

- **Playwright E2E (37 tests):** one test drives three browser sessions through a full order (customer orders → restaurant accepts and prepares → courier claims, picks up, and is refused a wrong code before delivering), plus a restaurant adding extras that customers then see, a suspended courier being kept offline, phone sign-in with an SMS code, SEO-without-JavaScript checks, axe accessibility scans (zero serious or critical issues) and smoke tests at 1440 px and 390 px.
- **pgTAP (99 tests):** RLS + state machine, `place_order`, partner/courier/delivery code, promos + ratings, menu editor + admin, bilingual order lines, option limits, storage policies, courier approval.
- **Vitest:** cart logic, zone search, money formatting, the PostGIS point decoder used for Realtime, and an i18n check that Arabic and English keys and placeholders match.
- **Lighthouse (production build):** accessibility, best practices and SEO **100** on the key pages; performance 98–100 on desktop and 83–94 on mobile for the home, area and demo pages. The restaurant pages load their dialogs on demand, so on the same machine they score with the home and area pages on mobile.
- `pnpm typecheck`, `pnpm lint` and `pnpm build` are clean.

## Run it locally

```bash
pnpm install
cp .env.example .env.local      # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL
pnpm db:start && pnpm db:reset  # local Supabase (Docker), migrations + seed
pnpm dev                        # http://localhost:3000 → /ar
pnpm db:test                    # pgTAP
pnpm test                       # unit tests
pnpm e2e                        # Playwright (set E2E_BASE_URL if not on :3000)
```

Without Docker, point `.env.local` at a Supabase project and apply `supabase/migrations` + `supabase/seed.sql` there.

## Screenshots

|                                                                 |                                                                         |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Area page](design/screenshots/phase1/p3-area-zayed.png)       | ![Restaurant dashboard](design/screenshots/phase1/p5-partner-board.png) |
| ![Courier app](design/screenshots/phase1/p6-courier-active.png) | ![Admin](design/screenshots/phase1/p8-admin.png)                        |

## Status

Phases 0–4 are done. Card payments (Paymob), phone OTP sign-in (needs an SMS provider) and a hosted tile provider are next. See the [roadmap](docs/ROADMAP.md).

---

Built by **Abanoub Rashad Rushdy**. Sample restaurants, menus and photos are fictional (AI-generated dish photos).
