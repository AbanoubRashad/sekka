export type OrderError =
  "auth" | "outside_zone" | "below_min" | "closed" | "unavailable" | "payment" | "invalid" | "failed";

/** Turns place_order's SQLSTATE codes into messages the UI can show. */
export function mapOrderError(code: string | undefined, message: string): OrderError {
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
