import type { LucideIcon } from 'lucide-react';
import { ArrowDown, ArrowUp, Info, RotateCcw, Undo2 } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { Badge, Card, Switch } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import type { NavSection } from '../api';
import { layoutProblem, moveRow, sameRows, updateRow, type EditorRow } from '../editorState';
import { layoutUnavailable } from '../hooks';

export interface RowInfo {
  /** The default (translated) name. */
  name: string;
  icon?: LucideIcon;
  /** Why the row cannot be hidden; set for locked rows. */
  locked?: string;
}

interface Props {
  title: string;
  description: string;
  /** What was saved (or the defaults); the starting point and the target of "Undo changes". */
  initialRows: EditorRow[];
  info: (key: string) => RowInfo;
  /** Navigation only: the sections an entry can be placed in. */
  sections?: readonly NavSection[];
  labelMax: number;
  /** The saved layout could not be loaded; the editor shows the defaults. */
  fallback?: boolean;
  notes: ReactNode;
  pending: boolean;
  /** Saves the rows and returns the rows as saved. */
  onSave: (rows: EditorRow[]) => Promise<EditorRow[]>;
  /** Saves the defaults (an empty list) and returns the default rows. */
  onReset: () => Promise<EditorRow[]>;
  savedMessage: string;
}

/**
 * Show/hide, rename and reorder a list (navigation menu, reports). Move buttons rather than drag and drop, so it
 * works with touch, keyboard and screen readers; each move is announced.
 */
