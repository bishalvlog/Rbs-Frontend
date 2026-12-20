import { describe, expect, it } from 'vitest';
import { addDaysIso, adIsoToBs, bsDaysInMonth, formatBs, parseAdInput, parseBsInput } from './dates';

describe('BS / AD date picker helpers', () => {
  it('converts an AD calendar date to BS', () => {
    expect(formatBs(adIsoToBs('2026-12-10'))).toBe('2083-08-24');
  });
  it('counts the days of a BS month so the grid ends on the right day', () => {
    for (let m = 1; m <= 12; m++) {
      const days = bsDaysInMonth(2083, m);
      expect(days).toBeGreaterThanOrEqual(29);
      expect(days).toBeLessThanOrEqual(32);
    }
  });
  it('parses typed BS dates and refuses days the month does not have', () => {
    expect(parseBsInput('2083-08-24')).toBe('2026-12-10');
    expect(parseBsInput('2083/8/24')).toBe('2026-12-10');
    expect(parseBsInput(`2083-08-${bsDaysInMonth(2083, 8) + 1}`)).toBeNull();
    expect(parseBsInput('1999-01-01')).toBeNull();
    expect(parseBsInput('hello')).toBeNull();
  });
  it('parses typed AD dates and refuses impossible ones', () => {
    expect(parseAdInput('2026/12/1')).toBe('2026-12-01');
    expect(parseAdInput('2026-02-30')).toBeNull();
  });
  it('adds days across month ends', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });
});
