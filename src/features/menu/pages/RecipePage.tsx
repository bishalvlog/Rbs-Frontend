import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { Card } from '@/shared/components/ui/misc';
import { dec, round2 } from '@/shared/lib/decimal';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { useRecipe, useSaveRecipe, useStockItems } from '../hooks';

interface Line {
  key: string;
  inventoryItemId: string;
  quantity: string;
}

let seq = 0;
const nextKey = () => `l${++seq}`;

/** Recipe / bill of materials (FR-MNU-04, FR-INV-02): ingredients per serving and the live cost per plate. */
export function Component() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const recipe = useRecipe(id);
  const stock = useStockItems();
  const save = useSaveRecipe();
  const toLines = (r: NonNullable<typeof recipe.data>): Line[] =>
    r.lines.map((l) => ({
      key: nextKey(),
      inventoryItemId: String(l.inventoryItemId),
      quantity: String(l.quantityPerServing),
    }));
  const [lines, setLines] = useState<Line[]>(() => (recipe.data ? toLines(recipe.data) : []));
  const [touched, setTouched] = useState(false);
  // Load the saved recipe whenever a fresh copy arrives, unless the user is editing (state adjusted during render).
  const [seen, setSeen] = useState(recipe.data);
  if (recipe.data !== seen) {
    setSeen(recipe.data);
    if (recipe.data && !touched) setLines(toLines(recipe.data));
  }

  const byId = useMemo(() => new Map((stock.data ?? []).map((s) => [String(s.inventoryItemId), s])), [stock.data]);
  const cost = lines.reduce((sum, l) => {
    const s = byId.get(l.inventoryItemId);
    const q = Number(l.quantity);
    return s && q > 0 ? sum.plus(dec(s.averageCost).times(q)) : sum;
  }, dec(0));
  const price = recipe.data?.price ?? 0;
  const foodCostPct = price > 0 ? round2(cost.div(price).times(100)).toNumber() : null;

  const ids = lines.map((l) => l.inventoryItemId).filter(Boolean);
  const duplicate = ids.length !== new Set(ids).size;
  // SaveRecipeRequestValidator (MenuDtos.cs:44-55): quantity > 0 with at most 3 decimals
  const invalid = lines.some((l) => {
    const q = Number(l.quantity);
    return !l.inventoryItemId || !(q > 0) || Math.round(q * 1000) !== q * 1000;
  });
  const edit = (key: string, patch: Partial<Line>) => {
    setTouched(true);
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const submit = async () => {
    try {
      await save.mutateAsync({
        id,
        lines: lines.map((l) => ({
          inventoryItemId: Number(l.inventoryItemId),
          quantityPerServing: Number(l.quantity),
        })),
      });
      setTouched(false);
      notify.success(t('Recipe saved'));
    } catch (e) {
      showProblem(e);
    }
  };

  if (recipe.isLoading || stock.isLoading) return <LoadingState />;
  if (recipe.error || !recipe.data) return <ErrorState problem={recipe.error} onRetry={() => void recipe.refetch()} />;

  return (
    <div className="max-w-4xl">
      <Button variant="link" asChild className="mb-2 px-0">
        <Link to="/menu">
          <ArrowLeft />
          {t('Back to menu')}
        </Link>
      </Button>
      <PageHeader
        title={t('Recipe: {{name}}', { name: recipe.data.menuItemName })}
        description={t(
          'Ingredients used for one serving. Stock is deducted by these quantities when the bill is paid.',
        )}
      />
      <Card className="p-0">
        <table className="w-full text-sm">
          <thead className="border-border text-muted border-b text-start">
            <tr>
              <th scope="col" className="p-3 text-start font-medium">
                {t('Ingredient')}
              </th>
              <th scope="col" className="w-40 p-3 text-start font-medium">
                {t('Quantity per serving')}
              </th>
              <th scope="col" className="w-32 p-3 text-end font-medium">
                {t('Avg cost')}
              </th>
              <th scope="col" className="w-32 p-3 text-end font-medium">
                {t('Line cost')}
              </th>
              <th scope="col" className="w-12 p-3">
                <span className="sr-only">{t('Remove')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const s = byId.get(l.inventoryItemId);
              const q = Number(l.quantity);
              return (
                <tr key={l.key} className="border-border border-b">
                  <td className="p-2">
                    <Select
                      aria-label={t('Ingredient {{n}}', { n: i + 1 })}
                      value={l.inventoryItemId}
                      onChange={(e) => edit(l.key, { inventoryItemId: e.target.value })}
                    >
                      <option value="">{t('Choose…')}</option>
                      {(stock.data ?? []).map((x) => (
                        <option key={x.inventoryItemId} value={x.inventoryItemId}>
                          {x.name} ({x.unit})
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="p-2">
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={t('Quantity for ingredient {{n}}', { n: i + 1 })}
                        aria-invalid={!(q > 0) || undefined}
                        inputMode="decimal"
                        type="number"
                        min="0"
                        step="0.001"
                        value={l.quantity}
                        onChange={(e) => edit(l.key, { quantity: e.target.value })}
                      />
                      <span className="text-muted">{s?.unit}</span>
                    </div>
                  </td>
                  <td className="p-2 text-end">{s ? <Money value={s.averageCost} /> : '—'}</td>
                  <td className="p-2 text-end">
                    {s && q > 0 ? <Money value={round2(dec(s.averageCost).times(q)).toNumber()} /> : '—'}
                  </td>
                  <td className="p-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t('Remove ingredient {{n}}', { n: i + 1 })}
                      onClick={() => {
                        setTouched(true);
                        setLines((ls) => ls.filter((x) => x.key !== l.key));
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
          <Button
            variant="secondary"
            onClick={() => {
              setTouched(true);
              setLines((ls) => [...ls, { key: nextKey(), inventoryItemId: '', quantity: '' }]);
            }}
          >
            <Plus />
            {t('Add ingredient')}
          </Button>
          <dl className="flex gap-6 text-sm">
            <div>
              <dt className="text-muted">{t('Selling price')}</dt>
              <dd className="font-medium">
                <Money value={price} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t('Cost per plate')}</dt>
              <dd className="text-lg font-semibold" aria-live="polite">
                <Money value={round2(cost).toNumber()} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t('Food cost')}</dt>
              <dd className="font-medium">{foodCostPct === null ? '—' : `${foodCostPct}%`}</dd>
            </div>
          </dl>
        </div>
      </Card>
      {duplicate && (
        <p className="text-danger mt-2 text-sm" role="alert">
          {t('Each ingredient can appear only once.')}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button
          variant="secondary"
          disabled={!touched}
          onClick={() => {
            setTouched(false);
            setLines(toLines(recipe.data!));
          }}
        >
          {t('Discard changes')}
        </Button>
        <Button disabled={!touched || invalid || duplicate} loading={save.isPending} onClick={() => void submit()}>
          {t('Save recipe')}
        </Button>
      </div>
    </div>
  );
}
