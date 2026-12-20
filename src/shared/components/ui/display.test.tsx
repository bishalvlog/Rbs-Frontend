import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { initials, ProgressBar, StatCard } from './display';
import { FilterPills, SegmentedControl } from './pills';

describe('design primitives', () => {
  it('takes up to two initials, also from Devanagari names', () => {
    expect(initials('Sita Gurung')).toBe('SG');
    expect(initials('  ram  ')).toBe('R');
    expect(initials('सीता गुरुङ थापा')).toBe('सग');
  });

  it('clamps the progress bar and exposes its value', () => {
    render(<ProgressBar value={15} max={10} label="Chicken stock" />);
    expect(screen.getByRole('progressbar', { name: 'Chicken stock' })).toHaveAttribute('aria-valuenow', '100');
  });

  it('shows a KPI with its note', () => {
    render(<StatCard label="Revenue" value="Rs. 84,250" note="12 bills" />);
    expect(screen.getByText('Rs. 84,250')).toBeInTheDocument();
    expect(screen.getByText('12 bills')).toBeInTheDocument();
  });

  it('marks the active filter pill and segment as pressed', async () => {
    const onPill = vi.fn();
    const onSeg = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <FilterPills
          label="Status"
          value="all"
          onChange={onPill}
          options={[
            { value: 'all', label: 'All', count: 8 },
            { value: 'paid', label: 'Paid', count: 4 },
          ]}
        />
        <SegmentedControl
          label="Period"
          value="today"
          onChange={onSeg}
          options={[
            { value: 'today', label: 'Today' },
            { value: 'week', label: 'Week' },
          ]}
        />
      </>,
    );
    expect(screen.getByRole('button', { name: /^All\s?8$/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /^Paid\s?4$/ }));
    expect(onPill).toHaveBeenCalledWith('paid');
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Week' }));
    expect(onSeg).toHaveBeenCalledWith('week');
  });
});
