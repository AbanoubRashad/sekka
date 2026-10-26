export type PromoError = "promo_invalid" | "promo_expired" | "promo_used" | "promo_min";

export type OrderError =
  | "auth"
  | "outside_zone"
  | "below_min"
  | "closed"
  | "unavailable"
  | "payment"
  | "invalid"
  | "failed"
  | PromoError;

/** apply_promo raises 22023 with a message starting with "promo code ...". */
function mapPromoError(message: string): PromoError {
  if (message.includes("expired")) return "promo_expired";
  if (message.includes("used up")) return "promo_used";
  if (message.includes("bigger order")) return "promo_min";
  return "promo_invalid";
}

/** Turns place_order's SQLSTATE codes into messages the UI can show. */
export function mapOrderError(code: string | undefined, message: string): OrderError {
  if (code === "22023" && message.startsWith("promo")) return mapPromoError(message);
  switch (code) {
    case "28000":
    case "42501":
      return "auth";
    case "0A000":
      return "payment";
    case "P0002":
      return "unavailable";
    case "P0001":
      return message.includes("minimum") ? "below_min" : "closed";
    case "22023":
      return message.includes("delivery area")
        ? "outside_zone"
        : message.includes("not available")
          ? "unavailable"
          : "invalid";
    default:
      return "failed";
  }
}
