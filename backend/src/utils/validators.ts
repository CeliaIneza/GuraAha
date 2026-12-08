/**
 * Shared strict validation & international phone normalization utilities.
 */

export const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const RWANDA_NID_REGEX = /^[1-3]\d{15}$/;
export const E164_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;

/**
 * Validates an email address with an explicit domain + >= 2-char TLD (rejects e.g. `test@com`).
 */
export function isValidStrictEmail(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > 254 || /\s/.test(trimmed)) return false;
  return STRICT_EMAIL_REGEX.test(trimmed);
}

/**
 * Normalizes a Rwandan or international phone number to E.164 (`+<countrycode><number>`).
 * Preserves explicit `+<countrycode>` (e.g. `+14155550199`, `+447911123456`, `+250788123456`).
 * Converts local Rwanda numbers (`0788123456` or `788123456`) to `+250788123456`.
 */
export function normalizeInternationalPhone(raw: string | undefined | null): string {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  if (!trimmed) return "";

  const compact = trimmed.replace(/[\s().-]+/g, "");

  if (compact.startsWith("+")) {
    const digits = compact.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }

  if (compact.startsWith("00")) {
    const digits = compact.slice(2).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }

  const digits = compact.replace(/\D/g, "");
  if (!digits) return "";

  // Local Rwanda number: 07XXXXXXXX
  if (digits.startsWith("07") && digits.length === 10) {
    return `+250${digits.slice(1)}`;
  }

  // Unprefixed 9-digit Rwandan mobile: 7XXXXXXXX
  if (/^7[2389]\d{7}$/.test(digits)) {
    return `+250${digits}`;
  }

  // Unprefixed Rwandan country-coded: 2507XXXXXXXX
  if (/^2507[2389]\d{7}$/.test(digits)) {
    return `+${digits}`;
  }

  // Generic local 0-prefixed digits (keep raw indicator invalid unless E.164/local RW)
  if (digits.startsWith("0")) {
    return digits;
  }

  return digits.length >= 8 ? `+${digits}` : digits;
}

/**
 * Returns true if the input normalizes to a valid E.164 international phone number (`+[1-9]\d{6,14}`),
 * or a valid local Rwandan mobile number (`+2507[2389]\d{7}`). Rejects invalid inputs like `1230`.
 */
export function isValidInternationalPhone(raw: string | undefined | null): boolean {
  const normalized = normalizeInternationalPhone(raw);
  if (!E164_PHONE_REGEX.test(normalized)) {
    return false;
  }
  // Extra strict check for Rwandan numbers to prevent e.g. +250123
  if (normalized.startsWith("+250")) {
    return /^\+2507[2389]\d{7}$/.test(normalized);
  }
  return true;
}

/**
 * Strips spaces/hyphens from National ID and checks strict 16-digit Rwanda format (`[1-3]\d{15}`).
 */
export function normalizeRwandaNationalId(raw: string | undefined | null): string {
  return String(raw || "").replace(/[\s-]+/g, "").trim();
}

export function isValidRwandaNationalId(raw: string | undefined | null): boolean {
  const cleaned = normalizeRwandaNationalId(raw);
  return RWANDA_NID_REGEX.test(cleaned);
}
