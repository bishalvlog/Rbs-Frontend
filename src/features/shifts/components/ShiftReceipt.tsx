import type { ShiftReportDto } from '@/api/types';
import { formatMoney } from '@/shared/lib/money';
import { localDateTime } from '@/shared/lib/dates';

const m = (v: number | null | undefined) => formatMoney(v, { symbol: false });

/** 80 mm X or Z report (FR-STF-03, FR-STF-04). */
export function ShiftReceipt({ report }: { report: ShiftReportDto }) {
  return (
    <div>
      <h1>{report.outletName}</h1>
      <p className="center big">{report.type === 'Z' ? 'Z REPORT (SHIFT CLOSE)' : 'X REPORT (MID-SHIFT)'}</p>
      <p>
        Cashier: {report.cashierName}
        <br />
        Opened: {localDateTime(report.openedAt)}
        <br />
        {report.closedAt && (
          <>
            Closed: {localDateTime(report.closedAt)}
            <br />
          </>
        )}
        Printed: {localDateTime(report.generatedAt)}
      </p>
      <hr />
      <table>
        <tbody>
          <tr>
            <td>Bills</td>
            <td className="right">{report.billCount}</td>
          </tr>
          <tr>
            <td>Gross sales</td>
            <td className="right">{m(report.grossSales)}</td>
          </tr>
          <tr>
            <td>Discounts</td>
            <td className="right">{m(report.discountTotal)}</td>
          </tr>
          <tr>
            <td>Service charge</td>
            <td className="right">{m(report.serviceChargeTotal)}</td>
          </tr>
          <tr>
            <td>VAT</td>
            <td className="right">{m(report.vatTotal)}</td>
          </tr>
          <tr>
            <td>Net sales</td>
            <td className="right">{m(report.netSales)}</td>
          </tr>
          <tr>
            <td>Voids ({report.voidCount})</td>
            <td className="right">{m(report.voidTotal)}</td>
          </tr>
          <tr>
            <td>Refunds</td>
            <td className="right">{m(report.refundTotal)}</td>
          </tr>
          <tr>
            <td>Deposits taken</td>
            <td className="right">{m(report.depositsTaken)}</td>
          </tr>
          <tr>
            <td>Credit settled</td>
            <td className="right">{m(report.creditSettlements)}</td>
          </tr>
        </tbody>
      </table>
      <hr />
      <table>
        <thead>
          <tr>
            <th>Method</th>
            <th className="right">Expected</th>
            <th className="right">Counted</th>
            <th className="right">Diff</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Opening cash</td>
            <td className="right">{m(report.openingCash)}</td>
            <td />
            <td />
          </tr>
          {report.methods.map((l) => (
            <tr key={l.method}>
              <td>{l.method}</td>
              <td className="right">{m(l.expected)}</td>
              <td className="right">{l.counted == null ? '' : m(l.counted)}</td>
              <td className="right">{l.difference == null ? '' : m(l.difference)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
