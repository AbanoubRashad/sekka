const ZONE = "Africa/Cairo";

/** Cairo's UTC offset at `at`, like "+03:00" (Egypt uses DST in summer). */
export function cairoOffset(at = new Date()): string {
  const name = new Intl.DateTimeFormat("en", { timeZone: ZONE, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const offset = name?.replace("GMT", "");
  return offset && offset.length ? offset : "+02:00";
}

/** Midnight in Cairo for the day containing `at`, as an ISO string. */
export function startOfCairoDay(at = new Date()): string {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
  return new Date(`${day}T00:00:00${cairoOffset(at)}`).toISOString();
}

/** Whole minutes between two instants (never negative). */
export function minutesBetween(fromIso: string, to = Date.now()): number {
  return Math.max(0, Math.floor((to - new Date(fromIso).getTime()) / 60000));
}
