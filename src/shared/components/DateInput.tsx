import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useUiStore, type CalendarSystem } from '@/stores/uiStore';
import { cn } from '@/shared/lib/cn';
import {
  BS_MONTHS,
  BS_YEAR_MAX,
  BS_YEAR_MIN,
  addDaysIso,
  adIsoToBs,
  bsDaysInMonth,
  bsMaxAdIso,
  bsToAdIso,
  formatBs,
  parseAdInput,
  parseBsInput,
  todayIso,
} from '@/shared/lib/dates';
import { toNepaliDigits } from '@/shared/lib/money';

/** First and last AD dates the BS converter supports: no picker offers a date outside them. */
const AD_MIN = bsToAdIso({ year: BS_YEAR_MIN, month: 1, day: 1 });
const AD_MAX = bsMaxAdIso();

/** An AD date "YYYY-MM-DD" shown in the chosen calendar, or '' when it cannot be shown. */
export function formatInCalendar(iso: string, calendar: CalendarSystem): string {
  if (!iso) return '';
  if (calendar === 'ad') return iso;
  try {
    return formatBs(adIsoToBs(iso));
  } catch {
    return iso;
  }
}

const parseInCalendar = (v: string, calendar: CalendarSystem) =>
  calendar === 'bs' ? parseBsInput(v) : parseAdInput(v);

interface MonthView {
  year: number;
  month: number; // 1-based, in the calendar shown
  first: string; // AD date of day 1
  days: number;
}

/** The month of the given calendar that contains the AD date. */
function monthOf(iso: string, calendar: CalendarSystem): MonthView {
  if (calendar === 'bs') {
    const bs = adIsoToBs(iso);
    return {
      year: bs.year,
      month: bs.month,
      first: bsToAdIso({ ...bs, day: 1 }),
      days: bsDaysInMonth(bs.year, bs.month),
    };
  }
  const [year, month] = iso.split('-').map(Number) as [number, number];
  return { year, month, first: `${iso.slice(0, 7)}-01`, days: new Date(Date.UTC(year, month, 0)).getUTCDate() };
}

/** An AD date inside the month (year, month) of the calendar, clamped to the supported range. */
function dateInMonth(year: number, month: number, calendar: CalendarSystem): string {
  const iso =
    calendar === 'bs'
      ? bsToAdIso({ year: Math.min(BS_YEAR_MAX, Math.max(BS_YEAR_MIN, year)), month, day: 1 })
      : `${year}-${String(month).padStart(2, '0')}-01`;
  return iso < AD_MIN ? AD_MIN : iso > AD_MAX ? AD_MAX : iso;
}

const weekday = (lang: string) =>
  new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-GB', { weekday: 'short', timeZone: 'UTC' });
const adMonth = (lang: string) =>
  new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-GB', { month: 'long', timeZone: 'UTC' });

