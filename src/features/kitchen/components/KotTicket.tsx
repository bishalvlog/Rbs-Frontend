import type { KotDto } from '@/api/types';
import { localDateTime, localTime } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';

/** 80 mm KOT printout: station, KOT no., table or type, waiter, time, items in large type; cancellations say VOID. */
export function KotTicket({ kot }: { kot: KotDto }) {
  return (
    <div>
      <h1>{kot.stationName}</h1>
      {kot.isCancellation && <p className="copy">*** VOID ***</p>}
      <p className="big">KOT {kot.kotNo}</p>
      <p>
        {kot.tableNo ? `Table ${kot.tableNo}` : kot.orderType} · Order #{kot.orderNo}
        <br />
        {kot.waiterName && (
          <>
            Waiter: {kot.waiterName}
            <br />
          </>
        )}
        {localDateTime(kot.createdAt)}
        {kot.estimatedReadyAt && (
          <>
            <br />
            Ready by: {localTime(kot.estimatedReadyAt)}
          </>
        )}
      </p>
      <hr />
      {kot.items.map((i) => (
        <p key={i.orderItemId} className={`big${i.isVoid ? 'void' : ''}`}>
          {formatQty(i.quantity)} x {i.name}
          {i.modifiers?.map((m, n) => (
            <span key={n} className="mod">
              + {m.name}
            </span>
          ))}
          {i.specialInstructions && (
            <>
              <br />
              &gt;&gt; {i.specialInstructions}
            </>
          )}
        </p>
      ))}
    </div>
  );
}
