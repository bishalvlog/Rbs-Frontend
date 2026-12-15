import { z } from 'zod';

/** Mirrors SaveCustomerRequestValidator. */
export const customerSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter the name').max(150),
  phone: z.string().trim().regex(/^[0-9+]{7,20}$/, 'Enter a valid phone number (digits only)'),
  email: z.union([z.literal(''), z.email('Enter a valid email')]),
  panNo: z.union([z.literal(''), z.string().regex(/^\d{9}$/, 'PAN is 9 digits')]),
  address: z.string().max(300),
  dateOfBirth: z.string(),
});
export type CustomerForm = z.infer<typeof customerSchema>;
