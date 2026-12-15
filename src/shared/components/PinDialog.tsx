import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { http } from '@/api/client';
import { isProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { OverrideTokenDto, PinUserDto } from '@/api/types';
import { cn } from '@/shared/lib/cn';
import { usePinStore } from '@/stores/pinStore';
import { NumericKeypad } from './NumericKeypad';
import { Button } from './ui/button';
import { Dialog, DialogContent } from './ui/dialog';

const ACTION_LABELS: Record<string, string> = {
  'order.void': 'Void a sent item',
  'bill.void': 'Void a bill',
  'bill.refund': 'Refund a bill',
  'bill.reprint': 'Reprint a bill',
  'discount.approve': 'Approve a discount',
};

/**
 * Manager PIN override (FR-AUTH-05, gap I1): the cashier picks the approving manager, the manager types their PIN,
 * and POST /auth/verify-pin returns a 60-second token good for this one action.
 */
export function PinDialog() {
  const { t } = useTranslation();
  const request = usePinStore((s) => s.request);
  const finish = usePinStore((s) => s.finish);
  const [approver, setApprover] = useState<number | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const permission = request?.permission ?? '';

  const approvers = useQuery({
    queryKey: qk.approvers(permission),
    queryFn: () => http.get<PinUserDto[]>('/auth/approvers', { params: { permission } }),
    enabled: !!request,
    staleTime: 60_000,
  });
  const selected = approver ?? (approvers.data?.length === 1 ? approvers.data[0]!.userId : null);

  const close = (token: string | null) => {
    setApprover(null);
    setPin('');
    setError(null);
    finish(token);
  };

  const submit = async () => {
    if (!selected || pin.length < 4) return;
    setBusy(true);
    setError(null);
    try {
      const res = await http.post<OverrideTokenDto>('/auth/verify-pin', { approverUserId: selected, pin, permission });
      close(res.token);
    } catch (e) {
      setPin('');
      setError(isProblem(e) ? (e.detail ?? e.title) : t('Could not check the PIN'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && close(null)}>
      <DialogContent size="sm" title={t('Manager approval')} description={t(ACTION_LABELS[permission] ?? permission)}>
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-[6px] bg-primary-tint p-3 text-sm text-primary">
            <ShieldCheck className="size-5 shrink-0" aria-hidden />
            {t('A manager must enter their PIN to allow this action once.')}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t('Approving manager')}</legend>
            {approvers.data?.length === 0 && <p className="text-sm text-danger">{t('No manager at this outlet can approve this action.')}</p>}
            <div className="grid grid-cols-2 gap-2">
              {approvers.data?.map((a) => (
                <button
                  key={a.userId}
                  type="button"
                  onClick={() => setApprover(a.userId)}
                  aria-pressed={selected === a.userId}
                  className={cn('min-h-11 rounded-[6px] border px-3 py-2 text-left text-sm', selected === a.userId ? 'border-primary bg-primary-tint font-semibold text-primary' : 'border-border bg-white')}
                >
                  {a.displayName}
                  <span className="block text-xs text-muted">{a.role}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="override-pin" className="mb-2 block text-sm font-medium">{t('PIN')}</label>
            <input
              id="override-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && void submit()}
              className="h-12 w-full rounded-[6px] border border-border text-center text-2xl tracking-[0.5em]"
              aria-invalid={!!error}
              aria-describedby={error ? 'override-pin-error' : undefined}
            />
            {error && <p id="override-pin-error" className="mt-2 text-sm text-danger" role="alert">{error}</p>}
          </div>
          <NumericKeypad value={pin} onChange={setPin} maxLength={6} label={t('PIN')} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => close(null)}>{t('Cancel')}</Button>
            <Button onClick={() => void submit()} loading={busy} disabled={!selected || pin.length < 4}>{t('Approve')}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
