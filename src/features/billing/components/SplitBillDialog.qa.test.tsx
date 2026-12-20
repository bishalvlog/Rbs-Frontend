import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { order, orderItem } from '@/test/fixtures';
import { SplitBillDialog } from './SplitBillDialog';

describe('SplitBillDialog money (QA)', () => {
  it('prices add-on lines at base + add-ons, not double-counted', async () => {
    // Pizza 600 + 130 add-ons, x2: lineTotal 1,460 (unitPrice is the base price on an order line)
    const o = order({ items: [orderItem({ unitPrice: 600, modifiersTotal: 130, quantity: 2, lineTotal: 1460 })] });
    const user = userEvent.setup();
    render(<SplitBillDialog order={o} busy={false} onConfirm={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('Rs. 1,460.00')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Split by item' }));
    await user.click(screen.getByRole('button', { name: 'Move one Chicken momo to bill 2' }));
    // one unit each: 730 a bill
    expect(screen.getAllByText('Rs. 730.00').length).toBeGreaterThanOrEqual(2);
  });

  it('previews only what is left to bill after one of the split bills was voided', async () => {
    // 3 pizzas at 730 (with add-ons) = 2,190; 1 already on a live bill -> 2 left = 1,460 (BillingService.BuildGroups LineAmount)
    const o = order({
      items: [orderItem({ unitPrice: 600, modifiersTotal: 130, quantity: 3, lineTotal: 2190, billedQuantity: 1 })],
    });
    const user = userEvent.setup();
    render(<SplitBillDialog order={o} busy={false} onConfirm={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('Rs. 1,460.00')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Split equally' }));
    expect(screen.getAllByText('Rs. 730.00')).toHaveLength(2);
  });
});
