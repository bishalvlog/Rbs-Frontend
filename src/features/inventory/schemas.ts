import { z } from 'zod';

const qty = (msg: string) =>
  z.number({ error: msg }).refine((n) => Number.isFinite(n) && Math.round(n * 1000) === n * 1000, 'At most 3 decimals');

/** Mirrors SaveInventoryItemRequestValidator. */
export const inventoryItemSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(150),
  unit: z.string().trim().min(1, 'Enter the unit (kg, ltr, pcs)').max(10),
  reorderLevel: qty('Enter the reorder level').pipe(z.number().min(0, 'Cannot be negative')),
  averageCost: z
    .number({ error: 'Enter the cost' })
    .min(0, 'Cannot be negative')
    .multipleOf(0.01, 'At most 2 decimals'),
  openingStock: qty('Enter the opening stock').pipe(z.number().min(0, 'Cannot be negative')),
});
export type InventoryItemForm = z.infer<typeof inventoryItemSchema>;

/** Mirrors StockAdjustmentRequestValidator: wastage is positive, an adjustment is a signed correction. */
export const adjustmentSchema = z
  .object({
    inventoryItemId: z.number().int().positive('Choose an item'),
    type: z.enum(['Adjustment', 'Wastage']),
    quantity: qty('Enter the quantity').refine((n) => n !== 0, 'Quantity cannot be zero'),
    reason: z.string().trim().min(1, 'Enter a reason').max(200),
  })
  .refine((v) => v.type !== 'Wastage' || v.quantity > 0, {
    path: ['quantity'],
    message: 'Enter the wasted quantity as a positive number',
  });
export type AdjustmentForm = z.infer<typeof adjustmentSchema>;
