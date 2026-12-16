import { z } from 'zod';
import { pinSchema, strongPassword } from '@/shared/lib/validation';

const pct = z.number({ error: 'Enter a number' }).min(0, '0 to 100').max(100, '0 to 100');
const int = (min: number, max: number) =>
  z.number({ error: 'Enter a number' }).int('Whole number').min(min, `${min} to ${max}`).max(max, `${min} to ${max}`);

/** Mirrors SaveOutletSettingsRequestValidator. */
export const settingsSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter the outlet name').max(150),
    address: z.string().max(250),
    phone: z.string().max(20),
    panVatNo: z.string().max(20).regex(/^\d*$/, 'PAN/VAT number must be digits'),
    vatRate: pct,
    serviceChargeRate: pct,
    receiptHeader: z.string().max(500),
    receiptFooter: z.string().max(500),
    discountApprovalLimitPct: pct,
    reservationSlotMinutes: int(15, 720),
    noShowAfterMinutes: int(5, 240),
    loyaltyPointsPer100: z.number({ error: 'Enter a number' }).min(0).max(100, '0 to 100'),
    loyaltyPointValue: z.number({ error: 'Enter a number' }).min(0).max(1000, '0 to 1000'),
    kotAmberMinutes: int(1, 120),
    kotRedMinutes: int(1, 240),
  })
  .refine((v) => v.kotRedMinutes > v.kotAmberMinutes, {
    path: ['kotRedMinutes'],
    message: 'Red must be later than amber',
  });
export type SettingsForm = z.infer<typeof settingsSchema>;

export const outletSchema = z.object({
  name: z.string().trim().min(1, 'Enter the outlet name').max(150),
  address: z.string().max(250),
  phone: z.string().max(20),
  panVatNo: z.string().max(20).regex(/^\d*$/, 'PAN/VAT number must be digits'),
});
export type OutletForm = z.infer<typeof outletSchema>;

export const stationSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Enter a code')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may contain letters, digits, - and _ only'),
  name: z.string().trim().min(1, 'Enter the name').max(50),
  isActive: z.boolean(),
});
export type StationForm = z.infer<typeof stationSchema>;

export const printerSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100),
  address: z.union([
    z.literal(''),
    z
      .string()
      .max(100)
      .regex(/^[A-Za-z0-9.-]+(:\d{1,5})?$/, 'Use host or IP, optionally with :port'),
  ]),
  kitchenStationId: z.string(),
  paperWidthMm: z.union([z.literal(58), z.literal(80)]),
  isActive: z.boolean(),
});
export type PrinterForm = z.infer<typeof printerSchema>;

export const taxSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter the name').max(50),
    rate: pct,
    isInclusive: z.boolean(),
    effectiveFrom: z.string().min(1, 'Enter the start date'),
    effectiveTo: z.string(),
    isActive: z.boolean(),
  })
  .refine((v) => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, {
    path: ['effectiveTo'],
    message: 'End date cannot be before the start date',
  });
export type TaxForm = z.infer<typeof taxSchema>;

export const tableSchema = z.object({
  tableNo: z.string().trim().min(1, 'Enter the table number').max(10),
  area: z.string().trim().min(1, 'Enter the area').max(50),
  capacity: int(1, 50),
  sortOrder: z.number().int().min(0),
});
export type TableForm = z.infer<typeof tableSchema>;

export const discountSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter the name').max(100),
    code: z.string().max(30),
    discountType: z.enum(['Percentage', 'FlatAmount']),
    value: z.number({ error: 'Enter the value' }).positive('Must be more than zero'),
    minBillAmount: z.number({ error: 'Enter a number' }).min(0),
    maxDiscountAmount: z.number().positive('Must be more than zero').nullable(),
    validFrom: z.string().min(1, 'Enter the start'),
    validTo: z.string(),
    requiresApproval: z.boolean(),
    isActive: z.boolean(),
    allOutlets: z.boolean(),
  })
  .refine((v) => v.discountType !== 'Percentage' || v.value <= 100, {
    path: ['value'],
    message: 'A percentage cannot exceed 100',
  })
  .refine((v) => !v.validTo || v.validTo > v.validFrom, { path: ['validTo'], message: 'End must be after the start' });
export type DiscountForm = z.infer<typeof discountSchema>;

const username = z
  .string()
  .trim()
  .min(1, 'Enter a username')
  .max(50)
  .regex(/^[A-Za-z0-9._-]+$/, 'Letters, digits, dot, dash and underscore only');
const email = z.union([z.literal(''), z.email('Enter a valid email').max(150)]);

export const createUserSchema = z
  .object({
    username,
    email,
    roleId: z.number().int().positive('Choose a role'),
    staffId: z.string(),
    password: strongPassword,
    pin: z.union([z.literal(''), pinSchema]),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
export type CreateUserForm = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  email,
  roleId: z.number().int().positive('Choose a role'),
  staffId: z.string(),
  isActive: z.boolean(),
});
export type UpdateUserForm = z.infer<typeof updateUserSchema>;

export const roleSchema = z.object({
  name: z.string().trim().min(1, 'Enter the role name').max(50),
  description: z.string().max(200),
  permissions: z.array(z.string()),
});
export type RoleForm = z.infer<typeof roleSchema>;

/** Mirrors SaveNavMenuRequestValidator. */
export const navMenuSchema = z.object({
  title: z.string().trim().min(1, 'Enter the title').max(100),
  key: z
    .string()
    .trim()
    .min(1, 'Enter a key')
    .max(50)
    .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)*$/, 'Key may contain lowercase letters, digits, - and . only'),
  parentId: z.string(),
  route: z.union([z.literal(''), z.string().trim().max(200).regex(/^\//, 'The route must start with /')]),
  icon: z.string(),
  sortOrder: z.number({ error: 'Enter a number' }).int('Whole number').min(0, 'Cannot be negative'),
  isActive: z.boolean(),
  viewPermissions: z.array(z.string()),
  addPermissions: z.array(z.string()),
  editPermissions: z.array(z.string()),
  deletePermissions: z.array(z.string()),
});
export type NavMenuForm = z.infer<typeof navMenuSchema>;

export const staffSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter the name').max(150),
  designation: z.string().max(50),
  phone: z
    .string()
    .max(20)
    .regex(/^[0-9+\- ]*$/, 'Phone may contain digits, +, - and spaces'),
  joinDate: z.string(),
  isActive: z.boolean(),
});
export type StaffForm = z.infer<typeof staffSchema>;
