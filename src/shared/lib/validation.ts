import { z } from 'zod';

/** Mirrors CredentialRules in AuthDtos.cs. */
export const strongPassword = z
  .string()
  .min(8, 'At least 8 characters')
  .max(100)
  .regex(/[A-Z]/, 'Add an upper-case letter')
  .regex(/[a-z]/, 'Add a lower-case letter')
  .regex(/\d/, 'Add a digit');

/** CredentialRules.ValidPin (backend Features/Auth/AuthDtos.cs:29-30): 4 to 6 digits. */
export const PIN_PATTERN = /^\d{4,6}$/;
export const isValidPin = (pin: string) => PIN_PATTERN.test(pin);

export const pinSchema = z.string().regex(PIN_PATTERN, 'PIN is 4 to 6 digits');

/** Optional text that the API wants as null when empty. */
export const blankToNull = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);
