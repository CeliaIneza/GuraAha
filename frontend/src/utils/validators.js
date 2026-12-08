export const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const RWANDA_NID_REGEX = /^[1-3]\d{15}$/;
export const E164_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;

export function isValidStrictEmail(raw) {
  if (!raw) return false;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > 254 || /\s/.test(trimmed)) return false;
  return STRICT_EMAIL_REGEX.test(trimmed);
}

export function normalizeInternationalPhone(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  const compact = trimmed.replace(/[\s().-]+/g, '');

  if (compact.startsWith('+')) {
    const digits = compact.slice(1).replace(/\D/g, '');
    return digits ? `+${digits}` : '';
  }

  if (compact.startsWith('00')) {
    const digits = compact.slice(2).replace(/\D/g, '');
    return digits ? `+${digits}` : '';
  }

  const digits = compact.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('07') && digits.length === 10) {
    return `+250${digits.slice(1)}`;
  }

  if (/^7[2389]\d{7}$/.test(digits)) {
    return `+250${digits}`;
  }

  if (/^2507[2389]\d{7}$/.test(digits)) {
    return `+${digits}`;
  }

  if (digits.startsWith('0')) {
    return digits;
  }

  return digits.length >= 8 ? `+${digits}` : digits;
}

export function isValidInternationalPhone(raw) {
  const normalized = normalizeInternationalPhone(raw);
  if (!E164_PHONE_REGEX.test(normalized)) {
    return false;
  }
  if (normalized.startsWith('+250')) {
    return /^\+2507[2389]\d{7}$/.test(normalized);
  }
  return true;
}

export function normalizeRwandaNationalId(raw) {
  return String(raw || '').replace(/[\s-]+/g, '').trim();
}

export function isValidRwandaNationalId(raw) {
  const cleaned = normalizeRwandaNationalId(raw);
  return RWANDA_NID_REGEX.test(cleaned);
}
