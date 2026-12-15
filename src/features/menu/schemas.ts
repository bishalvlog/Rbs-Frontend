import { z } from 'zod';

/** Mirrors SaveMenuItemRequestValidator. */
export const menuItemSchema = z.object({
  categoryId: z.number({ error: 'Choose a category' }).int().positive('Choose a category'),
  code: z.string().trim().min(1, 'Enter a code').max(20).regex(/^[A-Za-z0-9-]+$/, "Code may contain letters, digits and '-'"),
  name: z.string().trim().min(1, 'Enter the name').max(150),
  description: z.string().max(500),
  price: z.number({ error: 'Enter the price' }).min(0, 'Price cannot be negative').multipleOf(0.01, 'At most 2 decimals'),
  taxId: z.string(),
  kitchenStationId: z.number({ error: 'Choose a kitchen station' }).int().positive('Choose a kitchen station'),
  isVeg: z.boolean(),
  isServiceChargeable: z.boolean(),
  isAvailable: z.boolean(),
  imageUrl: z.union([z.literal(''), z.url('Enter a full web address (https://...)').max(300)]),
  sortOrder: z.number().int().min(0),
});
export type MenuItemForm = z.infer<typeof menuItemSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100),
  parentCategoryId: z.string(),
  sortOrder: z.number().int().min(0),
  isActive: z.boolean(),
});
export type CategoryForm = z.infer<typeof categorySchema>;
