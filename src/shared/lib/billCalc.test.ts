import { describe, expect, it } from 'vitest';
import { changeDue, discountValue, previewBill, splitEqually, type BillLine } from './billCalc';

const rates = { serviceChargePct: 10, vatPct: 13 };
const line = (amount: number, over: Partial<BillLine> = {}): BillLine => ({
  amount,
  serviceChargeable: true,
  vatable: true,
  ...over,
});
const asStrings = (p: ReturnType<typeof previewBill>) =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.toFixed(2)]));

/** These cases mirror Rbs.Tests/Unit/BillCalculatorTests.cs so the preview and the invoice can never disagree. */
describe('previewBill (parity with the backend BillCalculator)', () => {
  it('matches the worked example in the design: 2000 with 200 off', () => {
    expect(asStrings(previewBill([line(2000)], 200, rates))).toEqual({
      subTotal: '2000.00',
      itemDiscount: '0.00',
      billDiscount: '200.00',
      discount: '200.00',
      net: '1800.00',
      serviceCharge: '180.00',
      taxable: '1980.00',
      exempt: '0.00',
      vat: '257.40',
      roundOff: '-0.40',
      grandTotal: '2237.00',
    });
  });

  it('spreads the bill discount pro rata before service charge on mixed lines (gap I4)', () => {
    const p = previewBill([line(1500), line(500, { serviceChargeable: false })], 200, rates);
    expect(p.serviceCharge.toFixed(2)).toBe('135.00');
    expect(p.taxable.toFixed(2)).toBe('1935.00');
    expect(p.vat.toFixed(2)).toBe('251.55');
    expect(p.roundOff.toFixed(2)).toBe('0.45');
    expect(p.grandTotal.toFixed(2)).toBe('2187.00');
  });

  it('takes item discounts off their own line first (gap I5)', () => {
    const p = previewBill([line(1000, { itemDiscount: 100 }), line(500)], 0, rates);
    expect(p.itemDiscount.toFixed(2)).toBe('100.00');
    expect(p.net.toFixed(2)).toBe('1400.00');
    expect(p.serviceCharge.toFixed(2)).toBe('140.00');
    expect(p.vat.toFixed(2)).toBe('200.20');
    expect(p.grandTotal.toFixed(2)).toBe('1740.00');
  });

  it('clamps an item discount larger than its line', () => {
    const p = previewBill([line(100, { itemDiscount: 250 })], 0, rates);
    expect(p.itemDiscount.toFixed(2)).toBe('100.00');
    expect(p.grandTotal.toFixed(2)).toBe('0.00');
  });

  it('charges no VAT on exempt lines and reports them as exempt', () => {
    const p = previewBill([line(1000), line(200, { vatable: false, serviceChargeable: false })], 0, rates);
    expect(p.exempt.toFixed(2)).toBe('200.00');
    expect(p.taxable.toFixed(2)).toBe('1100.00');
    expect(p.vat.toFixed(2)).toBe('143.00');
    expect(p.grandTotal.toFixed(2)).toBe('1443.00');
  });

  it('caps the bill discount at the amount after item discounts', () => {
    const p = previewBill([line(300)], 1000, rates);
    expect(p.billDiscount.toFixed(2)).toBe('300.00');
    expect(p.grandTotal.toFixed(2)).toBe('0.00');
  });

  it('ignores a negative bill discount', () => {
    expect(previewBill([line(300)], -50, rates).billDiscount.toFixed(2)).toBe('0.00');
  });

  it('returns zeros for an empty cart', () => {
    const p = previewBill([], 100, rates);
    expect(p.grandTotal.isZero()).toBe(true);
    expect(p.billDiscount.isZero()).toBe(true);
  });

  it('rounds half away from zero at every step (NFR-INT-03)', () => {
    // 0.5 paisa cases: 10% of 0.05 = 0.005 -> 0.01
    const p = previewBill([line(0.05)], 0, { serviceChargePct: 10, vatPct: 0 });
    expect(p.serviceCharge.toFixed(2)).toBe('0.01');
    // grand total 2.5 -> 3
    expect(
      previewBill([line(2.5, { serviceChargeable: false })], 0, { serviceChargePct: 0, vatPct: 0 }).grandTotal.toFixed(
        0,
      ),
    ).toBe('3');
  });

  it('accepts string amounts without floating point drift', () => {
    expect(previewBill([line(0.1), line(0.2)], 0, { serviceChargePct: 0, vatPct: 0 }).subTotal.toString()).toBe('0.3');
  });

  it('rejects negative rates and amounts', () => {
    expect(() => previewBill([line(100)], 0, { serviceChargePct: -1, vatPct: 13 })).toThrow(RangeError);
    expect(() => previewBill([line(100)], 0, { serviceChargePct: 10, vatPct: -13 })).toThrow(RangeError);
    expect(() => previewBill([line(-1)], 0, rates)).toThrow(RangeError);
  });
});

describe('discountValue', () => {
  it('computes a percentage of the base, rounded to paisa', () => {
    expect(discountValue(true, 12.5, 333.33).toFixed(2)).toBe('41.67');
  });
  it('uses a flat amount as is', () => {
    expect(discountValue(false, 150, 1000).toFixed(2)).toBe('150.00');
  });
  it('applies the scheme cap', () => {
    expect(discountValue(true, 50, 1000, 300).toFixed(2)).toBe('300.00');
    expect(discountValue(true, 50, 1000, null).toFixed(2)).toBe('500.00');
  });
  it('never exceeds the base', () => {
    expect(discountValue(false, 2000, 1000).toFixed(2)).toBe('1000.00');
  });
  it('rejects a negative value', () => {
    expect(() => discountValue(false, -1, 100)).toThrow(RangeError);
  });
});

describe('changeDue', () => {
  it('returns the change for cash tendered', () => {
    expect(changeDue(1000, 949)?.toFixed(2)).toBe('51.00');
    expect(changeDue(949, 949)?.toFixed(2)).toBe('0.00');
  });
  it('returns null when the cash is short', () => {
    expect(changeDue(900, 949)).toBeNull();
  });
});

describe('splitEqually (gap I6)', () => {
  it('puts the leftover paisa on the last bill', () => {
    expect(splitEqually(1000, 3).map((p) => p.toFixed(2))).toEqual(['333.33', '333.33', '333.34']);
  });
  it('returns the whole amount for one way', () => {
    expect(splitEqually(949, 1).map((p) => p.toFixed(2))).toEqual(['949.00']);
  });
  it('rejects invalid ways', () => {
    expect(() => splitEqually(100, 0)).toThrow(RangeError);
    expect(() => splitEqually(100, 1.5)).toThrow(RangeError);
  });
});
