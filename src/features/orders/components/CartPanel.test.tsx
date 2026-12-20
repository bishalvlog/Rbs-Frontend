import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CartLine } from '@/stores/cartStore';
import { order, orderItem } from '@/test/fixtures';
import { CartPanel } from './CartPanel';

const newLine = (over: Partial<CartLine> = {}): CartLine => ({
  clientLineId: 'c1',
  menuItemId: 12,
  code: 'THALI',
  name: 'Veg thali',
  unitPrice: 450,
  quantity: 1,
  note: '',
  modifiers: [],
  serviceChargeable: true,
  vatable: true,
  ...over,
});

const handlers = () => ({ onQuantity: vi.fn(), onNote: vi.fn(), onRemove: vi.fn(), onVoid: vi.fn() });

describe('CartPanel', () => {
  it('separates lines sent to the kitchen from new lines on this device', () => {
    render(<CartPanel order={order()} lines={[newLine()]} rates={null} {...handlers()} actions={null} />);
    const sent = screen.getByRole('region', { name: 'Sent to kitchen' });
    expect(within(sent).getByText(/Chicken momo/)).toBeInTheDocument();
    expect(within(sent).getAllByText(/KOT KOT-0005/)).toHaveLength(2);
    const fresh = screen.getByRole('region', { name: 'New, not sent' });
    expect(within(fresh).getByText('Veg thali')).toBeInTheDocument();
  });

  it('previews totals with service charge only on chargeable lines and VAT on taxed lines', () => {
    // momo 600 (SC, VAT) + coke 180 (no SC, VAT) + thali 450 (SC, VAT)
    render(
      <CartPanel
        order={order()}
        lines={[newLine()]}
        rates={{ serviceChargePct: 10, vatPct: 13 }}
        {...handlers()}
        actions={null}
      />,
    );
    const totals = screen.getByText('Estimated total').parentElement!;
    // SC = 105; taxable = 1230 + 105 = 1335; VAT = 173.55; total = 1508.55 -> 1509
    expect(totals).toHaveTextContent('Rs. 1,509.00');
    expect(screen.getByText('Service charge 10%').nextSibling).toHaveTextContent('Rs. 105.00');
  });

  it('changes quantity, adds a note and removes new lines', async () => {
    const h = handlers();
    const user = userEvent.setup();
    render(
      <CartPanel order={order({ items: [] })} lines={[newLine({ quantity: 2 })]} rates={null} {...h} actions={null} />,
    );
    await user.click(screen.getByRole('button', { name: 'Increase Quantity of Veg thali' }));
    expect(h.onQuantity).toHaveBeenCalledWith(expect.objectContaining({ clientLineId: 'c1' }), 3);
    await user.click(screen.getByRole('button', { name: 'Add note to Veg thali' }));
    expect(h.onNote).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Remove Veg thali' }));
    expect(h.onRemove).toHaveBeenCalledOnce();
  });

  it('offers void only on sent lines that are not billed yet', async () => {
    const h = handlers();
    const user = userEvent.setup();
    const items = [
      orderItem(),
      orderItem({ orderItemId: 3, name: 'Fried rice', billedQuantity: 1 }),
      orderItem({ orderItemId: 4, name: 'Old soup', status: 'Void', voidReason: 'Guest left' }),
    ];
    render(<CartPanel order={order({ items })} lines={[]} rates={null} {...h} actions={null} />);
    expect(screen.queryByRole('button', { name: 'Void Fried rice' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Void Old soup' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Void Chicken momo' }));
    expect(h.onVoid).toHaveBeenCalledWith(expect.objectContaining({ orderItemId: 1 }));
    expect(screen.getByText('Tap menu items to add them.')).toBeInTheDocument();
  });
});
