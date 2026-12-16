import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { PaymentMethod, ShiftDto, ShiftReportDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { presetRange } from '@/shared/components/DateRangePicker';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { NumericKeypad } from '@/shared/components/NumericKeypad';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label } from '@/shared/components/ui/input';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { dec } from '@/shared/lib/decimal';
import { localDateTime } from '@/shared/lib/dates';
import { safeNext } from '@/shared/lib/redirect';
import { parseMoney } from '@/shared/lib/money';
import { usePrintStore } from '@/stores/printStore';
import { shiftsApi } from '../api';
import { ShiftReceipt } from '../components/ShiftReceipt';
import { useCloseShift, useCurrentShift, useOpenShift, useShiftReport, useShifts } from '../hooks';

/** Open and close a cash shift, X and Z reports (FR-STF-02 to FR-STF-04). */
export function Component() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const current = useCurrentShift();
  const range = presetRange('last7');
  const history = useShifts(range.from, range.to);
  const print = usePrintStore((s) => s.print);
  // held here, not in the open-shift panel: closing makes the current shift null and unmounts the panel,
  // and the dialog must stay to show the counted/expected summary (QA-8)
  const [closing, setClosing] = useState<ShiftDto | null>(null);

  const printReport = async (shiftId: number, type: 'X' | 'Z') => {
    try {
      const report = await shiftsApi.report(shiftId, type);
      print(`${type} report`, <ShiftReceipt report={report} />);
    } catch (e) {
      showProblem(e);
    }
  };

  if (current.isLoading) return <LoadingState />;
  const next = safeNext(params.get('next'));
  // never offer "Open shift" when we could not tell whether one is open: it would invite a duplicate shift
  const currentFailed = !!current.error && current.data === undefined;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Shift')}
        description={t('Open a shift before taking payments; close it with a cash count at the end of the day.')}
      />
      {currentFailed ? (
        <Card>
          <ErrorState problem={current.error} onRetry={() => void current.refetch()} />
        </Card>
      ) : current.data ? (
        <OpenShiftPanel shift={current.data} onPrint={printReport} onClose={() => setClosing(current.data ?? null)} />
      ) : (
        <OpenShiftForm onOpened={() => next && navigate(next)} />
      )}
      {closing && <CloseShiftDialog shift={closing} onClose={() => setClosing(null)} />}
      <Card>
        <CardHeader title={t('Recent shifts')} />
        <DataTable<ShiftDto>
          data={history.data}
          loading={history.isLoading}
          error={history.error}
          csvName="shifts"
          columns={[
            { header: t('Cashier'), accessorKey: 'cashierName' },
            {
              header: t('Opened'),
              accessorKey: 'openedAt',
              cell: (c) => <DualDate value={c.row.original.openedAt} withTime />,
            },
            {
              header: t('Closed'),
              accessorKey: 'closedAt',
              cell: (c) => <DualDate value={c.row.original.closedAt} withTime />,
            },
            {
              header: t('Opening cash'),
              accessorKey: 'openingCash',
              cell: (c) => <Money value={c.row.original.openingCash} />,
            },
            {
              header: t('Expected cash'),
              accessorKey: 'expectedCash',
              cell: (c) => <Money value={c.row.original.expectedCash} />,
            },
            {
              header: t('Counted cash'),
              accessorKey: 'closingCash',
              cell: (c) => (c.row.original.closingCash == null ? '—' : <Money value={c.row.original.closingCash} />),
            },
            {
              header: t('Difference'),
              accessorKey: 'cashDifference',
              cell: (c) =>
                c.row.original.cashDifference == null ? (
                  '—'
                ) : (
                  <Money
                    value={c.row.original.cashDifference}
                    signed
                    className={dec(c.row.original.cashDifference).isNegative() ? 'text-danger' : ''}
                  />
                ),
            },
            { header: t('Status'), accessorKey: 'status', cell: (c) => <StatusBadge status={c.row.original.status} /> },
            {
              id: 'actions',
              header: '',
              cell: (c) => (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void printReport(c.row.original.shiftId, c.row.original.status === 'Closed' ? 'Z' : 'X')
                  }
                >
                  <Printer />
                  {c.row.original.status === 'Closed' ? t('Z report') : t('X report')}
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}

function OpenShiftForm({ onOpened }: { onOpened: () => void }) {
  const { t } = useTranslation();
  const open = useOpenShift();
  const [cash, setCash] = useState('');
  const amount = parseMoney(cash || '0');
  const submit = async () => {
    if (amount === null) return;
    try {
      await open.mutateAsync(Number(amount));
      notify.success(t('Shift opened'));
      onOpened();
    } catch (e) {
      showProblem(e);
    }
  };
  return (
    <Card className="max-w-md">
      <CardHeader title={t('Open shift')} />
      <div className="space-y-3 p-4">
        <Label htmlFor="opening-cash">{t('Opening cash in the drawer')}</Label>
        <Input
          id="opening-cash"
          inputMode="decimal"
          value={cash}
          onChange={(e) => setCash(e.target.value)}
          className="text-right text-lg tabular-nums"
          aria-invalid={amount === null}
          aria-describedby={amount === null ? 'opening-cash-err' : undefined}
        />
        {amount === null && (
          <p id="opening-cash-err" className="text-danger text-xs">
            {t('Enter an amount of 0 or more, with at most 2 decimals')}
          </p>
        )}
        <NumericKeypad value={cash} onChange={setCash} allowDecimal label={t('Opening cash')} />
        <Button
          size="lg"
          className="w-full"
          loading={open.isPending}
          disabled={amount === null}
          onClick={() => void submit()}
        >
          {t('Open shift')}
        </Button>
      </div>
    </Card>
  );
}

function OpenShiftPanel({
  shift,
  onPrint,
  onClose,
}: {
  shift: ShiftDto;
  onPrint: (id: number, type: 'X' | 'Z') => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader
        title={t('Shift open since {{time}}', { time: localDateTime(shift.openedAt) })}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void onPrint(shift.shiftId, 'X')}>
              <Printer />
              {t('X report')}
            </Button>
            <Button variant="danger-outline" onClick={onClose}>
              {t('Close shift')}
            </Button>
          </div>
        }
      />
      <dl className="tablet:grid-cols-3 grid gap-4 p-4">
        <div>
          <dt className="text-muted text-sm">{t('Cashier')}</dt>
          <dd className="font-semibold">{shift.cashierName}</dd>
        </div>
        <div>
          <dt className="text-muted text-sm">{t('Opening cash')}</dt>
          <dd className="font-semibold">
            <Money value={shift.openingCash} />
          </dd>
        </div>
        <div>
          <dt className="text-muted text-sm">{t('Expected cash now')}</dt>
          <dd className="font-semibold">
            <Money value={shift.expectedCash} />
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function CloseShiftDialog({ shift, onClose }: { shift: ShiftDto; onClose: () => void }) {
  const { t } = useTranslation();
  const x = useShiftReport(shift.shiftId, 'X');
  const close = useCloseShift();
  const print = usePrintStore((s) => s.print);
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [active, setActive] = useState<PaymentMethod>('Cash');
  const [result, setResult] = useState<ShiftReportDto | null>(null);
  const methods = x.data?.methods ?? [];
  // only once the X report has loaded: with no methods yet, "every" is true and the shift would close with nothing counted
  const valid = !!x.data && methods.every((l) => parseMoney(counted[l.method] ?? '') !== null);

  const submit = async () => {
    if (!valid) return;
    try {
      const report = await close.mutateAsync({
        id: shift.shiftId,
        counted: methods.map((l) => ({ method: l.method, amount: Number(parseMoney(counted[l.method] ?? '0')) })),
      });
      setResult(report);
      print('Z report', <ShiftReceipt report={report} />);
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="lg"
        title={result ? t('Shift closed') : t('Close shift')}
        description={
          result
            ? t('The Z report was sent to the printer.')
            : t('Count the drawer and enter the totals for each payment method.')
        }
      >
        {result ? (
          <div className="space-y-2 text-sm">
            {result.methods.map((l) => (
              <div key={l.method} className="border-border flex justify-between border-b py-2">
                <span>{t(l.method)}</span>
                <span>
                  <Money value={l.counted} /> / <Money value={l.expected} />{' '}
                  <Money
                    value={l.difference}
                    signed
                    className={dec(l.difference).isNegative() ? 'text-danger font-semibold' : 'font-semibold'}
                  />
                </span>
              </div>
            ))}
            <DialogFooter>
              <Button onClick={onClose}>{t('Done')}</Button>
            </DialogFooter>
          </div>
        ) : x.isLoading ? (
          <LoadingState rows={3} />
        ) : !x.data ? (
          <ErrorState problem={x.error} onRetry={() => void x.refetch()} />
        ) : (
          <div className="tablet:grid-cols-2 grid gap-4">
            <div className="space-y-2">
              {methods.map((l) => {
                const value = counted[l.method] ?? '';
                const parsed = parseMoney(value);
                const diff = parsed === null ? null : dec(parsed).minus(l.expected);
                return (
                  <div
                    key={l.method}
                    className={`rounded-[6px] border p-3 ${active === l.method ? 'border-primary' : 'border-border'}`}
                  >
                    <div className="flex items-center justify-between text-sm">
                      <Label htmlFor={`counted-${l.method}`}>{t(l.method)}</Label>
                      <span className="text-muted">
                        {t('Expected')} <Money value={l.expected} />
                      </span>
                    </div>
                    <Input
                      id={`counted-${l.method}`}
                      inputMode="decimal"
                      value={value}
                      onFocus={() => setActive(l.method)}
                      onChange={(e) => setCounted((c) => ({ ...c, [l.method]: e.target.value }))}
                      className="mt-1 text-right tabular-nums"
                      aria-invalid={value !== '' && parsed === null}
                    />
                    {value !== '' && parsed === null && (
                      <p className="text-danger mt-1 text-right text-xs">
                        {t('Enter an amount of 0 or more, with at most 2 decimals')}
                      </p>
                    )}
                    {diff && (
                      <p className={`mt-1 text-right text-sm ${diff.isNegative() ? 'text-danger' : 'text-muted'}`}>
                        {t('Difference')} <Money value={diff} signed />
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="space-y-3">
              <p className="text-muted text-sm">{t('Keypad types into: {{method}}', { method: t(active) })}</p>
              <NumericKeypad
                value={counted[active] ?? ''}
                onChange={(v) => setCounted((c) => ({ ...c, [active]: v }))}
                allowDecimal
                label={t(active)}
              />
              <Button
                size="lg"
                variant="danger"
                className="w-full"
                disabled={!valid}
                loading={close.isPending}
                onClick={() => void submit()}
              >
                {t('Close shift and print Z report')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
