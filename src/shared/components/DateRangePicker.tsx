import { useTranslation } from 'react-i18next';
import { bsMonthRange, localIsoDate, toBs, todayIso } from '@/shared/lib/dates';
import { Button } from './ui/button';
import { DateInput } from './DateInput';
import { Label } from './ui/input';

export interface DateRange {
  from: string;
  to: string;
}

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function presetRange(preset: 'today' | 'yesterday' | 'last7' | 'fiscalMonth'): DateRange {
  const today = todayIso();
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: shift(today, -1), to: shift(today, -1) };
    case 'last7':
      return { from: shift(today, -6), to: today };
    case 'fiscalMonth': {
      const bs = toBs(new Date());
      const r = bsMonthRange(bs.year, bs.month);
      return { from: r.from, to: localIsoDate(new Date()) < r.to ? today : r.to };
    }
  }
}

/** Report filter with presets: Today, Yesterday, Last 7 days, This fiscal (BS) month. */
export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const { t } = useTranslation();
  const presets = [
    ['today', t('Today')],
    ['yesterday', t('Yesterday')],
    ['last7', t('Last 7 days')],
    ['fiscalMonth', t('This fiscal month')],
  ] as const;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <Label htmlFor="range-from">{t('From')}</Label>
        <DateInput
          id="range-from"
          value={value.from}
          max={value.to}
          clearable={false}
          onChange={(v) => v && onChange({ ...value, from: v })}
          className="w-48"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="range-to">{t('To')}</Label>
        <DateInput
          id="range-to"
          value={value.to}
          min={value.from}
          clearable={false}
          onChange={(v) => v && onChange({ ...value, to: v })}
          className="w-48"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {presets.map(([key, label]) => (
          <Button key={key} size="sm" variant="ghost" onClick={() => onChange(presetRange(key))}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
