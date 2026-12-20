import type { InvoiceDto } from '@/api/types';
import { formatMoney, formatQty } from '@/shared/lib/money';

const m = (v: number) => formatMoney(v, { symbol: false });

/**
 * 80 mm tax invoice (FR-BIL-03): outlet, PAN/VAT no., invoice no., fiscal year, BS and AD date, buyer and PAN, items,
 * subtotal, discount, service charge, taxable amount, VAT, round-off, total, payments, cashier, footer; reprints say COPY.
 */
export function InvoiceReceipt({ invoice: i }: { invoice: InvoiceDto }) {
  const copy = i.isCopy || i.printCount > 1;
  return (
    <div>
      {i.header && <p className="center">{i.header}</p>}
      <h1>{i.outletName}</h1>
      <p className="center">
        {i.outletAddress}
        {i.outletPhone && (
          <>
            <br />
            Tel: {i.outletPhone}
          </>
        )}
        {i.outletPan && (
          <>
            <br />
            PAN/VAT: {i.outletPan}
          </>
        )}
      </p>
      <p className="center big">{i.status === 'Void' ? 'VOID INVOICE' : 'TAX INVOICE'}</p>
      {copy && <p className="copy">COPY {i.printCount > 1 ? `(print ${i.printCount})` : ''}</p>}
      <p>
        Invoice: {i.invoiceNo} &nbsp; FY {i.fiscalYear}
        <br />
        Date: {i.billDateBs} BS / {i.billDateAd} AD
        <br />
        Order: #{i.orderNo}
        {i.tableNo && ` · Table ${i.tableNo}`}
        {i.buyerName && (
          <>
            <br />
            Buyer: {i.buyerName}
          </>
        )}
        {i.buyerPan && (
          <>
            <br />
            Buyer PAN: {i.buyerPan}
          </>
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th className="right">Qty</th>
            <th className="right">Rate</th>
            <th className="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {i.lines.map((l, n) => (
            <tr key={n}>
              <td>
                {l.name}
                {l.modifiers?.map((x, k) => (
                  <span key={k} className="mod">
                    + {x.name}
                    {x.price !== 0 && ` (${m(x.price)})`}
                  </span>
                ))}
                {l.discount > 0 && (
                  <>
                    <br /> less {m(l.discount)}
                  </>
                )}
              </td>
              <td className="right">{formatQty(l.quantity)}</td>
              <td className="right">{m(l.rate)}</td>
              <td className="right">{m(l.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <hr />
      <table>
        <tbody>
          <tr>
            <td>Subtotal</td>
            <td className="right">{m(i.subTotal)}</td>
          </tr>
          {i.discount > 0 && (
            <tr>
              <td>Discount</td>
              <td className="right">-{m(i.discount)}</td>
            </tr>
          )}
          <tr>
            <td>Service charge {i.serviceChargeRate}%</td>
            <td className="right">{m(i.serviceCharge)}</td>
          </tr>
          <tr>
            <td>Taxable amount</td>
            <td className="right">{m(i.taxableAmount)}</td>
          </tr>
          {i.exemptAmount > 0 && (
            <tr>
              <td>Exempt amount</td>
              <td className="right">{m(i.exemptAmount)}</td>
            </tr>
          )}
          <tr>
            <td>VAT {i.vatRate}%</td>
            <td className="right">{m(i.vatAmount)}</td>
          </tr>
          <tr>
            <td>Round off</td>
            <td className="right">{m(i.roundOff)}</td>
          </tr>
          <tr className="big">
            <td>TOTAL {i.currencyCode}</td>
            <td className="right">{m(i.grandTotal)}</td>
          </tr>
        </tbody>
      </table>
      {i.payments.length > 0 && (
        <>
          <hr />
          <table>
            <tbody>
              {i.payments.map((p, n) => (
                <tr key={n}>
                  <td>
                    {p.method}
                    {p.tendered != null && ` (tendered ${m(p.tendered)})`}
                  </td>
                  <td className="right">{m(p.amount)}</td>
                </tr>
              ))}
              {i.payments
                .filter((p) => p.change != null && p.change > 0)
                .map((p, n) => (
                  <tr key={`c${n}`}>
                    <td>Change</td>
                    <td className="right">{m(p.change!)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </>
      )}
      <hr />
      <p>Cashier: {i.cashierName}</p>
      {i.footer && <p className="center">{i.footer}</p>}
    </div>
  );
}
