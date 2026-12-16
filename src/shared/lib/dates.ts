import { format } from 'date-fns';
import NepaliDate from 'nepali-date-converter';

/** Restaurant time zone (NFR-CMP-02): business dates, BS dates and fiscal years are Kathmandu dates. */
export const TIME_ZONE = 'Asia/Kathmandu';

const ymd = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const hm = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false });

export const BS_MONTHS = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Asoj',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

const toDate = (d: Date | string) => (typeof d === 'string' ? new Date(d) : d);

/** Kathmandu calendar date of an instant, as "YYYY-MM-DD". */
export const localIsoDate = (d: Date | string) => ymd.format(toDate(d));

/** Kathmandu wall-clock time "HH:mm". */
export const localTime = (d: Date | string) => hm.format(toDate(d));

/** Kathmandu "YYYY-MM-DD HH:mm". */
export const localDateTime = (d: Date | string) => `${localIsoDate(d)} ${localTime(d)}`;

/** Parses "YYYY-MM-DD" as a calendar date (no time zone shift). */
export function calendarDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export interface BsDate {
  year: number;
  month: number; // 1 = Baisakh
  day: number;
}

/** BS date of an AD instant, using the Kathmandu calendar date. */
export function toBs(d: Date | string): BsDate {
  const nd = new NepaliDate(calendarDate(localIsoDate(d)));
  return { year: nd.getYear(), month: nd.getMonth() + 1, day: nd.getDate() };
}

export const formatBs = (bs: BsDate) =>
  `${bs.year}-${String(bs.month).padStart(2, '0')}-${String(bs.day).padStart(2, '0')}`;

/** AD calendar date ("YYYY-MM-DD") of a BS date. */
export function bsToAdIso(bs: BsDate): string {
  return format(new NepaliDate(bs.year, bs.month - 1, bs.day).toJsDate(), 'yyyy-MM-dd');
}

/** Fiscal year label such as "2083/84": Shrawan 1 to Ashadh end. */
export function fiscalYear(d: Date | string): string {
  const bs = toBs(d);
  const start = bs.month >= 4 ? bs.year : bs.year - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`;
}

/** AD date range of a BS month, for the "This fiscal month" preset and the VAT register. */
export function bsMonthRange(year: number, month: number): { from: string; to: string } {
  const from = new NepaliDate(year, month - 1, 1).toJsDate();
  const next = month === 12 ? new NepaliDate(year + 1, 0, 1) : new NepaliDate(year, month, 1);
  const to = new Date(next.toJsDate().getTime() - 86_400_000);
  return { from: format(from, 'yyyy-MM-dd'), to: format(to, 'yyyy-MM-dd') };
}

/** "YYYY-MM" of the BS month containing the instant, as the VAT register expects. */
export function bsMonthKey(d: Date | string): string {
  const bs = toBs(d);
  return `${bs.year}-${String(bs.month).padStart(2, '0')}`;
}

/** Minutes elapsed since an instant (KOT age, minutes seated). */
export const minutesSince = (d: Date | string, now: Date = new Date()) =>
  Math.max(0, Math.floor((now.getTime() - toDate(d).getTime()) / 60_000));

/** Kathmandu today as "YYYY-MM-DD". */
export const todayIso = () => localIsoDate(new Date());

/** "YYYY-MM-DDTHH:mm" typed in Kathmandu (UTC+05:45, no daylight saving) to a UTC ISO string. */
export const kathmanduInputToUtc = (local: string) => new Date(`${local}:00+05:45`).toISOString();

/** A UTC instant as a "YYYY-MM-DDTHH:mm" value for a datetime-local input, in Kathmandu time. */
export const utcToKathmanduInput = (d: Date | string) => `${localIsoDate(d)}T${localTime(d)}`;

/**
 * A "YYYY-MM-DD" value from a URL or an input, or null when it is empty, malformed, not a real calendar date
 * or outside the BS calendar range (toBs would throw a RangeError on it).
 */
export function validIsoDate(v: string | null | undefined): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = calendarDate(v);
  if (Number.isNaN(d.getTime()) || format(d, 'yyyy-MM-dd') !== v) return null;
  try {
    toBs(`${v}T12:00:00Z`);
  } catch {
    return null;
  }
  return v;
}
