import { z } from 'zod';

import { pinSchema, strongPassword } from '@/shared/lib/validation';

export { pinSchema, strongPassword };

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username').max(50),
  password: z.string().min(1, 'Enter your password'),
  rememberMe: z.boolean(),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: strongPassword, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

export const changePinSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your password'), newPin: pinSchema, confirm: z.string() })
  .refine((v) => v.newPin === v.confirm, { path: ['confirm'], message: 'PINs do not match' });
export type ChangePinForm = z.infer<typeof changePinSchema>;
