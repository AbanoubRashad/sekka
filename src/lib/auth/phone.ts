/**
 * Egyptian mobile numbers → E.164 (`+201XXXXXXXXX`), or null when it isn't one.
 * Accepts Arabic-Indic digits, spaces, dashes and the common prefixes
 * (`010…`, `+2010…`, `002010…`, `2010…`).
 */
export function normalizeEgyptianPhone(input: string): string | null {
  const ascii = input.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  let digits = ascii.replace(/[^\d]/g, "");
  if (digits.startsWith("0020")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("01")) digits = `2${digits}`;
  return /^201[0125]\d{8}$/.test(digits) ? `+${digits}` : null;
}

/** `+201001234567` → `010 0123 4567`, for showing the number back to the user. */
export function formatEgyptianPhone(e164: string): string {
  const local = e164.replace(/^\+2/, "");
  return local.length === 11 ? `${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}` : e164;
}
