import { useVirtualizer } from '@tanstack/react-virtual';
import { Search } from 'lucide-react';
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useHotkeys } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';

export interface ComboboxOption<T> {
  /** Unique, stable id (used for the DOM id and React key). */
  id: string | number;
  value: T;
  /** Main text, matched by the filter. */
  label: string;
  /** Extra text matched by the filter (item code, other-language name). An exact match makes the option active. */
  keywords?: readonly string[];
  /** Heading the option is listed under; give options already sorted by group. */
  group?: string;
  /** Shown but cannot be chosen (`onDisabledSelect` runs instead). */
  disabled?: boolean;
}

/** Lists longer than this many rows are virtualised (only the visible rows are in the DOM). */
export const VIRTUALISE_AFTER = 60;
const ROW_HEIGHT = 52;
const HEADER_HEIGHT = 30;

const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase().trim();

/** Case-insensitive match on the label and keywords; works for Devanagari text as well as Latin. */
export function matchOption(option: Pick<ComboboxOption<unknown>, 'label' | 'keywords'>, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  return [option.label, ...(option.keywords ?? [])].some((s) => norm(s).includes(q));
}

const isExact = (option: Pick<ComboboxOption<unknown>, 'label' | 'keywords'>, query: string) => {
  const q = norm(query);
  return !!q && [option.label, ...(option.keywords ?? [])].some((s) => norm(s) === q);
};

type Row<T> =
  | { kind: 'header'; group: string; key: string }
  | { kind: 'option'; option: ComboboxOption<T>; index: number; key: string };

interface Props<T> {
  options: readonly ComboboxOption<T>[];
  onSelect: (value: T) => void;
  /** Runs instead of `onSelect` for a disabled option (e.g. explain why it cannot be chosen). */
  onDisabledSelect?: (value: T) => void;
  /**
   * Enter with no option highlighted (nothing matches, or the list is closed): return true when the text was handled
   * (e.g. an item code was added) and the box clears itself. Mirrors SearchBox's `onEnter`.
   */
  onEnter?: (text: string) => boolean | void;
  renderOption?: (option: ComboboxOption<T>, state: { active: boolean }) => ReactNode;
  /** Accessible name and placeholder. */
  label: string;
  placeholder?: string;
  emptyText?: string;
  /** "/" focuses the box (as SearchBox does). */
  shortcut?: boolean;
  disabled?: boolean;
  className?: string;
  /** Max height of the list in px. */
  listHeight?: number;
}

/**
 * Searchable dropdown ("select2" style) following the WAI-ARIA combobox pattern: type to filter, ArrowUp/Down,
 * Home/End, PageUp/PageDown move, Enter chooses, Escape closes (and clears when already closed). Choosing clears the
 * text and keeps focus in the box, so the next item can be typed straight away. Long lists are virtualised.
 */
