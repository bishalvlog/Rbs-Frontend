import { useTranslation } from 'react-i18next';
import { bsMonthRange, localIsoDate, toBs, todayIso } from '@/shared/lib/dates';
import { Button } from './ui/button';
import { Input, Label } from './ui/input';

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
        <Input
          id="range-from"
          type="date"
          value={value.from}
          max={value.to}
          onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
          className="w-40"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="range-to">{t('To')}</Label>
        <Input
          id="range-to"
          type="date"
          value={value.to}
          min={value.from}
          onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })}
          className="w-40"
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
