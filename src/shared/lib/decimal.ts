import Decimal from 'decimal.js';

/**
 * Decimal configured for money (NFR-INT-03): ROUND_HALF_UP in decimal.js rounds half away from zero,
 * the same as MidpointRounding.AwayFromZero in the .NET backend. High precision keeps pro-rata ratios exact.
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type D = InstanceType<typeof D>;
export type DecimalInput = D | string | number;

export const dec = (v: DecimalInput | null | undefined): D => new D(v ?? 0);
export const round2 = (v: DecimalInput): D => dec(v).toDecimalPlaces(2, D.ROUND_HALF_UP);
export const round0 = (v: DecimalInput): D => dec(v).toDecimalPlaces(0, D.ROUND_HALF_UP);
