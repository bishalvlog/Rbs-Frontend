import { describe, expect, it } from 'vitest';
import {
  bsMonthKey,
  bsMonthRange,
  bsToAdIso,
  fiscalYear,
  formatBs,
  kathmanduInputToUtc,
  localDateTime,
  localIsoDate,
  toBs,
  utcToKathmanduInput,
  validIsoDate,
} from './dates';

/** Same reference dates as Rbs.Tests/Unit/NepaliCalendarTests.cs. */
describe('Bikram Sambat conversion', () => {
  it('converts AD to BS', () => {
    expect(formatBs(toBs('2026-12-10T06:00:00Z'))).toBe('2083-08-24');
    expect(formatBs(toBs('2026-07-17T06:00:00Z'))).toBe('2083-04-01');
  });
  it('round-trips BS to AD', () => {
    expect(bsToAdIso({ year: 2083, month: 8, day: 24 })).toBe('2026-12-10');
  });
  it('uses the Kathmandu date, not UTC, near midnight', () => {
    // 2026-12-09 19:00 UTC is 00:45 on 10 December in Kathmandu.
    expect(localIsoDate('2026-12-09T19:00:00Z')).toBe('2026-12-10');
    expect(localDateTime('2026-12-09T19:00:00Z')).toBe('2026-12-10 00:45');
  });
  it('labels the fiscal year that starts on 1 Shrawan', () => {
    expect(fiscalYear('2026-07-15T06:00:00Z')).toBe('2082/83');
    expect(fiscalYear('2026-07-17T06:00:00Z')).toBe('2083/84');
  });
  it('gives the AD range and key of a BS month for the VAT register', () => {
    const r = bsMonthRange(2083, 8);
    expect(r.from <= '2026-12-10' && r.to >= '2026-12-10').toBe(true);
    expect(bsMonthKey('2026-12-10T06:00:00Z')).toBe('2083-08');
  });
});

describe('Kathmandu wall clock', () => {
  it('converts datetime-local values to UTC and back (UTC+05:45)', () => {
    expect(kathmanduInputToUtc('2026-12-10T19:00')).toBe('2026-12-10T13:15:00.000Z');
    expect(utcToKathmanduInput('2026-12-10T13:15:00Z')).toBe('2026-12-10T19:00');
  });
});

describe('validIsoDate (QA-10)', () => {
  it('accepts real YYYY-MM-DD dates', () => {
    expect(validIsoDate('2026-12-16')).toBe('2026-12-16');
  });
  it('rejects empty, malformed, impossible and out-of-calendar values instead of throwing later', () => {
    for (const v of [null, undefined, '', '2026-1-5', '2026-02-30', 'today', '1800-01-01'])
      expect(validIsoDate(v)).toBeNull();
  });
});
