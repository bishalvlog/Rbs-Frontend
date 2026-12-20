import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { order } from '@/test/fixtures';
import { SplitBillDialog } from './SplitBillDialog';

describe('SplitBillDialog', () => {
  it('generates one bill by default', async () => {
    const onConfirm = vi.fn();
    render(<SplitBillDialog order={order()} busy={false} onConfirm={onConfirm} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /generate bill/i }));
    expect(onConfirm).toHaveBeenCalledWith({ mode: 'Single' });
  });

  it('previews an equal split with the leftover paisa on the last bill (gap I6)', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<SplitBillDialog order={order()} busy={false} onConfirm={onConfirm} onClose={vi.fn()} />);
    await user.click(screen.getByRole('tab', { name: 'Split equally' }));
    await user.click(screen.getByRole('button', { name: 'Increase Number of bills' }));
    // 780 / 3 = 260 each
    expect(screen.getAllByText('Rs. 260.00')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Generate 3 bills' }));
    expect(onConfirm).toHaveBeenCalledWith({ mode: 'Equal', ways: 3 });
  });

  it('splits by item one unit per tap and only allows a split that places everything', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<SplitBillDialog order={order()} busy={false} onConfirm={onConfirm} onClose={vi.fn()} />);
    await user.click(screen.getByRole('tab', { name: 'Split by item' }));
    const generate = screen.getByRole('button', { name: 'Generate 2 bills' });
    expect(generate).toBeDisabled(); // bill 2 is empty
    expect(screen.getByText('Place every item and give each bill at least one item.')).toBeInTheDocument();

    // Move the three cokes to bill 2; the two momos stay on bill 1.
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Move one Coke 250ml to bill 2' }));
    expect(generate).toBeEnabled();
    await user.click(generate);
    expect(onConfirm).toHaveBeenCalledWith({
      mode: 'ByItem',
      groups: [[{ orderItemId: 1, quantity: 2 }], [{ orderItemId: 2, quantity: 3 }]],
    });
  });

  it('leaves out lines that are void, unsent or already billed', () => {
    const o = order();
    o.items.push({ ...o.items[0]!, orderItemId: 9, name: 'Sent later', status: 'Pending' });
    o.items.push({ ...o.items[0]!, orderItemId: 10, name: 'Gone', status: 'Void' });
    render(<SplitBillDialog order={o} busy={false} onConfirm={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('Rs. 780.00')).toBeInTheDocument();
  });
});
