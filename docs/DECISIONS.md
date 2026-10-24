# Engineering decisions

Short records of choices that shape the codebase. Newest first.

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
