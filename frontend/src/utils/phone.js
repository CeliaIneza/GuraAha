import { normalizeInternationalPhone } from './validators';

/**
 * Normalizes a Rwandan or international phone number to E.164 format (+<countrycode>...).
 * Preserves explicit +countrycode (e.g. +14155550199, +447911123456, +250788123456)
 * and converts Rwandan local 07XXXXXXXX to +2507XXXXXXXX.
 */
export function normalizePhone(raw) {
  if (!raw) return raw;
  return normalizeInternationalPhone(raw) || raw;
}

export function formatPhoneDisplay(phone) {
  if (!phone) return '';
  const e164 = normalizePhone(phone);
  if (e164.startsWith('+250') && e164.length === 13) {
    return `${e164.slice(0, 4)} ${e164.slice(4, 7)} ${e164.slice(7, 10)} ${e164.slice(10)}`;
  }
  return e164;
}
