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
export type MenuCategoryDto = Schemas['MenuCategoryDto'];
export type MenuItemDto = Schemas['MenuItemDto'];
export type RecipeDto = Schemas['RecipeDto'];
export type OrderDto = Schemas['OrderDto'];
export type OrderItemDto = Schemas['OrderItemDto'];
export type OrderSummaryDto = Schemas['OrderSummaryDto'];
export type OrderType = Schemas['OrderType'];
export type KotDto = Schemas['KotDto'];
export type KotStatus = Schemas['KotStatus'];
export type BillDto = Schemas['BillDto'];
export type BillSummaryDto = Schemas['BillSummaryDto'];
export type BillStatus = Schemas['BillStatus'];
export type InvoiceDto = Schemas['InvoiceDto'];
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
export type OutletSettingsDto = Schemas['OutletSettingsDto'];
export type KitchenStationDto = Schemas['KitchenStationDto'];
export type PrinterDto = Schemas['PrinterDto'];
export type TaxDto = Schemas['TaxDto'];
export type UserDto = Schemas['UserDto'];
export type RoleDto = Schemas['RoleDto'];
export type PermissionDto = Schemas['PermissionDto'];

// Navigation menu (NavMenusController, GET /auth/menu): not in the generated schema yet, mirrored from NavMenuService/MenuAccessService.
/** A screen of the navigation menu; each *Permissions list holds the codes a role needs for that action (empty = no such action). */
export interface NavMenuDto {
  navMenuId: number;
  parentId: number | null;
  key: string;
  title: string;
  route: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  viewPermissions: string[];
  addPermissions: string[];
  editPermissions: string[];
  deletePermissions: string[];
}
/** A sidebar entry for the signed-in user with the actions their role allows. */
export interface UserMenuDto {
  navMenuId: number;
  key: string;
  title: string;
  route: string | null;
  icon: string | null;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  children: UserMenuDto[];
}
export type StaffDto = Schemas['StaffDto'];
export type AuditLogDto = Schemas['AuditLogDto'];
export type ErrorLogSummaryDto = Schemas['ErrorLogSummaryDto'];
export type ErrorLogDto = Schemas['ErrorLogDto'];
export type ErrorStatusRequest = Schemas['ErrorStatusRequest'];
export type ErrorType = Schemas['ErrorType'];
export type ErrorSeverity = Schemas['ErrorSeverity'];
export type ErrorStatus = Schemas['ErrorStatus'];

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
