import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebounce, useHotkeys } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';

/** Debounced search with the "/" focus shortcut. */
export function SearchBox({ value, onChange, placeholder, className, delay = 250, shortcut = true, onEnter }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  delay?: number;
  shortcut?: boolean;
  onEnter?: (v: string) => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value);
  const debounced = useDebounce(text, delay);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  // Follow outside changes (back button, cleared filters) without an effect: adjust state while rendering.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(value);
  }
  useHotkeys({ '/': () => ref.current?.focus() }, shortcut);
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onEnter?.(text);
          if (e.key === 'Escape') setText('');
        }}
        placeholder={placeholder ?? t('Search')}
        aria-label={placeholder ?? t('Search')}
        className="h-11 w-full rounded-[6px] border border-border bg-white pr-10 pl-9 focus-visible:border-primary focus-visible:outline-none"
      />
      {shortcut && <kbd className="absolute top-1/2 right-3 -translate-y-1/2 rounded border border-border px-1.5 text-xs text-muted">/</kbd>}
    </div>
  );
}
