import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { TableDto } from '@/api/types';
import { useCancelOrder } from '@/features/orders';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent } from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { useMergeOrders, useSetTableStatus, useTransferOrder } from '../hooks';

type Mode = 'menu' | 'transfer' | 'merge';

/** Long-press actions on a table: open, transfer, merge, clear, mark cleaned (FR-TBL-03). */
export function TableActionsDialog({
  table,
  tables,
  onClose,
}: {
  table: TableDto;
  tables: TableDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('menu');
  const transfer = useTransferOrder();
  const merge = useMergeOrders();
  const setStatus = useSetTableStatus();
  const cancelOrder = useCancelOrder(table.orderId ?? 0);
  const userId = useAuthStore((s) => s.user!.userId);
  const clearCart = useCartStore((s) => s.clear);
  const [clearing, setClearing] = useState(false);

  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      notify.success(message);
      onClose();
    } catch (e) {
      showProblem(e);
    }
  };

  const targets =
    mode === 'transfer'
      ? tables.filter((x) => x.tableId !== table.tableId && (x.status === 'Available' || x.status === 'Reserved'))
      : tables.filter((x) => x.tableId !== table.tableId && x.status === 'Occupied' && x.orderId);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" sheet title={t('Table {{no}}', { no: table.tableNo })} description={t(table.status)}>
        {mode === 'menu' ? (
          <div className="grid gap-2">
            {table.orderId && (
              <Button size="lg" onClick={() => navigate(`/orders/${table.orderId}`)}>
                {t('Open order')}
              </Button>
            )}
            {table.orderId && (
              <Button size="lg" variant="secondary" onClick={() => setMode('transfer')}>
                {t('Transfer to another table')}
              </Button>
            )}
            {table.orderId && (
              <Button size="lg" variant="secondary" onClick={() => setMode('merge')}>
                {t('Merge another table into this one')}
              </Button>
            )}
            {table.orderId && (
              <Button size="lg" variant="danger-outline" onClick={() => setClearing(true)}>
                {t('Clear table')}
              </Button>
            )}
            {table.status === 'Cleaning' && (
              <Button
                size="lg"
                variant="secondary"
                loading={setStatus.isPending}
                onClick={() =>
                  void run(
                    () => setStatus.mutateAsync({ id: table.tableId, status: 'Available' }),
                    t('Table {{no}} is available', { no: table.tableNo }),
                  )
                }
              >
                {t('Mark cleaned')}
              </Button>
            )}
            {table.status === 'Available' && (
              <Button
                size="lg"
                variant="secondary"
                loading={setStatus.isPending}
                onClick={() =>
                  void run(
                    () => setStatus.mutateAsync({ id: table.tableId, status: 'Cleaning' }),
                    t('Table {{no}} marked for cleaning', { no: table.tableNo }),
                  )
                }
              >
                {t('Mark for cleaning')}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-muted text-sm">
              {mode === 'transfer'
                ? t('Choose the table the guests are moving to.')
                : t('Choose the table whose order joins this one. That table becomes free for cleaning.')}
            </p>
            {targets.length === 0 && <p className="text-sm">{t('No suitable table right now.')}</p>}
            <div className="grid grid-cols-3 gap-2">
              {targets.map((x) => (
                <button
                  key={x.tableId}
                  type="button"
                  disabled={transfer.isPending || merge.isPending}
                  className={cn('rounded-input border-border hover:border-primary min-h-14 border p-2 text-left')}
                  onClick={() =>
                    void (mode === 'transfer'
                      ? run(
                          () => transfer.mutateAsync({ orderId: table.orderId!, tableId: x.tableId }),
                          t('Moved to table {{no}}', { no: x.tableNo }),
                        )
                      : run(
                          () => merge.mutateAsync({ target: table.orderId!, source: x.orderId! }),
                          t('Table {{no}} merged', { no: x.tableNo }),
                        ))
                  }
                >
                  <span className="block font-semibold">{x.tableNo}</span>
                  <span className="text-muted text-xs">{x.area}</span>
                </button>
              ))}
            </div>
            <Button variant="ghost" onClick={() => setMode('menu')}>
              {t('Back')}
            </Button>
          </div>
        )}
      </DialogContent>
      <ConfirmDialog
        open={clearing}
        onOpenChange={setClearing}
        title={t('Clear table {{no}}?', { no: table.tableNo })}
        description={t('Cancels the open order and frees the table. Not possible once items went to the kitchen.')}
        confirmLabel={t('Clear table')}
        danger
        onConfirm={async () => {
          try {
            await cancelOrder.mutateAsync('Table cleared');
            clearCart(userId, table.orderId!);
            notify.success(t('Table {{no}} is available', { no: table.tableNo }));
            onClose();
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </Dialog>
  );
}
