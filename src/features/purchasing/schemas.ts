import { z } from 'zod';

/** Mirrors SaveSupplierRequestValidator. */
export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(150),
  contactPerson: z.string().max(100),
  phone: z.string().max(20),
  email: z.union([z.literal(''), z.email('Enter a valid email').max(150)]),
  panVatNo: z.union([z.literal(''), z.string().regex(/^\d{9}$/, 'PAN/VAT must be 9 digits')]),
  address: z.string().max(250),
  isActive: z.boolean(),
  allOutlets: z.boolean(),
});
export type SupplierForm = z.infer<typeof supplierSchema>;

/** Mirrors SavePurchaseOrderRequestValidator. */
export const purchaseOrderSchema = z
  .object({
    supplierId: z.number().int().positive('Choose a supplier'),
    orderDate: z.string().min(1, 'Enter the order date'),
    expectedDate: z.string(),
    items: z
      .array(
        z.object({
          inventoryItemId: z.number().int().positive('Choose an item'),
          // PrecisionScale(18, 3): at most 3 decimals (PurchasingService.cs:51)
          quantity: z
            .number({ error: 'Enter the quantity' })
            .positive('Quantity must be more than zero')
            .refine((n) => Math.round(n * 1000) === n * 1000, 'At most 3 decimals'),
          unitCost: z
            .number({ error: 'Enter the cost' })
            .min(0, 'Cannot be negative')
            .multipleOf(0.01, 'At most 2 decimals'),
        }),
      )
      .min(1, 'Add at least one line'),
  })
  .refine((v) => !v.expectedDate || v.expectedDate >= v.orderDate, {
    path: ['expectedDate'],
    message: 'Expected date cannot be before the order date',
  })
  .refine((v) => new Set(v.items.map((i) => i.inventoryItemId)).size === v.items.length, {
    path: ['items'],
    message: 'Each item may appear once',
  });
export type PurchaseOrderForm = z.infer<typeof purchaseOrderSchema>;
