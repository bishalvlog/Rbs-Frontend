import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MenuItemDto } from '@/api/types';
import { MenuGrid } from './MenuGrid';

const momo = {
  menuItemId: 1,
  code: 'M1',
  name: 'Chicken momo',
  price: 320,
  isAvailable: true,
  isVeg: false,
} as MenuItemDto;
const tea = { menuItemId: 2, code: 'T1', name: 'Masala tea', price: 90, isAvailable: true, isVeg: true } as MenuItemDto;

describe('MenuGrid', () => {
  it('shows a minus only on dishes with unsent quantity, and it takes one off', () => {
    const onRemove = vi.fn();
    const onAdd = vi.fn();
    render(
      <MenuGrid
        items={[momo, tea]}
        onAdd={onAdd}
        inCart={
          new Map([
            [1, 2],
            [2, 1],
          ])
        }
        unsent={new Map([[1, 2]])}
        onRemove={onRemove}
      />,
    );
    // tea is on the ticket but already sent: no minus
    expect(screen.queryByRole('button', { name: /Masala tea off the ticket/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Chicken momo off the ticket/ }));
    expect(onRemove).toHaveBeenCalledWith(momo);
    expect(onAdd).not.toHaveBeenCalled();
  });
});
