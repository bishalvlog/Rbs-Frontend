import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isProblem } from '@/api/problem';
import type { CustomerDto, PaymentMethod, ReservationDto, TableDto } from '@/api/types';
import { CustomerPicker } from '@/shared/components/CustomerPicker';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { QuantityStepper } from '@/shared/components/QuantityStepper';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/shared/components/ui/input';
import { NEEDS_REFERENCE } from '@/shared/constants/enums';
import { localIsoDate, localTime } from '@/shared/lib/dates';
import { useSaveReservation } from '../hooks';

/** Kathmandu wall-clock date and time to a UTC ISO string (Nepal is UTC+05:45, no daylight saving). */
export const kathmanduToUtc = (date: string, time: string) => new Date(`${date}T${time}:00+05:45`).toISOString();

/** Booking form (FR-TBL-04, 05): party size, table, time, deposit and notes; the API warns about clashes inside the slot. */
export function ReservationDialog({ reservation, tables, preset, onClose }: {
  reservation?: ReservationDto;
  tables: TableDto[];
  preset?: { date: string; time: string; tableId?: number };
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveReservation();
  const [customer, setCustomer] = useState<CustomerDto | null>(
    reservation ? ({ customerId: reservation.customerId, fullName: reservation.customerName, phone: reservation.customerPhone, loyaltyPoints: 0, creditOutstanding: 0 } as CustomerDto) : null,
  );
  const [date, setDate] = useState(reservation ? localIsoDate(reservation.reservedFor) : (preset?.date ?? ''));
  const [time, setTime] = useState(reservation ? localTime(reservation.reservedFor) : (preset?.time ?? '19:00'));
  const [tableId, setTableId] = useState<string>(String(reservation?.tableId ?? preset?.tableId ?? ''));
  const [party, setParty] = useState(reservation?.partySize ?? 2);
  const [notes, setNotes] = useState(reservation?.notes ?? '');
  const [deposit, setDeposit] = useState(String(reservation?.advanceAmount ?? 0));
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');
  const [clash, setClash] = useState<string | null>(null);
  const depositNum = Number(deposit) || 0;
  const isNewDeposit = !reservation && depositNum > 0;
  const table = tables.find((x) => String(x.tableId) === tableId);
  const valid = !!customer && !!date && /^\d{2}:\d{2}$/.test(time) && party > 0 && depositNum >= 0 && (!isNewDeposit || !NEEDS_REFERENCE.includes(method) || reference.trim());

  const submit = async () => {
    if (!customer) return;
    setClash(null);
    try {
      await save.mutateAsync({
        id: reservation?.reservationId,
        body: {
          customerId: customer.customerId,
          tableId: tableId ? Number(tableId) : null,
          reservedFor: kathmanduToUtc(date, time),
          partySize: party,
          notes: notes.trim() || null,
          advanceAmount: depositNum,
          depositMethod: depositNum > 0 ? method : null,
          depositReference: reference.trim() || null,
        },
      });
      notify.success(t('Reservation saved'));
      onClose();
    } catch (e) {
      if (isProblem(e) && e.status === 409) setClash(e.detail ?? e.title);
      else showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={reservation ? t('Edit reservation') : t('New reservation')}>
        <div className="space-y-4">
          <CustomerPicker value={customer} onChange={setCustomer} />
          <div className="grid gap-3 tablet:grid-cols-3">
            <div className="space-y-1"><Label htmlFor="res-date">{t('Date')}</Label><Input id="res-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="res-time">{t('Time')}</Label><Input id="res-time" type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} /></div>
            <div className="space-y-1">
              <Label htmlFor="res-table">{t('Table')}</Label>
              <Select id="res-table" value={tableId} onChange={(e) => setTableId(e.target.value)}>
                <option value="">{t('Assign later')}</option>
                {tables.map((x) => <option key={x.tableId} value={x.tableId}>{x.tableNo} · {x.area} ({x.capacity})</option>)}
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">{t('Party size')}</span>
            <QuantityStepper value={party} onChange={setParty} min={1} max={100} label={t('Party size')} />
            {table && party > table.capacity && <span className="text-sm text-amber-700">{t('More guests than seats at {{no}}', { no: table.tableNo })}</span>}
          </div>
          <div className="grid gap-3 tablet:grid-cols-3">
            <div className="space-y-1"><Label htmlFor="res-deposit">{t('Deposit (Rs)')}</Label><Input id="res-deposit" inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} disabled={!!reservation && reservation.advanceAmount > 0} /></div>
            {isNewDeposit && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="res-method">{t('Paid by')}</Label>
                  <Select id="res-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                    {(['Cash', 'Card', 'ESewa', 'Khalti', 'FonepayQr'] as PaymentMethod[]).map((m) => <option key={m} value={m}>{t(m)}</option>)}
                  </Select>
                </div>
                {NEEDS_REFERENCE.includes(method) && <div className="space-y-1"><Label htmlFor="res-ref">{t('Reference no.')}</Label><Input id="res-ref" value={reference} onChange={(e) => setReference(e.target.value)} /></div>}
              </>
            )}
          </div>
          {isNewDeposit && <p className="text-xs text-muted">{t('Taking a deposit needs your open shift; it is applied to the final bill.')}</p>}
          <div className="space-y-1"><Label htmlFor="res-notes">{t('Notes')}</Label><Textarea id="res-notes" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} /></div>
          {clash && <p className="rounded-[6px] bg-amber-50 p-3 text-sm text-amber-900" role="alert">{clash}</p>}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!valid} loading={save.isPending} onClick={() => void submit()}>{t('Save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
