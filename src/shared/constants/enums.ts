import type {
  BillStatus,
  KotStatus,
  OrderType,
  PaymentMethod,
  PurchaseOrderStatus,
  StockTxnType,
  TableStatus,
} from '@/api/types';
import type { Schemas } from '@/api/types';

/** Enums mirrored from Rbs.Domain/Enums (the API sends their names). */
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'ESewa', 'Khalti', 'FonepayQr', 'Credit'];

/**
 * Methods an admin can switch on in Settings > General > Payment methods. To offer another one later (eSewa, Khalti,
 * card, credit) add it here: the API already accepts every method in PAYMENT_METHODS.
 */
export const SELECTABLE_PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'FonepayQr'];

/** What a new outlet takes, and what the tills offer until the outlet settings have loaded. */
export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'FonepayQr'];

/** Names shown to staff for each method (pass through t()). */
export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  Cash: 'Cash',
  Card: 'Card',
  ESewa: 'eSewa',
  Khalti: 'Khalti',
  FonepayQr: 'QR',
  Credit: 'Credit',
  Advance: 'Deposit',
};
export const ORDER_TYPES: OrderType[] = ['DineIn', 'Takeaway', 'Delivery'];
export const TABLE_STATUSES: TableStatus[] = ['Available', 'Occupied', 'Reserved', 'Cleaning'];
export const KOT_COLUMNS: KotStatus[] = ['New', 'Preparing', 'Ready'];
export const BILL_STATUSES: BillStatus[] = ['Unpaid', 'PartiallyPaid', 'Paid', 'Void', 'Refunded'];
export const PO_STATUSES: PurchaseOrderStatus[] = ['Draft', 'Ordered', 'PartiallyReceived', 'Received', 'Cancelled'];
export const ADJUSTMENT_TYPES: StockTxnType[] = ['Adjustment', 'Wastage'];

/** Methods that need a gateway or approval reference (NFR-SEC-05: no card numbers, only references). */
// QR is not here: the server makes its reference (QR-yyMMdd-HHmmss-nnnn) so the cashier types nothing.
export const NEEDS_REFERENCE: PaymentMethod[] = ['Card', 'ESewa', 'Khalti'];

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'primary';

type AnyStatus =
  | Schemas['OrderStatus']
  | Schemas['OrderItemStatus']
  | KotStatus
  | BillStatus
  | Schemas['PaymentStatus']
  | PurchaseOrderStatus
  | Schemas['ReservationStatus']
  | Schemas['ShiftStatus']
  | TableStatus;

/** Tone for every backend status value; StatusBadge always shows the text too (colour is never the only cue). */
export const STATUS_TONE: Record<AnyStatus, Tone> = {
  Open: 'info',
  Billed: 'warning',
  Closed: 'neutral',
  Cancelled: 'neutral',
  Pending: 'warning',
  Sent: 'info',
  Ready: 'success',
  Served: 'info',
  Void: 'danger',
  New: 'neutral',
  Preparing: 'warning',
  Unpaid: 'warning',
  PartiallyPaid: 'warning',
  Paid: 'success',
  Refunded: 'danger',
  Success: 'success',
  Failed: 'danger',
  Draft: 'neutral',
  Ordered: 'info',
  PartiallyReceived: 'warning',
  Received: 'success',
  Booked: 'info',
  Seated: 'success',
  NoShow: 'danger',
  Available: 'success',
  Occupied: 'warning',
  Reserved: 'info',
  Cleaning: 'neutral',
};
