import { z } from 'zod';

import { pinSchema, strongPassword } from '@/shared/lib/validation';

export { pinSchema, strongPassword };

/** LoginRequestValidator (backend Features/Auth/AuthDtos.cs:33-40). */
export const LOGIN_LIMITS = { username: 50, password: 100 } as const;

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username').max(LOGIN_LIMITS.username, 'At most 50 characters'),
  password: z.string().min(1, 'Enter your password').max(LOGIN_LIMITS.password, 'At most 100 characters'),
  rememberMe: z.boolean(),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: strongPassword,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

export const changePinSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your password'), newPin: pinSchema, confirm: z.string() })
  .refine((v) => v.newPin === v.confirm, { path: ['confirm'], message: 'PINs do not match' });
export type ChangePinForm = z.infer<typeof changePinSchema>;
