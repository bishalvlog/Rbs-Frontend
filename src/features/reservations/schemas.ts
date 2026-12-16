import type { PaymentMethod } from '@/api/types';
import { NEEDS_REFERENCE } from '@/shared/constants/enums';
import { dec } from '@/shared/lib/decimal';

/**
 * Limits from SaveReservationRequestValidator (backend Features/Tables/TableDtos.cs:40-52) and the checks in
 * ReservationService.ValidateAsync / UpdateAsync (Features/Tables/ReservationService.cs).
 */
export const RESERVATION_LIMITS = {
  partyMin: 1,
  partyMax: 100,
  notes: 300,
  reference: 50,
  pastGraceMinutes: 5,
} as const;

const MONEY = /^\d+(\.\d{1,2})?$/;

export interface ReservationCheckInput {
  isNew: boolean;
  hasCustomer: boolean;
  /** Kathmandu date and time as typed; `when` is the UTC instant (null when the date or time is incomplete). */
  when: Date | null;
  now: Date;
  party: number;
  /** Seats at the chosen table, if any. */
  tableCapacity: number | null;
  deposit: string;
  /** The deposit already taken (edits); it cannot be reduced here. */
  previousDeposit: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

export type ReservationErrors = Partial<
  Record<'when' | 'party' | 'deposit' | 'reference' | 'notes' | 'customer', string>
>;

/** Everything the server would reject that the browser can know; clashes with other bookings are left to the server. */
export function checkReservation(r: ReservationCheckInput): ReservationErrors {
  const e: ReservationErrors = {};
  if (!r.hasCustomer) e.customer = 'Choose a customer';
  if (!r.when) e.when = 'Enter the date and time';
  else if (r.isNew && r.when.getTime() < r.now.getTime() - RESERVATION_LIMITS.pastGraceMinutes * 60_000)
    e.when = 'The reservation time is in the past';
  if (!Number.isInteger(r.party) || r.party < RESERVATION_LIMITS.partyMin || r.party > RESERVATION_LIMITS.partyMax)
    e.party = 'Party size is 1 to 100';
  else if (r.tableCapacity != null && r.party > r.tableCapacity)
    e.party = 'More guests than seats at this table. Choose a bigger table or assign later.';
  const deposit = r.deposit.trim() || '0';
  if (!MONEY.test(deposit)) e.deposit = 'Enter an amount like 250 or 250.50';
  else if (dec(deposit).lt(r.previousDeposit))
    e.deposit = 'A deposit cannot be reduced here. Cancel with a refund instead.';
  else if (dec(deposit).gt(r.previousDeposit)) {
    if (NEEDS_REFERENCE.includes(r.method) && !r.reference.trim())
      e.reference = 'Enter the card or wallet reference number';
  }
  if (r.reference.trim().length > RESERVATION_LIMITS.reference) e.reference = 'At most 50 characters';
  if (r.notes.length > RESERVATION_LIMITS.notes) e.notes = 'At most 300 characters';
  return e;
}
