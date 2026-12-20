import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KotDto } from '@/api/types';
import { useNow } from '@/shared/hooks';
import { kot } from '@/test/fixtures';
import { formatClock, kotTimer } from '../timer';
import { KotCard, type Ageing } from './KotCard';

const ageing = { amber: 10, red: 20 };
const at = (minutes: number) => new Date(new Date('2026-12-10T06:00:00Z').getTime() + minutes * 60_000);

describe('KotCard', () => {
  it('shows the ticket and offers the next status', async () => {
    const onAdvance = vi.fn();
    render(<KotCard kot={kot()} now={at(3)} ageing={ageing} onAdvance={onAdvance} onPrint={vi.fn()} />);
    const card = screen.getByRole('article', { name: 'KOT KOT-0005' });
    expect(card).toHaveTextContent('Chicken momo');
    expect(card).toHaveTextContent('Extra spicy');
    expect(card).toHaveTextContent('T3');
    await userEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(onAdvance).toHaveBeenCalledOnce();
  });

  it('ages from fresh to amber to red using the outlet thresholds', () => {
    const { container, rerender } = render(
      <KotCard kot={kot()} now={at(5)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />,
    );
    expect(container.querySelector('.bg-age-fresh')).not.toBeNull();
    rerender(<KotCard kot={kot()} now={at(12)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(container.querySelector('.bg-age-warn')).not.toBeNull();
    rerender(<KotCard kot={kot()} now={at(25)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(container.querySelector('.bg-age-late')).not.toBeNull();
  });

  it('labels the action for each status', () => {
    const { rerender } = render(
      <KotCard kot={kot({ status: 'Preparing' })} now={at(1)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: /ready/i })).toBeInTheDocument();
    rerender(
      <KotCard kot={kot({ status: 'Ready' })} now={at(1)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: /served/i })).toBeInTheDocument();
  });

  it('marks cancellation tickets so the cook stops preparing', () => {
    render(
      <KotCard
        kot={kot({
          isCancellation: true,
          items: [{ orderItemId: 1, name: 'Chicken momo', quantity: 1, specialInstructions: null, isVoid: true }],
        })}
        now={at(1)}
        ageing={ageing}
        onAdvance={vi.fn()}
        onPrint={vi.fn()}
      />,
    );
    expect(screen.getByRole('article')).toHaveTextContent(/void/i);
    expect(screen.getByRole('button', { name: /acknowledge/i })).toBeInTheDocument();
  });
});

/** A KOT created at 06:00 UTC, due at 06:10 (10 minutes of prep). */
const timed = (over: Partial<KotDto> = {}) => kot({ estimatedReadyAt: '2026-12-10T06:10:00Z', ...over });
const secs = (s: number) => new Date(new Date('2026-12-10T06:00:00Z').getTime() + s * 1000);

/** The page's single clock driving a card, as KitchenPage does. */
function Board({ k, ageing: a }: { k: KotDto; ageing: Ageing }) {
  const now = useNow(1000);
  return <KotCard kot={k} now={now} ageing={a} onAdvance={vi.fn()} onPrint={vi.fn()} />;
}

describe('KotCard countdown (estimated ready time)', () => {
  afterEach(() => vi.useRealTimers());

  it('counts down each second from one shared clock, neutral while time is left', () => {
    vi.useFakeTimers();
    vi.setSystemTime(secs(150)); // 2:30 in, 7:30 left
    render(<Board k={timed()} ageing={ageing} />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('Ready in 07:30');
    expect(timer).toHaveAttribute('data-tone', 'ok');
    expect(screen.getByRole('progressbar', { name: 'Preparation time used' })).toHaveAttribute('aria-valuenow', '25');
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('timer')).toHaveTextContent('Ready in 07:29');
    act(() => vi.advanceTimersByTime(29_000));
    expect(screen.getByRole('timer')).toHaveTextContent('Ready in 07:00');
  });

  it('turns amber in the last 2 minutes, then red with how late it is once overdue', () => {
    vi.useFakeTimers();
    vi.setSystemTime(secs(8 * 60 - 1)); // 2:01 left
    render(<Board k={timed()} ageing={ageing} />);
    expect(screen.getByRole('timer')).toHaveAttribute('data-tone', 'ok');
    act(() => vi.advanceTimersByTime(1000)); // 2:00 left
    expect(screen.getByRole('timer')).toHaveAttribute('data-tone', 'warn');
    expect(screen.getByRole('timer')).toHaveTextContent('Ready in 02:00');
    act(() => vi.advanceTimersByTime(120_000)); // due now
    expect(screen.getByRole('timer')).toHaveAttribute('data-tone', 'late');
    act(() => vi.advanceTimersByTime(3 * 60_000)); // 3 min late
    expect(screen.getByRole('timer')).toHaveTextContent('Late by 3 min');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('turns amber when under 20% of a long estimate is left', () => {
    const long = { estimatedReadyAt: '2026-12-10T07:00:00Z' }; // 60 min of prep
    expect(kotTimer({ ...timed(long) }, secs(47 * 60))?.tone).toBe('ok'); // 13 min left (21.7%)
    expect(kotTimer({ ...timed(long) }, secs(49 * 60))?.tone).toBe('warn'); // 11 min left (18.3%)
  });

  it('keeps the age display without an estimate, for cancellations and once ready', () => {
    const { rerender } = render(
      <KotCard
        kot={kot({ estimatedReadyAt: null })}
        now={at(3)}
        ageing={ageing}
        onAdvance={vi.fn()}
        onPrint={vi.fn()}
      />,
    );
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getByText('3 min')).toBeInTheDocument();
    rerender(
      <KotCard kot={timed({ status: 'Ready' })} now={at(3)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />,
    );
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    rerender(
      <KotCard
        kot={timed({ isCancellation: true })}
        now={at(3)}
        ageing={ageing}
        onAdvance={vi.fn()}
        onPrint={vi.fn()}
      />,
    );
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it("lists each item's add-ons under it", () => {
    const k = timed({
      items: [
        {
          orderItemId: 1,
          name: 'Pizza',
          quantity: 1,
          specialInstructions: null,
          isVoid: false,
          prepMinutes: 12,
          modifiers: [{ name: 'Extra cheese' }, { name: 'Olives' }],
        },
      ],
    });
    render(<KotCard kot={k} now={at(1)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    const list = screen.getByRole('list', { name: 'Add-ons' });
    expect(list).toHaveTextContent('+ Extra cheese');
    expect(list).toHaveTextContent('+ Olives');
  });

  it('formats mm:ss rounding up to the next second', () => {
    expect(formatClock(750_000)).toBe('12:30');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(-5)).toBe('00:00');
  });
});
