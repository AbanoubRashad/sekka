import "server-only";

/** Public demo accounts from the seed (see supabase/seed.sql). Not secret: they are shown on the sign-in page. */
export const DEMO_PASSWORD = "sekka-demo-2026";

export const DEMO_ACCOUNTS = {
  customer: "customer@sekka.demo",
  partner: "partner@sekka.demo",
  courier: "courier01@sekka.demo",
  admin: "admin@sekka.demo",
} as const;

/** Couriers the automatic demo may use, in order of preference (courier01 stays free for manual testing). */
export const DEMO_COURIERS = [
  "courier12@sekka.demo",
  "courier11@sekka.demo",
  "courier10@sekka.demo",
  "courier09@sekka.demo",
  "courier08@sekka.demo",
  "courier07@sekka.demo",
  "courier06@sekka.demo",
  "courier05@sekka.demo",
  "courier04@sekka.demo",
  "courier03@sekka.demo",
  "courier02@sekka.demo",
  "courier01@sekka.demo",
] as const;

/** The restaurant the automatic demo orders from (open 24/7, owned by partner@). */
export const DEMO_RESTAURANT_SLUG = "koshary-beit-el-omda";
