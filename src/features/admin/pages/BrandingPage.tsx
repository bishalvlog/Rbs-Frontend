import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/shared/components/PageHeader';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Branding } from '../components/OutletSections';
import { useSettings } from '../hooks';

/** Settings > Branding: the outlet's logo and banner. */
export function Component() {
  const { t } = useTranslation();
  const settings = useSettings();
  return (
    <div>
      <PageHeader
        title={t('Branding')}
        description={t('Shown in the top bar and on the sign-in page. PNG, JPEG or WebP.')}
      />
      {settings.isLoading ? (
        <LoadingState />
      ) : settings.error || !settings.data ? (
        <ErrorState problem={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <Branding settings={settings.data} />
      )}
    </div>
  );
}