/** Month grid in BS or AD. Weeks start on Sunday, as the Nepali calendar does. */
function CalendarGrid({
  value,
  min,
  max,
  onPick,
}: {
  value: string;
  min: string;
  max: string;
  onPick: (iso: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const calendar = useUiStore((s) => s.calendar);
  const digits = useUiStore((s) => s.language === 'ne' && s.nepaliDigits);
  const num = (n: number | string) => (digits ? toNepaliDigits(String(n)) : String(n));
  const today = todayIso();
  const [focus, setFocus] = useState(() => value || (today > max ? max : today < min ? min : today));
  const view = useMemo(() => monthOf(focus, calendar), [focus, calendar]);
  const lead = new Date(`${view.first}T12:00:00Z`).getUTCDay();
  const last = addDaysIso(view.first, view.days - 1);

  const lang = i18n.language;
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekday(lang).format(new Date(Date.UTC(2026, 0, 4 + i)))),
    [lang],
  );
  const monthNames = useMemo(
    () =>
      calendar === 'bs'
        ? BS_MONTHS.map((m) => t(m))
        : Array.from({ length: 12 }, (_, i) => adMonth(lang).format(new Date(Date.UTC(2026, i, 1)))),
    [calendar, lang, t],
  );
  const [yMin, yMax] =
    calendar === 'bs' ? [BS_YEAR_MIN, BS_YEAR_MAX] : [Number(AD_MIN.slice(0, 4)), Number(AD_MAX.slice(0, 4))];
  const years = Array.from({ length: yMax - yMin + 1 }, (_, i) => yMin + i);

  const go = (delta: number) => setFocus(delta < 0 ? addDaysIso(view.first, -1) : addDaysIso(last, 1));
  const select =
    'h-9 rounded-input border border-border bg-white px-2 text-sm focus-visible:border-primary focus-visible:outline-none';
  const navBtn =
    'grid size-9 place-items-center rounded-input text-ink hover:bg-primary-tint disabled:pointer-events-none disabled:opacity-40';

  return (
    <div className="w-[19rem] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">
          {calendar === 'bs' ? t('Bikram Sambat (BS)') : t('Gregorian (AD)')}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={navBtn}
          onClick={() => go(-1)}
          disabled={view.first <= AD_MIN}
          aria-label={t('Previous month')}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <select
          aria-label={t('Month')}
          className={cn(select, 'min-w-0 flex-1')}
          value={view.month}
          onChange={(e) => setFocus(dateInMonth(view.year, Number(e.target.value), calendar))}
        >
          {monthNames.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={t('Year')}
          className={select}
          value={view.year}
          onChange={(e) => setFocus(dateInMonth(Number(e.target.value), view.month, calendar))}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {num(y)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={navBtn}
          onClick={() => go(1)}
          disabled={last >= AD_MAX}
          aria-label={t('Next month')}
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid">
        {weekdays.map((w, i) => (
          <span key={w} className={cn('text-muted py-1 text-xs font-medium', i === 6 && 'text-danger')}>
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {Array.from({ length: view.days }, (_, i) => {
          const iso = addDaysIso(view.first, i);
          const disabled = iso < min || iso > max;
          const selected = iso === value;
          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => onPick(iso)}
              aria-pressed={selected}
              aria-label={`${formatInCalendar(iso, calendar)} ${calendar === 'bs' ? t('BS') : t('AD')}`}
              title={calendar === 'bs' ? `${iso} AD` : `${formatInCalendar(iso, 'bs')} BS`}
              className={cn(
                'rounded-input hover:bg-primary-tint h-9 text-sm tabular-nums disabled:pointer-events-none disabled:opacity-30',
                iso === today && !selected && 'text-primary ring-primary/40 font-semibold ring-1',
                selected && 'bg-primary hover:bg-primary-hover font-semibold text-white',
                (lead + i) % 7 === 6 && !selected && 'text-danger',
              )}
            >
              {num(i + 1)}
            </button>
          );
        })}
      </div>
      <div className="border-border text-muted flex items-center justify-between border-t pt-2 text-xs">
        <span className="tabular-nums">{value ? `${formatInCalendar(value, 'bs')} BS · ${value} AD` : '—'}</span>
        <button
          type="button"
          className="text-primary hover:bg-primary-tint rounded-[4px] px-2 py-1 font-medium disabled:opacity-40"
          disabled={today < min || today > max}
          onClick={() => onPick(today)}
        >
          {t('Today')}
        </button>
      </div>
    </div>
  );
}

export interface DateInputProps {
  /** AD calendar date "YYYY-MM-DD", or '' for none. */
  value: string;
  onChange: (iso: string) => void;
  onBlur?: () => void;
  /** Earliest and latest AD dates that can be picked. */
  min?: string;
  max?: string;
  /** When false, clearing the text keeps the last date instead of sending ''. */
  clearable?: boolean;
  id?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
  'aria-describedby'?: string;
}

/**
 * Date field in Bikram Sambat or Gregorian, as chosen with the BS / AD switch (NFR-CMP-02).
 * Type the date or pick it from the calendar; the value sent to onChange is always the AD date.
 */
export function DateInput({
  value: raw,
  onChange,
  onBlur,
  min = AD_MIN,
  max = AD_MAX,
  clearable = true,
  id,
  name,
  disabled,
  className,
  ...aria
}: DateInputProps) {
  const { t } = useTranslation();
  const calendar = useUiStore((s) => s.calendar);
  // API dates may carry a time part ("2026-12-20T00:00:00"); the field works on the calendar date.
  const value = raw ? raw.slice(0, 10) : '';
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // An empty bound (e.g. DateRangePicker's max={value.to} before a "to" date is set) means no limit, as on <input type="date">.
  const lo = min && min > AD_MIN ? min : AD_MIN;
  const hi = max && max < AD_MAX ? max : AD_MAX;
  const shown = draft ?? formatInCalendar(value, calendar);
  const label = calendar === 'bs' ? t('BS') : t('AD');

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    if (draft.trim() === '') {
      if (clearable && value) onChange('');
      return;
    }
    const iso = parseInCalendar(draft, calendar);
    // A date that is not real or out of range falls back to the last good value.
    if (iso && iso >= lo && iso <= hi && iso !== value) onChange(iso);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      setOpen(true);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <div
          className={cn(
            'rounded-input border-border focus-within:border-primary focus-within:ring-primary/20 flex h-11 w-full items-center border bg-white focus-within:ring-2',
            aria['aria-invalid'] === true || aria['aria-invalid'] === 'true' ? 'border-danger' : undefined,
            disabled && 'bg-canvas text-muted',
            className,
          )}
        >
          <input
            id={id}
            name={name}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={t('YYYY-MM-DD')}
            disabled={disabled}
            value={shown}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              commit();
              onBlur?.();
            }}
            onKeyDown={onKeyDown}
            className="text-ink placeholder:text-muted/70 h-full min-w-0 flex-1 rounded-l-[6px] bg-transparent pl-3 tabular-nums focus:outline-none"
            {...aria}
          />
          <span className="text-muted px-1 text-xs font-medium" aria-hidden>
            {label}
          </span>
          <Popover.Trigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={t('Choose date')}
              className="text-muted hover:text-primary grid h-full w-10 shrink-0 place-items-center rounded-r-[6px] disabled:pointer-events-none"
            >
              <CalendarDays className="size-4" aria-hidden />
            </button>
          </Popover.Trigger>
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="rounded-card border-border z-[60] border bg-white p-3 shadow-lg focus:outline-none"
        >
          <CalendarGrid
            value={value}
            min={lo}
            max={hi}
            onPick={(iso) => {
              setDraft(null);
              if (iso !== value) onChange(iso);
              setOpen(false);
              onBlur?.();
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** DateInput bound to react-hook-form. Put it inside FormField: the id and aria attributes it adds pass through. */
export function DateField<T extends FieldValues>({
  control,
  name,
  ...props
}: Omit<DateInputProps, 'value' | 'onChange' | 'onBlur' | 'name'> & { control: Control<T>; name: Path<T> }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <DateInput
          {...props}
          name={field.name}
          value={(field.value as string | null | undefined) ?? ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}
