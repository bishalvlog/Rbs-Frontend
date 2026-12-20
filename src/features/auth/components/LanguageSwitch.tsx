import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUiStore, type Language } from '@/stores/uiStore';
import { cn } from '@/shared/lib/cn';

/** English / नेपाली toggle (NFR-USE-03). */
export function LanguageSwitch({ className, dark }: { className?: string; dark?: boolean }) {
  const { t } = useTranslation();
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);
  const options: [Language, string][] = [
    ['en', 'English'],
    ['ne', 'नेपाली'],
  ];
  return (
    <div
      className={cn('rounded-input inline-flex items-center gap-1 p-1', dark ? 'bg-white/10' : 'bg-canvas', className)}
      role="group"
      aria-label={t('Language')}
    >
      <Languages className={cn('mx-1 size-4', dark ? 'text-white/70' : 'text-muted')} aria-hidden />
      {options.map(([code, label]) => (
        <button
          key={code}
          type="button"
          onClick={() => setLanguage(code)}
          aria-pressed={language === code}
          className={cn(
            'h-9 rounded-[4px] px-3 text-sm',
            language === code
              ? dark
                ? 'text-primary bg-white'
                : 'text-primary bg-white font-semibold shadow-sm'
              : dark
                ? 'text-white/80'
                : 'text-muted',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