export function LayoutEditor({
  title,
  description,
  initialRows,
  info,
  sections,
  labelMax,
  fallback,
  notes,
  pending,
  onSave,
  onReset,
  savedMessage,
}: Props) {
  const { t } = useTranslation();
  const baseId = useId();
  const [initial, setInitial] = useState(initialRows);
  const [rows, setRows] = useState(initialRows);
  const [confirmReset, setConfirmReset] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [focus, setFocus] = useState<{ key: string; dir: 'up' | 'down' } | null>(null);
  const dirty = !sameRows(rows, initial);
  // checked here first, so a layout the server would reject is never sent; Save stays off while nothing changed
  const problem = layoutProblem(rows, { labelMax, navKeys: !!sections });

  useEffect(() => {
    if (!focus) return;
    const own = document.getElementById(`${baseId}-${focus.key}-${focus.dir}`) as HTMLButtonElement | null;
    const other = document.getElementById(
      `${baseId}-${focus.key}-${focus.dir === 'up' ? 'down' : 'up'}`,
    ) as HTMLButtonElement | null;
    (own && !own.disabled ? own : other)?.focus();
  }, [focus, baseId]);

  const move = (index: number, delta: -1 | 1) => {
    const key = rows[index]?.key;
    if (!key) return;
    setRows(moveRow(rows, index, delta));
    setFocus({ key, dir: delta < 0 ? 'up' : 'down' });
    setAnnouncement(
      t('{{name}} moved to position {{position}} of {{count}}', {
        name: info(key).name,
        position: index + delta + 1,
        count: rows.length,
      }),
    );
  };

  const failed = (err: unknown) => {
    if (layoutUnavailable(err)) setUnavailable(true);
    else showProblem(err);
  };

  const save = async () => {
    if (!dirty || problem || pending) return;
    setUnavailable(false);
    try {
      const saved = await onSave(rows);
      setInitial(saved);
      setRows(saved);
      notify.success(savedMessage);
    } catch (err) {
      failed(err);
    }
  };

  const reset = async () => {
    setUnavailable(false);
    try {
      const defaults = await onReset();
      setInitial(defaults);
      setRows(defaults);
      notify.success(t('Default layout restored'));
    } catch (err) {
      failed(err);
      throw err; // keeps the confirm dialog open
    }
  };

  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            {dirty && (
              <Button variant="ghost" onClick={() => setRows(initial)}>
                <Undo2 />
                {t('Undo changes')}
              </Button>
            )}
            <Button variant="secondary" onClick={() => setConfirmReset(true)} disabled={pending}>
              <RotateCcw />
              {t('Reset to default')}
            </Button>
            <Button onClick={() => void save()} loading={pending} disabled={!dirty || !!problem}>
              {t('Save')}
            </Button>
          </>
        }
      />
      <div className="mb-4 space-y-2">
        {dirty && (
          <Badge tone="warning" role="status">
            {t('Unsaved changes')}
          </Badge>
        )}
        {dirty && problem && (
          <p role="alert" className="text-danger text-sm">
            {t(problem)}
          </p>
        )}
        {unavailable && (
          <div
            role="alert"
            className="border-danger/40 bg-danger-tint text-danger rounded-input border px-3 py-2 text-sm"
          >
            {t(
              'Saving the layout is not available yet: the server has not been updated. Your changes are kept on this page.',
            )}
          </div>
        )}
        {fallback && (
          <div
            role="status"
            className="rounded-input border-warning/40 bg-warning-tint text-warning border px-3 py-2 text-sm"
          >
            {t('The saved layout could not be loaded, so the defaults are shown.')}
          </div>
        )}
        <div className="bg-primary-tint text-primary-ink rounded-input flex gap-2 px-3 py-2 text-sm">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>{notes}</div>
        </div>
      </div>
      <Card className="p-0">
        <ol className="divide-border divide-y">
          {rows.map((row, index) => {
            const { name, icon: Icon, locked } = info(row.key);
            return (
              <li key={row.key} className={cn('flex flex-wrap items-center gap-3 p-3', row.hidden && 'bg-canvas')}>
                <div className="flex min-w-40 flex-1 items-center gap-2">
                  <span className="text-muted w-6 text-end text-xs tabular-nums" aria-hidden>
                    {index + 1}
                  </span>
                  {Icon && <Icon className="text-muted size-5 shrink-0" aria-hidden />}
                  <span className={cn('font-medium', row.hidden && 'text-muted line-through')}>{name}</span>
                </div>
                <Input
                  className="min-w-40 flex-1 basis-48"
                  value={row.label}
                  maxLength={labelMax}
                  placeholder={name}
                  aria-label={t('Custom name for {{name}}', { name })}
                  onChange={(e) => setRows(updateRow(rows, row.key, { label: e.target.value }))}
                />
                {sections && (
                  <Select
                    className="w-40"
                    value={row.section}
                    aria-label={t('Section for {{name}}', { name })}
                    onChange={(e) => setRows(updateRow(rows, row.key, { section: e.target.value as NavSection }))}
                  >
                    {sections.map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                  </Select>
                )}
                <label className="flex min-h-11 items-center gap-2 text-sm" title={locked}>
                  <Switch
                    checked={!row.hidden}
                    disabled={!!locked}
                    aria-describedby={locked ? `${baseId}-${row.key}-locked` : undefined}
                    onCheckedChange={(on) => setRows(updateRow(rows, row.key, { hidden: !on }))}
                    aria-label={t('Show {{name}}', { name })}
                  />
                  <span aria-hidden>{t('Show')}</span>
                </label>
                <div className="flex gap-1">
                  <Button
                    id={`${baseId}-${row.key}-up`}
                    variant="secondary"
                    size="icon"
                    disabled={index === 0}
                    aria-label={t('Move {{name}} up', { name })}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    id={`${baseId}-${row.key}-down`}
                    variant="secondary"
                    size="icon"
                    disabled={index === rows.length - 1}
                    aria-label={t('Move {{name}} down', { name })}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                </div>
                {locked && (
                  <p id={`${baseId}-${row.key}-locked`} className="text-muted w-full text-xs">
                    {locked}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </Card>
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t('Reset to default?')}
        description={t('The default order and names are restored and every item is shown again.')}
        confirmLabel={t('Reset to default')}
        onConfirm={reset}
      />
    </div>
  );
}
