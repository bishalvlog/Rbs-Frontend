import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/shared/components/PageHeader';
import { NewOutlet } from '../components/OutletSections';

/** Settings > New outlet (needs outlet.switch as well as settings.manage). */
export function Component() {
  const { t } = useTranslation();
  return (
    <div>
      <PageHeader title={t('New outlet')} />
      <NewOutlet />
    </div>
  );
}
