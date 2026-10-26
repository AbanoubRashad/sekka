# Engineering decisions

Short records of choices that shape the codebase. Newest first.

## RLS helpers in a private schema

Helpers used by policies (`is_admin`, `owns_restaurant`, `my_courier_id`, `can_see_order`, `current_user_role`) are SECURITY DEFINER, so in `public` they were callable by anyone as `/rest/v1/rpc/*` (Supabase security advisor). They now live in `private`, which PostgREST doesn't expose; policies still work because they reference functions by OID.

## Cloud dev database while Docker is unavailable

The development PC can't run Docker, so a free Supabase project (`sekka-dev`) stands in for the local stack. Same migrations, seed and tests; CI keeps using the local CLI stack.

## Static catalog fallback for UI work

The seed generator also writes `src/data/sample-catalog.json` with the same uuids as the database. Pages read through `src/lib/catalog.ts`, so swapping the static source for Supabase queries doesn't touch the components.

## One Next.js app instead of a monorepo

Four sections share one deploy and one domain. Simpler setup, and the `/demo` page can frame the other sections same-origin, so demo sessions are easy. Route groups keep the sections separate in code.

## Native i18n with `next/root-params` (no next-intl)

Next.js 16.3+ exposes root segment params (`[locale]`) to any Server Component. A small dictionary loader covers our needs (two locales, server-rendered pages), with no extra dependency to keep compatible with Next's fast-moving APIs.

## The database owns the order state machine

`transition_order()` is the only way to change `orders.status`. It locks the row, checks the caller's role and ownership, validates per-step rules, and logs `order_events`. Clients can't `update orders` at all (privileges revoked). This keeps the rules in one place for the website, the courier PWA, Edge Functions and tests.

## Money as integer piasters

All amounts are `integer` piasters (1 EGP = 100). No floating point rounding; formatting happens in `src/lib/format.ts`.

## Snapshots on orders

Order items copy name, unit price and chosen options, and the order copies the address. Later menu or address edits never change past orders or receipts.

## Signup always creates a customer

`handle_new_user()` ignores any role in signup metadata. Roles change only through admin actions or the seed, and column grants stop users editing `profiles.role`.

## Guests can browse

Approved restaurants, menus, options, zones and opening hours are readable by `anon`. This enables server-rendered SEO pages and checkout-only sign-in.

## Unknown landing-page slugs (2026-10-26)

Area and cuisine pages are prerendered with `generateStaticParams`. `dynamicParams = false` isn't allowed with Cache Components, so an unknown slug renders the not-found UI inside the Suspense boundary (HTTP 200 + `<meta name="robots" content="noindex">`). Search engines drop these; if a hard 404 status is needed later, validate the slug in `proxy.ts`.

## Map tiles (2026-10-26)

The address picker uses Leaflet with the public OpenStreetMap tile server (attribution shown). That is fine for development and a portfolio demo; before real traffic, switch to a hosted tile provider (MapTiler, Stadia, or Mapbox) per the OSM tile usage policy. Zones are drawn from `src/lib/zones.ts`, which mirrors `public.zones`.
