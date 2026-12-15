import { http } from '@/api/client';
import type { InventoryItemDto, KitchenStationDto, MenuCategoryDto, MenuItemDto, RecipeDto, TaxDto } from '@/api/types';

export interface CategoryInput {
  name: string;
  parentCategoryId: number | null;
  sortOrder: number;
  isActive: boolean;
}

export interface MenuItemInput {
  categoryId: number;
  code: string;
  name: string;
  description: string | null;
  price: number;
  taxId: number | null;
  kitchenStationId: number;
  isVeg: boolean;
  isServiceChargeable: boolean;
  isAvailable: boolean;
  imageUrl: string | null;
  sortOrder: number;
}

export const menuApi = {
  categories: () => http.get<MenuCategoryDto[]>('/menu/categories'),
  saveCategory: (id: number | undefined, body: CategoryInput) =>
    id ? http.put<MenuCategoryDto>(`/menu/categories/${id}`, body) : http.post<MenuCategoryDto>('/menu/categories', body),
  deleteCategory: (id: number) => http.delete<void>(`/menu/categories/${id}`),
  reorderCategories: (ids: number[]) => http.put<void>('/menu/categories/order', { ids }),
  saveItem: (id: number | undefined, body: MenuItemInput) => (id ? http.put<MenuItemDto>(`/menu/items/${id}`, body) : http.post<MenuItemDto>('/menu/items', body)),
  deleteItem: (id: number) => http.delete<void>(`/menu/items/${id}`),
  reorderItems: (ids: number[]) => http.put<void>('/menu/items/order', { ids }),
  setAvailability: (id: number, isAvailable: boolean) => http.patch<void>(`/menu/items/${id}/availability`, { isAvailable }),
  recipe: (id: number) => http.get<RecipeDto>(`/menu/items/${id}/recipe`),
  saveRecipe: (id: number, lines: { inventoryItemId: number; quantityPerServing: number }[]) => http.put<RecipeDto>(`/menu/items/${id}/recipe`, { lines }),
  taxes: () => http.get<TaxDto[]>('/taxes'),
  stations: () => http.get<KitchenStationDto[]>('/kitchen-stations/active'),
  stock: () => http.get<InventoryItemDto[]>('/inventory/items'),
};
