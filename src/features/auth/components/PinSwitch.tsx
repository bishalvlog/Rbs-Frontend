import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isProblem } from '@/api/problem';
import { NumericKeypad } from '@/shared/components/NumericKeypad';
import { LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/cn';
import { localTime } from '@/shared/lib/dates';
import { usePinLogin, usePinUsers } from '../hooks';

/** Quick switch for shared POS tablets: tap your name, enter your 4 to 6 digit PIN. */
export function PinSwitch({ outletId, onSignedIn }: { outletId: number | null; onSignedIn: () => void }) {
  const { t } = useTranslation();
  const users = usePinUsers(outletId);
  const login = usePinLogin();
  const [userId, setUserId] = useState<number | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!userId || pin.length < 4) return;
    setError(null);
    try {
      await login.mutateAsync({ userId, pin });
      onSignedIn();
    } catch (e) {
      setPin('');
      if (isProblem(e)) setError(e.status === 423 && e.lockoutEnd ? t('Locked until {{time}}', { time: localTime(e.lockoutEnd) }) : (e.detail ?? e.title));
    }
  };

  if (!outletId) return <p className="text-sm text-muted">{t('Sign in with your password once on this device to enable PIN switching.')}</p>;
  if (users.isLoading) return <LoadingState rows={3} />;
  if (!users.data?.length) return <p className="text-sm text-muted">{t('Nobody at this outlet has a PIN yet.')}</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {users.data.map((u) => (
          <button
            key={u.userId}
            type="button"
            onClick={() => { setUserId(u.userId); setPin(''); setError(null); }}
            aria-pressed={userId === u.userId}
            className={cn('min-h-14 rounded-[6px] border px-3 text-left', userId === u.userId ? 'border-primary bg-primary-tint text-primary' : 'border-border')}
          >
            <span className="block font-semibold">{u.displayName}</span>
            <span className="text-xs text-muted">{t(u.role)}</span>
          </button>
        ))}
      </div>
      {userId && (
        <>
          <input
            type="password"
            inputMode="numeric"
            aria-label={t('PIN')}
            value={pin}
            maxLength={6}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && void submit()}
            className="h-12 w-full rounded-[6px] border border-border text-center text-2xl tracking-[0.5em]"
            autoFocus
          />
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <NumericKeypad value={pin} onChange={setPin} maxLength={6} label={t('PIN')} />
          <Button className="w-full" size="lg" loading={login.isPending} disabled={pin.length < 4} onClick={() => void submit()}>
            {t('Sign in')}
          </Button>
        </>
      )}
    </div>
  );
}
