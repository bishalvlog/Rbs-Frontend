import { z } from 'zod';

/** Mirrors SaveMenuItemRequestValidator. */
export const menuItemSchema = z.object({
  categoryId: z.number({ error: 'Choose a category' }).int().positive('Choose a category'),
  code: z
    .string()
    .trim()
    .min(1, 'Enter a code')
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, "Code may contain letters, digits and '-'"),
  name: z.string().trim().min(1, 'Enter the name').max(150),
  description: z.string().max(500),
  price: z
    .number({ error: 'Enter the price' })
    .min(0, 'Price cannot be negative')
    .multipleOf(0.01, 'At most 2 decimals'),
  taxId: z.string(),
  kitchenStationId: z.number({ error: 'Choose a kitchen station' }).int().positive('Choose a kitchen station'),
  isVeg: z.boolean(),
  isServiceChargeable: z.boolean(),
  isAvailable: z.boolean(),
  imageUrl: z.union([z.literal(''), z.url('Enter a full web address (https://...)').max(300)]),
  sortOrder: z.number().int().min(0),
  prepMinutes: z
    .number({ error: 'Enter whole minutes' })
    .int('Enter whole minutes')
    .min(0, 'Prep time must be 0 to 240 minutes')
    .max(240, 'Prep time must be 0 to 240 minutes')
    .nullable(),
  modifierGroupIds: z.array(z.number().int().positive()),
});
export type MenuItemForm = z.infer<typeof menuItemSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100),
  parentCategoryId: z.string(),
  sortOrder: z.number().int().min(0),
  isActive: z.boolean(),
});
export type CategoryForm = z.infer<typeof categorySchema>;

/** Mirrors the add-on group validator: name up to 60 characters, max >= 1 and >= min, at most 50 options. */
export const modifierGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter the name').max(60),
    minSelect: z.number({ error: 'Enter a number' }).int().min(0, 'Cannot be negative').max(50),
    maxSelect: z.number({ error: 'Enter a number' }).int().min(1, 'Must be at least 1').max(50),
    sortOrder: z.number({ error: 'Enter a number' }).int().min(0),
    isActive: z.boolean(),
    options: z
      .array(
        z.object({
          modifierId: z.number().nullable(),
          name: z.string().trim().min(1, 'Enter the name').max(60),
          price: z
            .number({ error: 'Enter the price' })
            .min(0, 'Price cannot be negative')
            .multipleOf(0.01, 'At most 2 decimals'),
          isActive: z.boolean(),
        }),
      )
      .min(1, 'Add at least one option')
      .max(50),
  })
  .refine((v) => v.minSelect <= v.maxSelect, { path: ['minSelect'], message: 'Minimum cannot be more than maximum' })
  .refine((v) => !v.isActive || v.options.some((o) => o.isActive), {
    path: ['options'],
    message: 'An active group needs at least one active option',
  })
  .refine((v) => !v.isActive || v.minSelect <= v.options.filter((o) => o.isActive).length, {
    path: ['minSelect'],
    message: 'Minimum cannot be more than the active options',
  });
export type ModifierGroupForm = z.infer<typeof modifierGroupSchema>;
