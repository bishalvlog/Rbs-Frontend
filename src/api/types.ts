import type { components } from './schema';

/** DTO types generated from the API's Swagger file (npm run api:types). */
export type Schemas = components['schemas'];

export type MeDto = Schemas['MeDto'];
export type LoginResponse = Schemas['LoginResponse'];
export type PinUserDto = Schemas['PinUserDto'];
export type OverrideTokenDto = Schemas['OverrideTokenDto'];
export type TableDto = Schemas['TableDto'];
export type TableStatus = Schemas['TableStatus'];
export type ReservationDto = Schemas['ReservationDto'];
/**
 * Add-ons (modifiers) and prep times. Hand-written until the backend ships them and `npm run api:types` is rerun;
 * optional here so an older API (no fields yet) still works. Contract: GET /menu/categories items carry
 * `prepMinutes` and `modifierGroups`; order items carry `modifiers` and `modifiersTotal` (per unit, `unitPrice` is
 * the base price); KOTs carry `estimatedReadyAt` (UTC) and their items `prepMinutes` and `modifiers`.
 */
export interface MenuModifierOptionDto {
  modifierId: number;
  name: string;
  price: number;
}
export interface MenuModifierGroupDto {
  modifierGroupId: number;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: MenuModifierOptionDto[];
}
/** An add-on chosen on an order line (price is per unit). */
export interface OrderItemModifierDto {
  modifierId: number;
  name: string;
  price: number;
}
export type MenuItemDto = Schemas['MenuItemDto'] & {
  prepMinutes?: number | null;
  /** Every linked group, inactive ones included (the item editor's checkboxes). */
  modifierGroupIds?: number[];
  /** Active groups and options only (the POS customise dialog). */
  modifierGroups?: MenuModifierGroupDto[];
};
export type MenuCategoryDto = Omit<Schemas['MenuCategoryDto'], 'items'> & { items: MenuItemDto[] };
export type RecipeDto = Schemas['RecipeDto'];
export type OrderItemDto = Schemas['OrderItemDto'] & {
  modifiers?: OrderItemModifierDto[];
  /** Per-unit add-on total; `lineTotal` = (unitPrice + modifiersTotal) x quantity. */
  modifiersTotal?: number;
};
export type OrderDto = Omit<Schemas['OrderDto'], 'items'> & { items: OrderItemDto[] };
export type OrderSummaryDto = Schemas['OrderSummaryDto'];
export type OrderType = Schemas['OrderType'];
export type KotItemDto = Schemas['KotItemDto'] & {
  prepMinutes?: number | null;
  modifiers?: { name: string }[];
};
export type KotDto = Omit<Schemas['KotDto'], 'items'> & {
  /** When the kitchen should have the ticket ready (UTC ISO), from the items' prep minutes; null when unknown and on cancellations. */
  estimatedReadyAt?: string | null;
  items: KotItemDto[];
};
export type KotStatus = Schemas['KotStatus'];
/** `unitPrice` already includes the add-ons; `modifiers` are listed for display only. */
export type BillItemDto = Schemas['BillItemDto'] & { modifiers?: OrderItemModifierDto[] };
export type BillDto = Omit<Schemas['BillDto'], 'items'> & { items: BillItemDto[] };
export type BillSummaryDto = Schemas['BillSummaryDto'];
export type BillStatus = Schemas['BillStatus'];
/** `rate` already includes the add-ons; `modifiers` are printed indented for information, never added again. */
export type InvoiceLineDto = Schemas['InvoiceLineDto'] & { modifiers?: { name: string; price: number }[] };
export type InvoiceDto = Omit<Schemas['InvoiceDto'], 'lines'> & { lines: InvoiceLineDto[] };
export type PaymentMethod = Schemas['PaymentMethod'];
export type DiscountDto = Schemas['DiscountDto'];
export type DiscountType = Schemas['DiscountType'];
export type ShiftDto = Schemas['ShiftDto'];
export type ShiftReportDto = Schemas['ShiftReportDto'];
export type CustomerDto = Schemas['CustomerDto'];
export type CustomerHistoryDto = Schemas['CustomerHistoryDto'];
export type InventoryItemDto = Schemas['InventoryItemDto'];
export type StockTransactionDto = Schemas['StockTransactionDto'];
export type StockTxnType = Schemas['StockTxnType'];
export type SupplierDto = Schemas['SupplierDto'];
export type PurchaseOrderDto = Schemas['PurchaseOrderDto'];
export type PurchaseOrderStatus = Schemas['PurchaseOrderStatus'];
export type ReportResult = Schemas['ReportResult'];
export type DashboardSummaryDto = Schemas['DashboardSummaryDto'];
/** Calendar the outlet shows and takes dates in (Settings > General). Stored dates are always AD. */
export type CalendarSystemCode = 'BS' | 'AD';
// calendarSystem is newer than the generated schema; optional so an older API build still works.
// paymentMethods and paymentQrUrl likewise (Settings > General > Payment methods).
export type OutletSettingsDto = Schemas['OutletSettingsDto'] & {
  calendarSystem?: CalendarSystemCode;
  paymentMethods?: PaymentMethod[];
  paymentQrUrl?: string | null;
};
export type KitchenStationDto = Schemas['KitchenStationDto'];
export type PrinterDto = Schemas['PrinterDto'];
export type TaxDto = Schemas['TaxDto'];
export type UserDto = Schemas['UserDto'];
export type RoleDto = Schemas['RoleDto'];
export type PermissionDto = Schemas['PermissionDto'];
export type StaffDto = Schemas['StaffDto'];
export type AuditLogDto = Schemas['AuditLogDto'];

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
