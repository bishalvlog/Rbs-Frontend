import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MenuModifierGroupDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Textarea } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/cn';
import type { CartModifier } from '@/stores/cartStore';
import { unitTotal } from '../cartTotals';
import { groupProblems, initialSelection, isSingle, maxOf, selectedModifiers } from '../modifiers';
import { ORDER_LIMITS } from '../schemas';

const QUICK = ['Less spicy', 'Extra spicy', 'No onion', 'No garlic', 'Pack to go', 'Serve first'];

export interface ItemChoice {
  modifiers: CartModifier[];
  note: string;
}

/**
 * Customise a line (add-ons) and its special instructions (printed on the KOT in large type). One dialog for both:
 * items without add-on groups get just the note. `mode` "add" is a new line; "edit" changes a line not yet sent.
 */
export function ItemNoteDialog({
  name,
  basePrice,
  quantity = 1,
  groups = [],
  modifiers = [],
  value,
  mode = 'edit',
  onSave,
  onClose,
}: {
  name: string;
  basePrice: number;
  quantity?: number;
  groups?: readonly MenuModifierGroupDto[];
  modifiers?: readonly CartModifier[];
  value: string;
  mode?: 'add' | 'edit';
  onSave: (choice: ItemChoice) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const uid = useId();
  const [note, setNote] = useState(value);
  const [selected, setSelected] = useState<Set<number>>(() => initialSelection(modifiers));
  const problems = useMemo(() => groupProblems(groups, selected), [groups, selected]);
  const chosen = useMemo(() => selectedModifiers(groups, selected), [groups, selected]);
  const unit = unitTotal({ unitPrice: basePrice, modifiers: chosen });
  const hasGroups = groups.length > 0;
  const blocked = problems.length > 0;

  const pick = (g: MenuModifierGroupDto, modifierId: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (isSingle(g)) for (const o of g.options) next.delete(o.modifierId);
      if (on) next.add(modifierId);
      else next.delete(modifierId);
      return next;
    });

  const unchanged =
    mode === 'edit' &&
    note.trim() === value.trim() &&
    chosen.map((m) => m.modifierId).join() === modifiers.map((m) => m.modifierId).join();

  const save = () => {
    if (blocked) return;
    if (!unchanged) onSave({ modifiers: chosen, note: note.trim() });
    onClose();
  };

  const rule = (g: MenuModifierGroupDto) => {
    const max = maxOf(g);
    if (g.minSelect >= 1 && g.minSelect === max)
      return max === 1 ? t('Required · choose 1') : t('Required · choose {{n}}', { n: max });
    if (g.minSelect >= 1) return t('Required · choose {{min}} to {{max}}', { min: g.minSelect, max });
    return max === 1 ? t('Optional · choose 1') : t('Optional · up to {{n}}', { n: max });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size={hasGroups ? 'md' : 'sm'}
        sheet
        title={hasGroups ? t('Customise {{name}}', { name }) : t('Note for {{name}}', { name })}
      >
        {hasGroups && (
          <div className="mb-4 space-y-4">
            {groups.map((g) => {
              const count = g.options.filter((o) => selected.has(o.modifierId)).length;
              const single = isSingle(g);
              const full = !single && count >= maxOf(g);
              const problem = problems.find((p) => p.modifierGroupId === g.modifierGroupId);
              const errId = `${uid}-g${g.modifierGroupId}-err`;
              return (
                <fieldset
                  key={g.modifierGroupId}
                  className="border-border rounded-card border p-3"
                  aria-describedby={problem ? errId : undefined}
                >
                  <legend className="px-1 font-semibold">
                    {g.name} <span className="text-muted text-xs font-normal">· {rule(g)}</span>
                  </legend>
                  <div className="mt-1 grid gap-1">
                    {single && g.minSelect < 1 && (
                      <label className="hover:bg-canvas rounded-input flex min-h-11 cursor-pointer items-center gap-3 px-2">
                        <input
                          type="radio"
                          name={`${uid}-g${g.modifierGroupId}`}
                          className="accent-primary size-5"
                          checked={count === 0}
                          onChange={() => g.options.forEach((o) => pick(g, o.modifierId, false))}
                        />
                        <span className="flex-1">{t('None')}</span>
                      </label>
                    )}
                    {g.options.map((o) => {
                      const checked = selected.has(o.modifierId);
                      const disabled = !checked && full;
                      return (
                        <label
                          key={o.modifierId}
                          className={cn(
                            'hover:bg-canvas rounded-input flex min-h-11 cursor-pointer items-center gap-3 px-2',
                            disabled && 'cursor-not-allowed opacity-50',
                          )}
                        >
                          <input
                            type={single ? 'radio' : 'checkbox'}
                            name={`${uid}-g${g.modifierGroupId}`}
                            className="accent-primary size-5"
                            checked={checked}
                            disabled={disabled}
                            onChange={(e) => pick(g, o.modifierId, e.target.checked)}
                          />
                          <span className="flex-1">{o.name}</span>
                          {o.price !== 0 && <Money value={o.price} signed className="text-muted text-sm" />}
                        </label>
                      );
                    })}
                  </div>
                  {problem && (
                    <p id={errId} className="text-danger mt-1 text-sm">
                      {t(problem.message, problem.params)}
                    </p>
                  )}
                </fieldset>
              );
            })}
          </div>
        )}
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <Button
              key={q}
              size="sm"
              variant="secondary"
              onClick={() => setNote((n) => (n ? `${n}, ${t(q)}` : t(q)).slice(0, ORDER_LIMITS.note))}
            >
              {t(q)}
            </Button>
          ))}
        </div>
        <Textarea
          aria-label={t('Note')}
          value={note}
          maxLength={ORDER_LIMITS.note}
          onChange={(e) => setNote(e.target.value)}
          autoFocus={!hasGroups}
        />
        {hasGroups && (
          <div className="mt-3 flex items-center justify-between text-sm" aria-live="polite">
            <span>{quantity > 1 ? t('Price per item') : t('Line price')}</span>
            <Money value={unit} className="text-base font-semibold" />
          </div>
        )}
        {hasGroups && quantity > 1 && (
          <div className="text-muted flex items-center justify-between text-sm">
            <span>{t('Line total ({{n}} items)', { n: quantity })}</span>
            <Money value={unit.times(quantity)} />
          </div>
        )}
        {blocked && (
          <p id={`${uid}-blocked`} className="text-danger mt-2 text-sm" role="status">
            {t('Choose the required add-ons first.')}
          </p>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={save} disabled={blocked} aria-describedby={blocked ? `${uid}-blocked` : undefined}>
            {mode === 'add' ? t('Add to order') : hasGroups ? t('Update') : t('Save note')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
