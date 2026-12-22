import { useTranslation } from 'react-i18next';
import { STATUS_TONE } from '@/shared/constants/enums';
import { Badge } from './ui/misc';

const LABELS: Record<string, string> = {
  PartiallyPaid: 'Partially paid',
  PartiallyReceived: 'Partially received',
  NoShow: 'No-show',
};

/** Coloured badge for every backend status enum; the text is always shown. */
export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  return (
    <Badge tone={STATUS_TONE[status as keyof typeof STATUS_TONE] ?? 'neutral'}>{t(LABELS[status] ?? status)}</Badge>
  );
}
