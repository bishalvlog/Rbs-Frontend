import { bsMonthRange, toBs } from '@/shared/lib/dates';
import { periodRange, toSlices } from './ItemSalesPie';

const row = (item: string, quantity: number, net = quantity * 100) => ({
  code: item,
  item,
  category: 'Food',
  quantity,
  net,
});

describe('periodRange', () => {
  it('covers the day, the last 7 days, and the BS month so far', () => {
    expect(periodRange('daily', '2026-12-16')).toEqual({ from: '2026-12-16', to: '2026-12-16' });
    expect(periodRange('weekly', '2026-12-16')).toEqual({ from: '2026-12-10', to: '2026-12-16' });
    expect(periodRange('weekly', '2026-03-02')).toEqual({ from: '2026-02-24', to: '2026-03-02' });
    const bs = toBs('2026-12-16T12:00:00Z');
    expect(periodRange('monthly', '2026-12-16')).toEqual({
      from: bsMonthRange(bs.year, bs.month).from,
      to: '2026-12-16',
    });
  });
});

describe('toSlices', () => {
  it('ranks items by quantity and keeps up to six as their own slices', () => {
    const slices = toSlices([row('Momo', 3), row('Tea', 10), row('Chowmein', 5)], 'Other');
    expect(slices.map((s) => [s.name, s.quantity])).toEqual([
      ['Tea', 10],
      ['Chowmein', 5],
      ['Momo', 3],
    ]);
  });

  it('folds everything past the top five into one Other slice', () => {
    const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((n, i) => row(n, 10 - i, 100));
    const slices = toSlices(rows, 'Other');
    expect(slices).toHaveLength(6);
    expect(slices.slice(0, 5).map((s) => s.name)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(slices[5]).toMatchObject({ name: 'Other', quantity: 5 + 4, amount: 200, color: '#94a3b8' });
    expect(new Set(slices.slice(0, 5).map((s) => s.color)).size).toBe(5);
  });

  it('merges rows with the same item name and skips zero quantities', () => {
    const slices = toSlices([row('Tea', 2, 50), row('Tea', 1, 25), row('Water', 0)], 'Other');
    expect(slices).toEqual([expect.objectContaining({ name: 'Tea', quantity: 3, amount: 75 })]);
  });
});
