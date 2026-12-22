import { D, dec, round0, round2, type DecimalInput } from './decimal';

/**
 * Bill preview: the same steps as the backend BillCalculator (Rbs.Application/Billing/BillCalculator.cs).
 * 1. Item discounts reduce their own line (gap I5).
 * 2. The bill discount is spread pro rata over the remaining lines (gap I4).
 * 3. Service charge on the chargeable lines only.
 * 4. VAT on the VAT-able lines plus the service charge; exempt lines carry no VAT.
 * 5. Grand total rounded to the nearest rupee, half away from zero.
 * The screen always shows the API's totals once a bill exists; this is only for live previews.
 */
export interface BillLine {
  amount: DecimalInput;
  itemDiscount?: DecimalInput;
  serviceChargeable: boolean;
  vatable: boolean;
}

export interface Rates {
  serviceChargePct: DecimalInput;
  vatPct: DecimalInput;
}

export interface BillPreview {
  subTotal: D;
  itemDiscount: D;
  billDiscount: D;
  discount: D;
  net: D;
  serviceCharge: D;
  taxable: D;
  exempt: D;
  vat: D;
  roundOff: D;
  grandTotal: D;
}

const clamp = (v: D, min: D, max: D) => D.min(D.max(v, min), max);

export function previewBill(lines: BillLine[], billDiscount: DecimalInput, rates: Rates): BillPreview {
  const scPct = dec(rates.serviceChargePct);
  const vatPct = dec(rates.vatPct);
  if (scPct.isNegative() || vatPct.isNegative()) throw new RangeError('Rates cannot be negative.');
  if (lines.some((l) => dec(l.amount).isNegative())) throw new RangeError('Line amounts cannot be negative.');

  const zero = new D(0);
  const subTotal = lines.reduce((s, l) => s.plus(l.amount), zero);
  const nets = lines.map((l) => dec(l.amount).minus(clamp(dec(l.itemDiscount), zero, dec(l.amount))));
  const afterItems = nets.reduce((s, n) => s.plus(n), zero);
  const itemDiscount = subTotal.minus(afterItems);

  const billDisc = clamp(round2(billDiscount), zero, afterItems);
  const keep = afterItems.isZero() ? zero : new D(1).minus(billDisc.div(afterItems));
  const discount = itemDiscount.plus(billDisc);
  const net = subTotal.minus(discount);

  const sumNets = (pick: (l: BillLine) => boolean) => lines.reduce((s, l, i) => (pick(l) ? s.plus(nets[i]!) : s), zero);

  const serviceCharge = round2(
    sumNets((l) => l.serviceChargeable)
      .times(keep)
      .times(scPct)
      .div(100),
  );
  const vatableNet = round2(sumNets((l) => l.vatable).times(keep));
  const taxable = vatableNet.plus(serviceCharge);
  const exempt = net.minus(vatableNet);
  const vat = round2(taxable.times(vatPct).div(100));
  const exact = net.plus(serviceCharge).plus(vat);
  const grandTotal = round0(exact);

  return {
    subTotal,
    itemDiscount,
    billDiscount: billDisc,
    discount,
    net,
    serviceCharge,
    taxable,
    exempt,
    vat,
    roundOff: grandTotal.minus(exact),
    grandTotal,
  };
}

/** Resolves a percentage or flat discount against a base, applying the scheme cap (mirrors BillCalculator.DiscountValue). */
export function discountValue(
  isPercentage: boolean,
  value: DecimalInput,
  base: DecimalInput,
  cap?: DecimalInput | null,
): D {
  const v = dec(value);
  if (v.isNegative()) throw new RangeError('Discount cannot be negative.');
  let amount = isPercentage ? round2(dec(base).times(v).div(100)) : v;
  if (cap !== undefined && cap !== null) amount = D.min(amount, cap);
  return clamp(amount, new D(0), dec(base));
}

/** Change due for a cash payment (FR-PAY-03); null when the tendered amount is short. */
export function changeDue(tendered: DecimalInput, amount: DecimalInput): D | null {
  const diff = dec(tendered).minus(amount);
  return diff.isNegative() ? null : diff;
}

/** Equal split preview (gap I6): truncate to paisa, the last part takes the leftover. */
export function splitEqually(total: DecimalInput, ways: number): D[] {
  if (!Number.isInteger(ways) || ways < 1) throw new RangeError('Split at least one way.');
  const part = dec(total).times(100).div(ways).floor().div(100);
  const parts = Array.from({ length: ways }, () => part);
  parts[ways - 1] = dec(total).minus(part.times(ways - 1));
  return parts;
}
