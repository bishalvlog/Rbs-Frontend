import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import type { ModifierGroupAdminDto } from '../api';
import { ModifierGroupDialog } from './ModifierGroupDialog';

const group: ModifierGroupAdminDto = {
  modifierGroupId: 4,
  name: 'Toppings',
  minSelect: 0,
  maxSelect: 2,
  sortOrder: 1,
  isActive: true,
  options: [
    { modifierId: 41, name: 'Olives', price: 40, sortOrder: 1, isActive: true },
    { modifierId: 40, name: 'Extra cheese', price: 60, sortOrder: 0, isActive: true },
  ],
};

describe('ModifierGroupDialog', () => {
  it('creates a group with options in the order shown', async () => {
    let body: unknown;
    server.use(
      http.post(apiUrl('/menu/modifier-groups'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...group, modifierGroupId: 9 });
      }),
    );
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ModifierGroupDialog nextSortOrder={3} onClose={onClose} />);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Crust');
    const max = screen.getByRole('spinbutton', { name: 'Maximum to choose' });
    await user.clear(max);
    await user.type(max, '1');
    const min = screen.getByRole('spinbutton', { name: 'Minimum to choose' });
    await user.clear(min);
    await user.type(min, '1');
    await user.type(screen.getByRole('textbox', { name: 'Option name' }), 'Thin');
    await user.click(screen.getByRole('button', { name: 'Add option' }));
    await user.type(screen.getAllByRole('textbox', { name: 'Option name' })[1]!, 'Cheese burst');
    const price = screen.getAllByRole('spinbutton', { name: 'Price (Rs)' })[1]!;
    await user.clear(price);
    await user.type(price, '120');
    await user.click(screen.getByRole('button', { name: 'Move option 2 up' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(body).toEqual({
      name: 'Crust',
      minSelect: 1,
      maxSelect: 1,
      sortOrder: 3,
      isActive: true,
      options: [
        { modifierId: null, name: 'Cheese burst', price: 120, sortOrder: 0, isActive: true },
        { modifierId: null, name: 'Thin', price: 0, sortOrder: 1, isActive: true },
      ],
    });
  });

  it('rejects a minimum above the maximum', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ModifierGroupDialog group={group} nextSortOrder={0} onClose={vi.fn()} />);
    const min = screen.getByRole('spinbutton', { name: 'Minimum to choose' });
    await user.clear(min);
    await user.type(min, '3');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Minimum cannot be more than maximum')).toBeInTheDocument();
  });

  it('updates an existing group keeping option ids, sorted by their sort order', async () => {
    let body: { options: { modifierId: number | null; name: string }[] } | undefined;
    server.use(
      http.put(apiUrl('/menu/modifier-groups/4'), async ({ request }) => {
        body = (await request.json()) as typeof body;
        return HttpResponse.json(group);
      }),
    );
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ModifierGroupDialog group={group} nextSortOrder={0} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Remove option 2' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(body?.options).toEqual([expect.objectContaining({ modifierId: 40, name: 'Extra cheese', sortOrder: 0 })]);
  });
});
