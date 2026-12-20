import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { TableDto } from '@/api/types';
import { showProblem } from '@/shared/components/ProblemToast';
import { QuantityStepper } from '@/shared/components/QuantityStepper';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { newId } from '@/shared/lib/ids';
import { localTime } from '@/shared/lib/dates';
import { useOpenTableOrder } from '../hooks';

/** Seats guests at an available or reserved table: asks for the guest count, then POST /orders. */
export function OpenTableDialog({ table, onClose }: { table: TableDto; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const open = useOpenTableOrder();
  const reservation = table.nextReservation;
  const [guests, setGuests] = useState(reservation?.partySize ?? Math.min(2, table.capacity));
  const [useReservation, setUseReservation] = useState(!!reservation);

  const submit = async () => {
    try {
      const order = await open.mutateAsync({
        tableId: table.tableId,
        guestCount: guests,
        reservationId: useReservation ? reservation?.reservationId : null,
        clientId: newId(),
      });
      navigate(`/orders/${order.orderId}`);
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        sheet
        title={t('Seat guests at {{no}}', { no: table.tableNo })}
        description={t('{{n}} seats', { n: table.capacity })}
      >
        <div className="flex flex-col items-center gap-4 py-2">
          <span className="text-muted text-sm">{t('Guests')}</span>
          <QuantityStepper
            value={guests}
            onChange={setGuests}
            min={1}
            max={100}
            label={t('Guests')}
            className="scale-125"
          />
          {guests > table.capacity && (
            <p className="text-warning text-sm">{t('More guests than seats. Consider merging tables.')}</p>
          )}
          {reservation && (
            <label className="rounded-input bg-primary-tint text-primary-ink flex items-center gap-2 p-3 text-sm">
              <input
                type="checkbox"
                checked={useReservation}
                onChange={(e) => setUseReservation(e.target.checked)}
                className="size-5"
              />
              {t('Seat the {{time}} booking for {{name}}', {
                time: localTime(reservation.reservedFor),
                name: reservation.customerName,
              })}
            </label>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button size="lg" loading={open.isPending} onClick={() => void submit()}>
            {t('Open order')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
