import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MenuCategoryDto, MenuItemDto } from '@/api/types';
import { MenuSearch } from './MenuSearch';

const item = (over: Partial<MenuItemDto>): MenuItemDto => ({
  menuItemId: 1,
  categoryId: 1,
  code: 'MOMO',
  name: 'Chicken momo',
  price: 300,
  kitchenStationId: 1,
  kitchenStationCode: 'KIT',
  isVeg: false,
  isServiceChargeable: true,
  isAvailable: true,
  sortOrder: 0,
  hasRecipe: false,
  ...over,
});

const categories: MenuCategoryDto[] = [
  {
    categoryId: 1,
    name: 'Snacks',
    sortOrder: 0,
    isActive: true,
    items: [
      item({}),
      item({
        menuItemId: 2,
        code: 'PIZ',
        name: 'Margherita pizza',
        price: 650,
        isVeg: true,
        modifierGroups: [
          {
            modifierGroupId: 1,
            name: 'Crust',
            minSelect: 1,
            maxSelect: 1,
            options: [{ modifierId: 1, name: 'Thin', price: 0 }],
          },
        ],
      }),
    ],
  },
  {
    categoryId: 2,
    name: 'Drinks',
    sortOrder: 1,
    isActive: true,
    items: [item({ menuItemId: 3, code: 'LASSI', name: 'Lassi', price: 150, isAvailable: false })],
  },
  {
    categoryId: 3,
    name: 'Hidden',
    sortOrder: 2,
    isActive: false,
    items: [item({ menuItemId: 4, code: 'OLD', name: 'Old soup' })],
  },
];

describe('MenuSearch', () => {
  it('lists the whole active menu by category with code, category and price, and adds with Enter', async () => {
    const onAdd = vi.fn();
    const user = userEvent.setup();
    render(<MenuSearch categories={categories} onAdd={onAdd} onUnavailable={vi.fn()} onEnter={vi.fn()} />);
    const box = screen.getByRole('combobox', { name: 'Search menu or type an item code' });
    await user.click(box);
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText('Old soup')).not.toBeInTheDocument();
    await user.type(box, 'piz');
    const option = screen.getByRole('option', { name: /Margherita pizza/ });
    expect(option).toHaveTextContent('#PIZ · Snacks · Add-ons');
    expect(option).toHaveTextContent('Rs. 650.00');
    await user.keyboard('{Enter}');
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ menuItemId: 2 }));
    expect(box).toHaveFocus();
  });

  it('warns instead of adding a sold-out (86) item', async () => {
    const onAdd = vi.fn();
    const onUnavailable = vi.fn();
    const user = userEvent.setup();
    render(<MenuSearch categories={categories} onAdd={onAdd} onUnavailable={onUnavailable} onEnter={vi.fn()} />);
    await user.type(screen.getByRole('combobox'), 'lassi{Enter}');
    expect(onUnavailable).toHaveBeenCalledWith(expect.objectContaining({ menuItemId: 3 }));
    expect(onAdd).not.toHaveBeenCalled();
  });
});
