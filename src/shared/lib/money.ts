import { dec, round2, type DecimalInput } from './decimal';

const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export const toNepaliDigits = (s: string) => s.replace(/\d/g, (d) => NEPALI_DIGITS[Number(d)]!);

/** Groups the integer part the South Asian way (1,00,000), as used on Nepali receipts. */
function group(intPart: string): string {
  if (intPart.length <= 3) return intPart;
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

export interface MoneyFormatOptions {
  nepaliDigits?: boolean;
  symbol?: boolean;
  signed?: boolean;
}

/** "Rs. 2,237.00" (en-IN grouping: Rs. 1,86,400.00) without floating point; Nepali digits when requested (NFR-USE-03). */
export function formatMoney(value: DecimalInput | null | undefined, opts: MoneyFormatOptions = {}): string {
  const v = round2(dec(value));
  const [i, f] = v.abs().toFixed(2).split('.');
  const sign = v.isNegative() ? '-' : opts.signed && v.isPositive() && !v.isZero() ? '+' : '';
  let text = `${sign}${opts.symbol === false ? '' : 'Rs. '}${group(i!)}.${f}`;
  if (opts.nepaliDigits) text = toNepaliDigits(text).replace('Rs. ', 'रु. ');
  return text;
}

/**
 * Parses user input such as "1,200.50" into a decimal string, or null when invalid. Cash counts and amounts cannot be
 * negative (OpenShiftRequestValidator, CloseShiftRequestValidator: GreaterThanOrEqualTo(0)), so a minus sign is
 * rejected unless `allowNegative` is set.
 */
export function parseMoney(input: string, opts: { allowNegative?: boolean } = {}): string | null {
  const cleaned = input.replace(/[,\s]/g, '').replace(/^(Rs\.?|रु\.?)/i, '');
  const pattern = opts.allowNegative ? /^-?\d+(\.\d{0,2})?$/ : /^\d+(\.\d{0,2})?$/;
  if (!pattern.test(cleaned)) return null;
  return dec(cleaned).toFixed(2);
}

export const formatQty = (v: DecimalInput) => dec(v).toDecimalPlaces(3).toString();
