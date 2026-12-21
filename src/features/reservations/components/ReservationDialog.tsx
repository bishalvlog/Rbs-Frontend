import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isProblem } from '@/api/problem';
import type { CustomerDto, PaymentMethod, ReservationDto, TableDto } from '@/api/types';
import { CustomerPicker } from '@/shared/components/CustomerPicker';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { QuantityStepper } from '@/shared/components/QuantityStepper';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { DateInput } from '@/shared/components/DateInput';
import { Input, Label, Select, Textarea } from '@/shared/components/ui/input';
import { NEEDS_REFERENCE, PAYMENT_LABELS } from '@/shared/constants/enums';
import { usePaymentMethods } from '@/shared/hooks/usePaymentMethods';
import { localIsoDate, localTime } from '@/shared/lib/dates';
import { useSaveReservation } from '../hooks';
import { checkReservation, RESERVATION_LIMITS } from '../schemas';

/** Kathmandu wall-clock date and time to a UTC ISO string (Nepal is UTC+05:45, no daylight saving). */
export const kathmanduToUtc = (date: string, time: string) => new Date(`${date}T${time}:00+05:45`).toISOString();

/** Booking form (FR-TBL-04, 05): party size, table, time, deposit and notes; the API warns about clashes inside the slot. */
export function ReservationDialog({
  reservation,
  tables,
  preset,
  onClose,
}: {
  reservation?: ReservationDto;
  tables: TableDto[];
  preset?: { date: string; time: string; tableId?: number };
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveReservation();
  const [customer, setCustomer] = useState<CustomerDto | null>(
    reservation
      ? ({
          customerId: reservation.customerId,
          fullName: reservation.customerName,
          phone: reservation.customerPhone,
          loyaltyPoints: 0,
          creditOutstanding: 0,
        } as CustomerDto)
      : null,
  );
  const [date, setDate] = useState(reservation ? localIsoDate(reservation.reservedFor) : (preset?.date ?? ''));
  const [time, setTime] = useState(reservation ? localTime(reservation.reservedFor) : (preset?.time ?? '19:00'));
  const [tableId, setTableId] = useState<string>(String(reservation?.tableId ?? preset?.tableId ?? ''));
  const [party, setParty] = useState(reservation?.partySize ?? 2);
  const [notes, setNotes] = useState(reservation?.notes ?? '');
  const [deposit, setDeposit] = useState(String(reservation?.advanceAmount ?? 0));
  const { methods: paymentMethods } = usePaymentMethods();
  const [picked, setMethod] = useState<PaymentMethod>('Cash');
  // the outlet may have switched Cash off: fall back to the first method it takes
  const method = paymentMethods.includes(picked) ? picked : paymentMethods[0]!;
  const [reference, setReference] = useState('');
  const [clash, setClash] = useState<string | null>(null);
  const depositNum = Number(deposit) || 0;
  const previousDeposit = reservation?.advanceAmount ?? 0;
  // a deposit is taken when the amount goes up (a new booking, or an edit adding to it), so ask how it was paid
  const isNewDeposit = depositNum > previousDeposit;
  const table = tables.find((x) => String(x.tableId) === tableId);
  const when = date && /^\d{2}:\d{2}$/.test(time) ? new Date(kathmanduToUtc(date, time)) : null;
  const errors = checkReservation({
    isNew: !reservation,
    hasCustomer: !!customer,
    when: when && !Number.isNaN(when.getTime()) ? when : null,
    now: new Date(),
    party,
    tableCapacity: table?.capacity ?? null,
    deposit,
    previousDeposit,
    method,
    reference: isNewDeposit ? reference : '',
    notes,
  });
  // an edit that changes nothing is not sent
  const unchanged =
    !!reservation &&
    customer?.customerId === reservation.customerId &&
    when?.getTime() === new Date(reservation.reservedFor).getTime() &&
    (tableId ? Number(tableId) : null) === (reservation.tableId ?? null) &&
    party === reservation.partySize &&
    (notes.trim() || null) === (reservation.notes ?? null) &&
    depositNum === previousDeposit;
  const valid = Object.keys(errors).length === 0 && !unchanged;

  const submit = async () => {
    if (!customer || !valid || save.isPending) return;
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
          depositMethod: isNewDeposit ? method : null,
          depositReference: (isNewDeposit && reference.trim()) || null,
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
          <div className="tablet:grid-cols-3 grid gap-3">
            <div className="space-y-1">
              <Label htmlFor="res-date">{t('Date')}</Label>
              <DateInput
                id="res-date"
                value={date}
                onChange={setDate}
                aria-invalid={!!date && !!errors.when}
                aria-describedby={date && errors.when ? 'res-when-err' : undefined}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="res-time">{t('Time')}</Label>
              <Input id="res-time" type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="res-table">{t('Table')}</Label>
              <Select id="res-table" value={tableId} onChange={(e) => setTableId(e.target.value)}>
                <option value="">{t('Assign later')}</option>
                {tables.map((x) => (
                  <option key={x.tableId} value={x.tableId}>
                    {x.tableNo} Ãƒâ€šÃ‚Â· {x.area} ({x.capacity})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">{t('Party size')}</span>
            <QuantityStepper value={party} onChange={setParty} min={1} max={100} label={t('Party size')} />
            {errors.party && (
              <span className="text-danger text-sm" role="alert">
                {t(errors.party)}
              </span>
            )}
          </div>
          {date && errors.when && (
            <p id="res-when-err" className="text-danger text-sm" role="alert">
              {t(errors.when)}
            </p>
          )}
          <div className="tablet:grid-cols-3 grid gap-3">
            <div className="space-y-1">
              <Label htmlFor="res-deposit">{t('Deposit (Rs)')}</Label>
              <Input
                id="res-deposit"
                inputMode="decimal"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                disabled={!!reservation && reservation.advanceAmount > 0}
                aria-invalid={!!errors.deposit}
              />
              {errors.deposit && <p className="text-danger text-xs">{t(errors.deposit)}</p>}
            </div>
            {isNewDeposit && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="res-method">{t('Paid by')}</Label>
                  <Select id="res-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                    {paymentMethods.map((m) => (
                      <option key={m} value={m}>
                        {t(PAYMENT_LABELS[m])}
                      </option>
                    ))}
                  </Select>
                </div>
                {NEEDS_REFERENCE.includes(method) && (
                  <div className="space-y-1">
                    <Label htmlFor="res-ref">{t('Reference no.')}</Label>
                    <Input
                      id="res-ref"
                      value={reference}
                      maxLength={RESERVATION_LIMITS.reference}
                      onChange={(e) => setReference(e.target.value)}
                      autoComplete="off"
                      aria-invalid={!!reference && !!errors.reference}
                    />
                    {reference && errors.reference && <p className="text-danger text-xs">{t(errors.reference)}</p>}
                  </div>
                )}
              </>
            )}
          </div>
          {isNewDeposit && (
            <p className="text-muted text-xs">
              {t('Taking a deposit needs your open shift; it is applied to the final bill.')}
            </p>
          )}
          <div className="space-y-1">
            <Label htmlFor="res-notes">{t('Notes')}</Label>
            <Textarea
              id="res-notes"
              value={notes}
              maxLength={RESERVATION_LIMITS.notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          {clash && (
            <p className="rounded-input bg-warning-tint text-warning p-3 text-sm" role="alert">
              {clash}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!valid} loading={save.isPending} onClick={() => void submit()}>
            {t('Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
