import { z } from "zod";

/**
 * Shared input validation. Today this is just Philippine mobile numbers, which
 * were previously validated ad-hoc (a loose `min(7)`) in several routes/forms.
 * Keep new cross-form validators here so client and server agree.
 */

/** Strip spaces, dashes, dots and parens so "0917 123 4567" validates. */
export function normalizePhone(raw: string): string {
  return raw.replace(/[\s.\-()]/g, "");
}

/** PH mobile: 11-digit local `09XXXXXXXXX` or international `+639XXXXXXXXX`. */
export const PH_MOBILE_REGEX = /^(?:09\d{9}|\+639\d{9})$/;

export function isValidPhMobile(raw: string): boolean {
  return PH_MOBILE_REGEX.test(normalizePhone(raw));
}

const PH_MOBILE_MESSAGE = "Enter a valid PH mobile number (e.g. 09171234567)";

/** Required mobile field — normalizes then validates; stored normalized. */
export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .refine((v) => PH_MOBILE_REGEX.test(v), PH_MOBILE_MESSAGE);

/** Optional mobile field — empty/whitespace → undefined; validated when present. */
export const optionalPhoneSchema = z
  .string()
  .optional()
  .transform((v) => {
    const n = v ? normalizePhone(v) : "";
    return n.length ? n : undefined;
  })
  .refine((v) => v === undefined || PH_MOBILE_REGEX.test(v), PH_MOBILE_MESSAGE);
