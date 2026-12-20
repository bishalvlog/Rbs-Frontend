import { describe, expect, it } from 'vitest';
import { formatMoney, formatQty, parseMoney, toNepaliDigits } from './money';

describe('formatMoney', () => {
  it('groups lakhs and crores the South Asian way', () => {
    expect(formatMoney(2237)).toBe('Rs. 2,237.00');
    expect(formatMoney(123456.5)).toBe('Rs. 1,23,456.50');
    expect(formatMoney(12345678)).toBe('Rs. 1,23,45,678.00');
  });
  it('shows signs and handles null', () => {
    expect(formatMoney(-0.4)).toBe('-Rs. 0.40');
    expect(formatMoney(0.45, { signed: true })).toBe('+Rs. 0.45');
    expect(formatMoney(null)).toBe('Rs. 0.00');
  });
  it('omits the symbol on request and writes Nepali digits', () => {
    expect(formatMoney(1500, { symbol: false })).toBe('1,500.00');
    expect(formatMoney(1500, { nepaliDigits: true })).toBe('रु. १,५००.००');
  });
});

describe('parseMoney', () => {
  it('accepts typed amounts', () => {
    expect(parseMoney('1,200.5')).toBe('1200.50');
    expect(parseMoney('Rs. 250')).toBe('250.00');
    expect(parseMoney('Rs 250')).toBe('250.00');
  });
  it('rejects junk and too many decimals', () => {
    expect(parseMoney('12.345')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
  });
  it('rejects negative amounts unless asked (cash counts cannot be negative)', () => {
    expect(parseMoney('-50')).toBeNull();
    expect(parseMoney('-0.5')).toBeNull();
    expect(parseMoney('0')).toBe('0.00');
    expect(parseMoney('-50', { allowNegative: true })).toBe('-50.00');
  });
});

it('formats quantities and digits', () => {
  expect(formatQty(1.23456)).toBe('1.235');
  expect(toNepaliDigits('2083-08-24')).toBe('२०८३-०८-२४');
});
