# Architecture

```mermaid
flowchart TB
  subgraph APP["Next.js app (one deploy)"]
    C["Customer website /[locale]"]
    P["/[locale]/partner"]
    K["/[locale]/courier · PWA"]
    A["/[locale]/admin"]
    D["/[locale]/demo"]
  end
  subgraph SB["Supabase"]
    AU["Auth (phone OTP, demo email accounts)"]
    PG["Postgres + PostGIS + RLS"]
    RT["Realtime: Postgres changes + Broadcast"]
    EF["Edge Functions + pg_cron"]
  end
  APP <--> SB
  EF -->|webhook| PM["Paymob"]
  EF --> OS["OSRM (routes, ETA)"]
```

## Request flow

1. `src/proxy.ts` redirects any path without a locale to `/ar/...` or `/en/...` (cookie, then `Accept-Language`, default `ar`).
2. `app/[locale]/layout.tsx` is the root layout: sets `lang`/`dir`, loads Baloo Bhaijaan 2. Every server component can read the locale with `getLocale()` (via `next/root-params`).
3. Section layouts (`partner`, `courier`, `admin`) render a `<RoleGuard>` inside `<Suspense>`. The guard reads the Supabase session from cookies and the user's role from `profiles`. Admins can open every section.
4. Data access always goes through Supabase with the user's session, so RLS applies. Writes that change money or order status go through SECURITY DEFINER functions.

## Database

- Schema: `supabase/migrations/20261019000001_schema.sql`
- RLS: `...000002_rls.sql` — guests read approved restaurants/menus/zones (for SEO); customers see their orders; partners see their restaurant's orders; couriers see assigned orders and their offers; admins see everything. Column grants stop users changing their own role or a restaurant's status.
- Order state machine: `...000003_order_state_machine.sql` — `order_transitions` lists allowed moves per role, `transition_order()` locks the row, checks ownership + rules (prep 5–90 min, cancel reason, delivery code) and writes `order_events`. `cancel_stale_orders()` runs every minute via pg_cron (3-minute accept window).

```mermaid
stateDiagram-v2
  placed --> accepted: partner (prep 5–90 min)
  placed --> cancelled: partner / customer / 3-min timeout
  accepted --> preparing: partner
  preparing --> ready: partner
  ready --> picked_up: assigned courier
  picked_up --> delivered: courier + 4-digit code
  accepted --> cancelled: partner (reason)
  preparing --> cancelled: partner (reason)
```
