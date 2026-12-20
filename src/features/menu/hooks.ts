import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { REFERENCE_STALE_MS } from '@/api/polling';
import { qk } from '@/api/queryKeys';
import { menuApi, type CategoryInput, type MenuItemInput, type ModifierGroupInput } from './api';

// Menu, taxes and stations change only from the admin screens, whose mutations invalidate them.
const TEN_MIN = 10 * 60_000;

export const useMenuAdmin = () =>
  useQuery({ queryKey: qk.menu.categories(), queryFn: menuApi.categories, staleTime: TEN_MIN });
export const useTaxes = () => useQuery({ queryKey: qk.taxes, queryFn: menuApi.taxes, staleTime: REFERENCE_STALE_MS });
export const useActiveStations = () =>
  useQuery({ queryKey: qk.activeStations, queryFn: menuApi.stations, staleTime: REFERENCE_STALE_MS });
export const useStockItems = () => useQuery({ queryKey: qk.inventory.items({}), queryFn: menuApi.stock });
export const useModifierGroups = () =>
  useQuery({ queryKey: qk.menu.modifierGroups(), queryFn: menuApi.modifierGroups, staleTime: TEN_MIN });
export const useRecipe = (id: number) => useQuery({ queryKey: qk.menu.recipe(id), queryFn: () => menuApi.recipe(id) });

function useMenuMutation<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: qk.menu.all }) });
}

export const useSaveCategory = () =>
  useMenuMutation(({ id, body }: { id?: number; body: CategoryInput }) => menuApi.saveCategory(id, body));
export const useDeleteCategory = () => useMenuMutation((id: number) => menuApi.deleteCategory(id));
export const useReorderCategories = () => useMenuMutation((ids: number[]) => menuApi.reorderCategories(ids));
export const useSaveItem = () =>
  useMenuMutation(({ id, body }: { id?: number; body: MenuItemInput }) => menuApi.saveItem(id, body));
// saving or deleting a group also refreshes the POS menu, whose items carry their groups
export const useSaveModifierGroup = () =>
  useMenuMutation(({ id, body }: { id?: number; body: ModifierGroupInput }) => menuApi.saveModifierGroup(id, body));
export const useDeleteModifierGroup = () => useMenuMutation((id: number) => menuApi.deleteModifierGroup(id));
export const useDeleteItem = () => useMenuMutation((id: number) => menuApi.deleteItem(id));
export const useReorderItems = () => useMenuMutation((ids: number[]) => menuApi.reorderItems(ids));
export const useSetAvailability = () =>
  useMenuMutation(({ id, isAvailable }: { id: number; isAvailable: boolean }) =>
    menuApi.setAvailability(id, isAvailable),
  );
export const useSaveRecipe = () =>
  useMenuMutation(({ id, lines }: { id: number; lines: { inventoryItemId: number; quantityPerServing: number }[] }) =>
    menuApi.saveRecipe(id, lines),
  );

/** Moves one id up or down in an ordered list; returns null when it is already at the edge. */
export function moveId(ids: number[], id: number, dir: -1 | 1): number[] | null {
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  const next = [...ids];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}
