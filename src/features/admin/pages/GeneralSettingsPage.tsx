import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/shared/components/PageHeader';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { PaymentSettings, SettingsEditor } from '../components/OutletSections';
import { useSettings } from '../hooks';

/** Settings > General (FR-ADM-01): payment methods and QR, business details, rates, receipt text, approval limits, KOT ageing and loyalty. */
export function Component() {
  const { t } = useTranslation();
  const settings = useSettings();
  return (
    <div>
      <PageHeader title={t('General')} description={t('Outlet details, rates, approvals and receipt text')} />
      {settings.isLoading ? (
        <LoadingState />
      ) : settings.error || !settings.data ? (
        <ErrorState problem={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <div className="space-y-4">
          <PaymentSettings settings={settings.data} />
          <SettingsEditor settings={settings.data} />
        </div>
      )}
    </div>
  );
}
