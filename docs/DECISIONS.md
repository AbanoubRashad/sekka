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

## Delivery code in `order_secrets` (2026-10-26)

Couriers can read their assigned order, so a code on `orders` would let them close it without meeting the customer. Column privileges would hide it but break Realtime's row checks, so the code moved to `order_secrets` (RLS on, no policies). A BEFORE INSERT trigger moves whatever `place_order` writes into it; `transition_order` compares against it; the customer reads it with `order_delivery_code`.

## Security advisor notes (2026-10-26)

- "RLS enabled, no policy" on `order_secrets` is intentional (locked table, read through an RPC).
- "SECURITY DEFINER callable by authenticated" covers our RPC API; each function checks `auth.uid()` and the caller's role/ownership itself.
- `restaurant_open_now` is callable by `anon` on purpose: open/closed is public and the restaurant page needs it.
- To do in the dashboard before launch: turn on **Leaked password protection** (Auth → Passwords).

## Automatic demo (2026-10-26)

`/demo` places a real order as the demo customer, then a Server Action plays the restaurant and a courier step by step with cookie-less Supabase clients signed in as the seeded demo accounts. It uses the same RPCs and RLS as the app, so the demo can't do anything those accounts couldn't. The demo restaurant is open 24/7.

## Option groups are saved by a server action (2026-10-31)

Owners already write `option_groups` and `options` through the "owner manages" RLS policies, so `saveOptionGroups` updates, inserts and deletes rows with the owner's own session instead of a new privileged function. It is not one transaction: if a write fails half way the editor refreshes and shows what was saved. Rows that stay keep their ids, so carts that already hold an option keep working, and `place_order` re-reads every price anyway. Check constraints (`000014`) bound names, extra prices and picks.

## Order lines keep both names (2026-10-31)

`order_items.name_snapshot` is the name the customer saw when ordering; `names_snapshot` (`000013`) adds Arabic and English so the receipt, the restaurant board and the courier card read in each viewer's language. Older lines were backfilled from today's menu names.
