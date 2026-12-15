import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { kot } from '@/test/fixtures';
import { KotCard } from './KotCard';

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
    const { container, rerender } = render(<KotCard kot={kot()} now={at(5)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(container.querySelector('.bg-age-fresh')).not.toBeNull();
    rerender(<KotCard kot={kot()} now={at(12)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(container.querySelector('.bg-age-warn')).not.toBeNull();
    rerender(<KotCard kot={kot()} now={at(25)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(container.querySelector('.bg-age-late')).not.toBeNull();
  });

  it('labels the action for each status', () => {
    const { rerender } = render(<KotCard kot={kot({ status: 'Preparing' })} now={at(1)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(screen.getByRole('button', { name: /ready/i })).toBeInTheDocument();
    rerender(<KotCard kot={kot({ status: 'Ready' })} now={at(1)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(screen.getByRole('button', { name: /served/i })).toBeInTheDocument();
  });

  it('marks cancellation tickets so the cook stops preparing', () => {
    render(<KotCard kot={kot({ isCancellation: true, items: [{ orderItemId: 1, name: 'Chicken momo', quantity: 1, specialInstructions: null, isVoid: true }] })} now={at(1)} ageing={ageing} onAdvance={vi.fn()} onPrint={vi.fn()} />);
    expect(screen.getByRole('article')).toHaveTextContent(/void/i);
    expect(screen.getByRole('button', { name: /acknowledge/i })).toBeInTheDocument();
  });
});
