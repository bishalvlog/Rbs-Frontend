import { CloudOff, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOfflineStore } from '@/stores/offlineStore';

/** Red banner while offline, with how many order actions are queued (gap I12). */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { online, queued, syncing } = useOfflineStore();
  if (online && queued === 0) return null;
  if (online)
    return (
      <div
        role="status"
        className="bg-warning-tint text-warning flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium"
      >
        <RefreshCw className={syncing ? 'size-4 animate-spin' : 'size-4'} aria-hidden />
        {t('Sending {{count}} queued order actions…', { count: queued })}
      </div>
    );
  return (
    <div
      role="alert"
      className="bg-danger flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white"
    >
      <CloudOff className="size-4" aria-hidden />
      {t('Offline. Orders and KOTs are saved on this device and sent when the connection returns.')}
      {queued > 0 && <span className="rounded-full bg-white/20 px-2">{t('{{count}} queued', { count: queued })}</span>}
      <span className="opacity-90">{t('Bills and payments need the connection.')}</span>
    </div>
  );
}
