import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MenuModifierGroupDto } from '@/api/types';
import { groupProblems, modifierErrorLine } from '../modifiers';
import { ItemNoteDialog } from './ItemNoteDialog';

const groups: MenuModifierGroupDto[] = [
  {
    modifierGroupId: 1,
    name: 'Crust',
    minSelect: 1,
    maxSelect: 1,
    options: [
      { modifierId: 11, name: 'Thin', price: 0 },
      { modifierId: 12, name: 'Cheese burst', price: 120 },
    ],
  },
  {
    modifierGroupId: 2,
    name: 'Toppings',
    minSelect: 0,
    maxSelect: 2,
    options: [
      { modifierId: 21, name: 'Extra cheese', price: 60.5 },
      { modifierId: 22, name: 'Olives', price: 40 },
      { modifierId: 23, name: 'Jalapeño', price: 30 },
    ],
  },
];

describe('groupProblems', () => {
  it('reports groups below their minimum or above their maximum', () => {
    expect(groupProblems(groups, new Set())).toEqual([
      { modifierGroupId: 1, message: 'Choose an option for {{group}}', params: { group: 'Crust', n: 1 } },
    ]);
    expect(groupProblems(groups, new Set([11, 21, 22, 23]))).toEqual([
      { modifierGroupId: 2, message: 'Choose at most {{n}} for {{group}}', params: { group: 'Toppings', n: 2 } },
    ]);
    expect(groupProblems(groups, new Set([12, 21]))).toEqual([]);
  });
});

describe('modifierErrorLine', () => {
  it('finds the add-items line a 400 rejected for its add-ons', () => {
    const problem = { status: 400, title: 'Invalid', errors: { 'Items[1].ModifierIds': ['Choose a crust.'] } };
    expect(modifierErrorLine(problem)).toEqual({ index: 1, message: 'Choose a crust.' });
    expect(modifierErrorLine({ status: 400, title: 'Invalid', errors: { 'Items[0].Quantity': ['Bad'] } })).toBeNull();
    expect(modifierErrorLine({ status: 409, title: 'Conflict' })).toBeNull();
  });
});

describe('ItemNoteDialog (customise)', () => {
  it('blocks Add until required groups are chosen, limits checkboxes to the maximum and prices the line live', async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <ItemNoteDialog
        mode="add"
        name="Pizza"
        basePrice={500}
        groups={groups}
        value=""
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Customise Pizza' })).toBeInTheDocument();
    const add = screen.getByRole('button', { name: 'Add to order' });
    expect(add).toBeDisabled();
    expect(screen.getByText('Choose an option for Crust')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Cheese burst/ }));
    expect(add).toBeEnabled();
    await user.click(screen.getByRole('checkbox', { name: /Extra cheese/ }));
    await user.click(screen.getByRole('checkbox', { name: /Olives/ }));
    expect(screen.getByRole('checkbox', { name: /Jalapeño/ })).toBeDisabled();
    // 500 + 120 + 60.50 + 40
    expect(screen.getByText('Line price').nextSibling).toHaveTextContent('Rs. 720.50');

    await user.click(screen.getByRole('button', { name: 'No onion' }));
    await user.click(add);
    expect(onSave).toHaveBeenCalledWith({
      modifiers: [
        { modifierId: 12, name: 'Cheese burst', price: 120 },
        { modifierId: 21, name: 'Extra cheese', price: 60.5 },
        { modifierId: 22, name: 'Olives', price: 40 },
      ],
      note: 'No onion',
    });
  });

  it('edits the add-ons of a line not yet sent, starting from its current choices', async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <ItemNoteDialog
        name="Pizza"
        basePrice={500}
        quantity={2}
        groups={groups}
        modifiers={[{ modifierId: 11, name: 'Thin', price: 0 }]}
        value=""
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('radio', { name: /Thin/ })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /Cheese burst/ }));
    expect(screen.getByText('Line total (2 items)').nextSibling).toHaveTextContent('Rs. 1,240.00');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(onSave).toHaveBeenCalledWith({
      modifiers: [{ modifierId: 12, name: 'Cheese burst', price: 120 }],
      note: '',
    });
  });

  it('is just the note dialog for items without add-ons', async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(<ItemNoteDialog name="Coke" basePrice={60} value="" onSave={onSave} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Note for Coke' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'No ice');
    await user.click(screen.getByRole('button', { name: 'Save note' }));
    expect(onSave).toHaveBeenCalledWith({ modifiers: [], note: 'No ice' });
  });
});