export function Combobox<T>({
  options,
  onSelect,
  onDisabledSelect,
  onEnter,
  renderOption,
  label,
  placeholder,
  emptyText,
  shortcut = false,
  disabled,
  className,
  listHeight = 360,
}: Props<T>) {
  const { t } = useTranslation();
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useHotkeys({ '/': () => inputRef.current?.focus() }, shortcut && !disabled);

  const filtered = useMemo(() => options.filter((o) => matchOption(o, text)), [options, text]);
  const rows = useMemo(() => {
    const out: Row<T>[] = [];
    let group: string | undefined;
    filtered.forEach((option, index) => {
      if (option.group && option.group !== group)
        out.push({ kind: 'header', group: option.group, key: `g:${option.group}:${index}` });
      group = option.group;
      out.push({ kind: 'option', option, index, key: `o:${option.id}` });
    });
    return out;
  }, [filtered]);
  const rowOf = useMemo(() => {
    const m: number[] = [];
    rows.forEach((r, i) => r.kind === 'option' && (m[r.index] = i));
    return m;
  }, [rows]);

  const virtual = rows.length > VIRTUALISE_AFTER;
  const virtualizer = useVirtualizer({
    count: virtual ? rows.length : 0,
    getScrollElement: () => listRef.current,
    estimateSize: (i) => (rows[i]?.kind === 'header' ? HEADER_HEIGHT : ROW_HEIGHT),
    overscan: 8,
  });

  /** The option a fresh query highlights: an exact code/name match (barcode scans), else the first match. */
  const firstActive = (list: readonly ComboboxOption<T>[], q: string) => {
    const exact = list.findIndex((o) => isExact(o, q));
    return exact >= 0 ? exact : list.length ? 0 : -1;
  };

  const scrollTo = (index: number) => {
    const row = rowOf[index];
    if (row == null) return;
    if (virtual) virtualizer.scrollToIndex(row, { align: 'auto' });
    else document.getElementById(`${id}-opt-${index}`)?.scrollIntoView?.({ block: 'nearest' });
  };

  const move = (index: number) => {
    if (!filtered.length) return;
    const next = Math.max(0, Math.min(filtered.length - 1, index));
    setActive(next);
    setOpen(true);
    scrollTo(next);
  };

  const choose = (option: ComboboxOption<T>) => {
    if (option.disabled) {
      onDisabledSelect?.(option.value);
      return;
    }
    onSelect(option.value);
    setText('');
    setOpen(false);
    setActive(-1);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const page = Math.max(1, Math.floor(listHeight / ROW_HEIGHT) - 1);
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setActive(active >= 0 ? active : firstActive(filtered, text));
        } else move(active + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setActive(filtered.length - 1);
        } else move(active - 1);
        break;
      case 'Home':
      case 'End':
        if (!open || !filtered.length) return;
        e.preventDefault();
        move(e.key === 'Home' ? 0 : filtered.length - 1);
        break;
      case 'PageDown':
      case 'PageUp':
        if (!open) return;
        e.preventDefault();
        move(active + (e.key === 'PageDown' ? page : -page));
        break;
      case 'Enter': {
        e.preventDefault();
        const option = open && active >= 0 ? filtered[active] : undefined;
        if (option) choose(option);
        else if (onEnter?.(text) === true) {
          setText('');
          setOpen(false);
        }
        break;
      }
      case 'Escape':
        if (open) {
          e.preventDefault();
          setOpen(false);
        } else if (text) {
          e.preventDefault();
          setText('');
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };

  const activeId = open && active >= 0 && filtered[active] ? `${id}-opt-${active}` : undefined;

  const renderRow = (row: Row<T>) =>
    row.kind === 'header' ? (
      <div
        role="presentation"
        className="text-muted bg-canvas flex h-[30px] items-center px-3 text-xs font-semibold tracking-wide uppercase"
      >
        {row.group}
      </div>
    ) : (
      <div
        id={`${id}-opt-${row.index}`}
        role="option"
        aria-selected={row.index === active}
        aria-disabled={row.option.disabled || undefined}
        // keep focus in the input so typing can continue
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => choose(row.option)}
        onMouseMove={() => row.index !== active && setActive(row.index)}
        className={cn(
          'flex min-h-[52px] cursor-pointer items-center gap-3 px-3 py-1.5 text-sm',
          row.index === active && 'bg-primary-tint',
          row.option.disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        {renderOption ? renderOption(row.option, { active: row.index === active }) : row.option.label}
      </div>
    );

  return (
    <div className={cn('relative', className)}>
      <Search className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        value={text}
        placeholder={placeholder ?? label}
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          setOpen(true);
          setActive(
            firstActive(
              options.filter((o) => matchOption(o, v)),
              v,
            ),
          );
          if (listRef.current) listRef.current.scrollTop = 0;
        }}
        onClick={() => {
          if (!open) {
            setOpen(true);
            setActive((a) => (a >= 0 ? a : firstActive(filtered, text)));
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className="border-border focus-visible:border-primary focus-visible:ring-primary/20 disabled:bg-canvas rounded-input h-10 w-full border bg-white pr-10 pl-9 focus-visible:ring-2 focus-visible:outline-none pointer-coarse:h-12"
      />
      {shortcut && (
        <kbd
          className="border-border text-muted pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border px-1.5 text-xs"
          aria-hidden
        >
          /
        </kbd>
      )}
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!open}
        style={{ maxHeight: listHeight }}
        className="border-border rounded-input absolute inset-x-0 top-full z-30 mt-1 overflow-y-auto border bg-white shadow-lg"
      >
        {open && filtered.length === 0 && (
          <p className="text-muted p-4 text-center text-sm" role="presentation">
            {emptyText ?? t('No items match.')}
          </p>
        )}
        {open &&
          (virtual ? (
            <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
              {virtualizer.getVirtualItems().map((v) => (
                <div
                  key={rows[v.index]!.key}
                  data-index={v.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${v.start}px)`,
                  }}
                >
                  {renderRow(rows[v.index]!)}
                </div>
              ))}
            </div>
          ) : (
            rows.map((row) => <div key={row.key}>{renderRow(row)}</div>)
          ))}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {open && text ? t('{{n}} results', { n: filtered.length }) : ''}
      </p>
    </div>
  );
}
