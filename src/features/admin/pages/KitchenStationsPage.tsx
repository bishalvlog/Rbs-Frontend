import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/shared/components/PageHeader';
import { Stations } from '../components/OutletSections';

/** Settings > Kitchen stations: where KOTs are routed. */
export function Component() {
  const { t } = useTranslation();
  return (
    <div>
      <PageHeader title={t('Kitchen stations')} />
      <Stations />
    </div>
  );
}
