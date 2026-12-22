import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebounce, useHotkeys } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';

/**
 * Debounced search with the "/" focus shortcut. `onEnter` returns true when it handled the text (an item code was
 * added): the box then clears itself, and the pending debounce is cancelled so it cannot put the code back.
 */
export function SearchBox({
  value,
  onChange,
  placeholder,
  className,
  delay = 250,
  shortcut = true,
  onEnter,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  delay?: number;
  shortcut?: boolean;
  onEnter?: (v: string) => boolean | void;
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
      <Search className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter?.(text) === true) setText('');
          if (e.key === 'Escape') setText('');
        }}
        placeholder={placeholder ?? t('Search')}
        aria-label={placeholder ?? t('Search')}
        className="border-border focus-visible:border-primary rounded-input h-10 w-full border bg-white pr-10 pl-9 focus-visible:outline-none pointer-coarse:h-12"
      />
      {shortcut && (
        <kbd className="border-border text-muted absolute top-1/2 right-3 -translate-y-1/2 rounded border px-1.5 text-xs">
          /
        </kbd>
      )}
    </div>
  );
}
