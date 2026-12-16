/** Permission codes, mirrored from Rbs.Application/Common/Permissions.cs (Perm). */
export const Perm = {
  TableView: 'table.view',
  ReservationManage: 'reservation.manage',
  MenuView: 'menu.view',
  MenuManage: 'menu.manage',
  OrderCreate: 'order.create',
  OrderVoid: 'order.void',
  KotUpdate: 'kot.update',
  BillCreate: 'bill.create',
  BillVoid: 'bill.void',
  BillRefund: 'bill.refund',
  BillPrint: 'bill.print',
  BillReprint: 'bill.reprint',
  DiscountApply: 'discount.apply',
  DiscountApprove: 'discount.approve',
  PaymentCreate: 'payment.create',
  ShiftManage: 'shift.manage',
  StaffManage: 'staff.manage',
  CustomerView: 'customer.view',
  StockView: 'stock.view',
  StockAdjust: 'stock.adjust',
  PurchaseManage: 'purchase.manage',
  ReportView: 'report.view',
  SettingsManage: 'settings.manage',
  UserManage: 'user.manage',
  RoleManage: 'role.manage',
  AuditView: 'audit.view',
  ErrorView: 'error.view',
  ErrorManage: 'error.manage',
  OutletSwitch: 'outlet.switch',
} as const;

export type PermCode = (typeof Perm)[keyof typeof Perm];

/** Actions a manager can approve on the spot with a PIN (FR-AUTH-05). */
export const OVERRIDABLE: readonly string[] = [
  Perm.OrderVoid,
  Perm.BillVoid,
  Perm.BillRefund,
  Perm.BillReprint,
  Perm.DiscountApprove,
];
