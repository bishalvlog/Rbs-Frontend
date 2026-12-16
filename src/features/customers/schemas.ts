import { z } from 'zod';

/** Limits from SaveCustomerRequestValidator (backend Features/Customers/CustomerDtos.cs:15-25). */
export const CUSTOMER_LIMITS = { fullName: 150, phone: 20, email: 150, address: 250 } as const;

/** Mirrors SaveCustomerRequestValidator. */
export const customerSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter the name').max(CUSTOMER_LIMITS.fullName, 'At most 150 characters'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+]{7,20}$/, 'Enter a valid phone number (digits only)'),
  email: z.union([z.literal(''), z.email('Enter a valid email').max(CUSTOMER_LIMITS.email, 'At most 150 characters')]),
  panNo: z.union([z.literal(''), z.string().regex(/^\d{9}$/, 'PAN is 9 digits')]),
  address: z.string().max(CUSTOMER_LIMITS.address, 'At most 250 characters'),
  // DateOfBirth.LessThan(DateOnly.FromDateTime(DateTime.UtcNow)): the server's UTC date; ISO dates compare as text
  dateOfBirth: z
    .string()
    .refine((d) => !d || d < new Date().toISOString().slice(0, 10), 'Date of birth must be in the past'),
});
export type CustomerForm = z.infer<typeof customerSchema>;
