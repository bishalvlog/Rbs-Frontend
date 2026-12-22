import { useTranslation } from 'react-i18next';
import { Label, Select } from '@/shared/components/ui/input';
import { BS_MONTHS } from '@/shared/lib/dates';

/** Bikram Sambat month ("2083-08") for the VAT registers, which follow the Nepali fiscal calendar. */
export function BsMonthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  const [y = '', m = ''] = value.split('-');
  const year = Number(y);
  const years = [year - 2, year - 1, year, year + 1];
  return (
    <div className="flex items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="bs-year">{t('Year (BS)')}</Label>
        <Select id="bs-year" value={y} onChange={(e) => onChange(`${e.target.value}-${m}`)} className="w-28">
          {years.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="bs-month">{t('Month')}</Label>
        <Select id="bs-month" value={m} onChange={(e) => onChange(`${y}-${e.target.value}`)} className="w-40">
          {BS_MONTHS.map((name, i) => {
            const v = String(i + 1).padStart(2, '0');
            return (
              <option key={v} value={v}>
                {t(name)}
              </option>
            );
          })}
        </Select>
      </div>
    </div>
  );
}
