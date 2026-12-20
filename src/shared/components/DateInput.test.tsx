import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '@/stores/uiStore';
import { DateInput } from './DateInput';

describe('DateInput', () => {
  beforeEach(() => useUiStore.setState({ calendar: 'bs' }));

  it('shows the AD value in BS and sends AD back when a BS date is typed', () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Date" value="2026-12-10" onChange={onChange} />);
    const input = screen.getByLabelText('Date');
    expect(input).toHaveValue('2083-08-24');
    fireEvent.change(input, { target: { value: '2083-08-25' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith('2026-12-11');
  });

  it('shows AD when the AD calendar is chosen', () => {
    useUiStore.setState({ calendar: 'ad' });
    render(<DateInput aria-label="Date" value="2026-12-10" onChange={() => {}} />);
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-10');
  });

  it('ignores an invalid or out-of-range date and keeps the last value', () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Date" value="2026-12-10" max="2026-12-10" onChange={onChange} />);
    const input = screen.getByLabelText('Date');
    fireEvent.change(input, { target: { value: '2083-08-40' } });
    fireEvent.blur(input);
    fireEvent.change(input, { target: { value: '2083-08-25' } });
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('2083-08-24');
  });

  it('clears an optional date', () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Date" value="2026-12-10" onChange={onChange} />);
    const input = screen.getByLabelText('Date');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith('');
  });
});
