import { describe, expect, it } from 'vitest';
import { checkReservation, type ReservationCheckInput } from './schemas';

const now = new Date('2026-12-16T12:00:00Z');
const ok: ReservationCheckInput = {
  isNew: true,
  hasCustomer: true,
  when: new Date('2026-12-16T14:00:00Z'),
  now,
  party: 4,
  tableCapacity: 4,
  deposit: '0',
  previousDeposit: 0,
  method: 'Cash',
  reference: '',
  notes: '',
};

describe('checkReservation (SaveReservationRequestValidator, ReservationService)', () => {
  it('accepts a valid booking', () => {
    expect(checkReservation(ok)).toEqual({});
  });

  it('refuses a new booking more than 5 minutes in the past, but not an edit', () => {
    const past = new Date(now.getTime() - 6 * 60_000);
    expect(checkReservation({ ...ok, when: past }).when).toBe('The reservation time is in the past');
    expect(checkReservation({ ...ok, when: new Date(now.getTime() - 4 * 60_000) }).when).toBeUndefined();
    expect(checkReservation({ ...ok, isNew: false, when: past }).when).toBeUndefined();
  });

  it('keeps the party within 1 to 100 and within the table', () => {
    expect(checkReservation({ ...ok, party: 0 }).party).toBe('Party size is 1 to 100');
    expect(checkReservation({ ...ok, party: 5 }).party).toMatch(/More guests than seats/);
    expect(checkReservation({ ...ok, party: 5, tableCapacity: null })).toEqual({});
  });

  it('checks the deposit amount, its reference and that it is not reduced', () => {
    expect(checkReservation({ ...ok, deposit: '-10' }).deposit).toBe('Enter an amount like 250 or 250.50');
    expect(checkReservation({ ...ok, deposit: '10.555' }).deposit).toBe('Enter an amount like 250 or 250.50');
    expect(checkReservation({ ...ok, deposit: '500', method: 'Card' }).reference).toBe(
      'Enter the card or wallet reference number',
    );
    expect(checkReservation({ ...ok, deposit: '500', method: 'Card', reference: 'TX1' })).toEqual({});
    expect(checkReservation({ ...ok, deposit: '100', previousDeposit: 500, isNew: false }).deposit).toMatch(
      /cannot be reduced/,
    );
  });

  it('limits the reference and the notes', () => {
    expect(checkReservation({ ...ok, deposit: '5', method: 'Card', reference: 'R'.repeat(51) }).reference).toBe(
      'At most 50 characters',
    );
    expect(checkReservation({ ...ok, notes: 'n'.repeat(301) }).notes).toBe('At most 300 characters');
  });
});
