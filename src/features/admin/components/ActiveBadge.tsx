import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/components/ui/misc';

export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useTranslation();
  return <Badge tone={active ? 'success' : 'neutral'}>{active ? t('Active') : t('Inactive')}</Badge>;
}
