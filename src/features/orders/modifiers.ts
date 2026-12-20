import { isProblem } from '@/api/problem';
import type { MenuItemDto, MenuModifierGroupDto } from '@/api/types';
import type { CartModifier } from '@/stores/cartStore';

/** Add-on groups of an item that have something to choose. */
export const groupsOf = (item: Pick<MenuItemDto, 'modifierGroups'>): MenuModifierGroupDto[] =>
  (item.modifierGroups ?? []).filter((g) => g.options.length > 0);

/** maxSelect of 0 or less means "no limit" (defensive: the API should always send at least 1). */
export const maxOf = (g: Pick<MenuModifierGroupDto, 'maxSelect' | 'options'>) =>
  g.maxSelect > 0 ? Math.min(g.maxSelect, g.options.length) : g.options.length;

/** One choice only: shown as radio buttons. */
export const isSingle = (g: Pick<MenuModifierGroupDto, 'maxSelect'>) => g.maxSelect === 1;

export interface GroupProblem {
  modifierGroupId: number;
  /** i18n key */
  message: string;
  params: Record<string, string | number>;
}

/** Groups whose selection is outside minSelect..maxSelect; empty when the line can be added. */
export function groupProblems(groups: readonly MenuModifierGroupDto[], selected: ReadonlySet<number>): GroupProblem[] {
  const out: GroupProblem[] = [];
  for (const g of groups) {
    const count = g.options.filter((o) => selected.has(o.modifierId)).length;
    const min = Math.min(g.minSelect, g.options.length);
    if (count < min)
      out.push({
        modifierGroupId: g.modifierGroupId,
        message: min === 1 ? 'Choose an option for {{group}}' : 'Choose at least {{n}} for {{group}}',
        params: { group: g.name, n: min },
      });
    else if (count > maxOf(g))
      out.push({
        modifierGroupId: g.modifierGroupId,
        message: 'Choose at most {{n}} for {{group}}',
        params: { group: g.name, n: maxOf(g) },
      });
  }
  return out;
}

/** The chosen options as cart modifiers, in menu order (group, then option). */
export function selectedModifiers(
  groups: readonly MenuModifierGroupDto[],
  selected: ReadonlySet<number>,
): CartModifier[] {
  return groups.flatMap((g) =>
    g.options
      .filter((o) => selected.has(o.modifierId))
      .map((o) => ({ modifierId: o.modifierId, name: o.name, price: o.price })),
  );
}

/** Selection the dialog starts from: the line's current add-ons (none for a new line, so every choice is deliberate). */
export const initialSelection = (modifiers: readonly Pick<CartModifier, 'modifierId'>[]) =>
  new Set(modifiers.map((m) => m.modifierId));

/**
 * The add-items line a 400 rejected for its add-ons (ProblemDetails key `Items[i].ModifierIds`), with the server's
 * message, so the POS can reopen that line's customise dialog. Null for any other error.
 */
export function modifierErrorLine(error: unknown): { index: number; message: string } | null {
  if (!isProblem(error) || error.status !== 400) return null;
  for (const [key, messages] of Object.entries(error.errors ?? {})) {
    const m = /^items\[(\d+)\]\.modifierIds$/i.exec(key);
    if (m) return { index: Number(m[1]), message: messages[0] ?? '' };
  }
  return null;
}
