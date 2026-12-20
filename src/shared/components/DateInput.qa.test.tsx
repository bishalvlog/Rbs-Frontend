import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { useUiStore } from '@/stores/uiStore';
import { parseAdInput, parseBsInput } from '@/shared/lib/dates';
import { DateField, DateInput } from './DateInput';
import { DateRangePicker } from './DateRangePicker';
import { FormField } from './FormField';
import { Dialog, DialogContent } from './ui/dialog';

const type = (input: HTMLElement, text: string) => {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.blur(input);
};

describe('DateInput (QA)', () => {
  beforeEach(() => useUiStore.setState({ calendar: 'bs', language: 'en', nepaliDigits: false }));

  it('treats an empty min/max as "no limit" (DateRangePicker with no "to" date yet)', () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="From" value="" max="" min="" clearable={false} onChange={onChange} />);
    type(screen.getByLabelText('From'), '2083-08-24');
    expect(onChange).toHaveBeenCalledWith('2026-12-10');
  });

  it('lets the From date of an open-ended range be typed (Audit log, Adjustments: no dates in the URL)', () => {
    const onChange = vi.fn();
    render(<DateRangePicker value={{ from: '', to: '' }} onChange={onChange} />);
    type(screen.getByLabelText('From'), '2083-08-24');
    expect(onChange).toHaveBeenCalledWith({ from: '2026-12-10', to: '' });
  });

  it('accepts the converter edges and refuses dates just outside them', () => {
    expect(parseBsInput('2000-01-01')).toBe('1943-04-14');
    expect(parseBsInput('2090-12-30')).toBe('2034-04-13');
    expect(parseBsInput('2090-12-31')).toBeNull();
    expect(parseBsInput('1999-12-30')).toBeNull();
    expect(parseBsInput('2091-01-01')).toBeNull();
    expect(parseAdInput('2026-02-29')).toBeNull();
    expect(parseAdInput('2028-02-29')).toBe('2028-02-29');
    useUiStore.setState({ calendar: 'ad' });
    const onChange = vi.fn();
    render(<DateInput aria-label="Date" value="" onChange={onChange} />);
    type(screen.getByLabelText('Date'), '1943-04-13');
    type(screen.getByLabelText('Date'), '2034-04-14');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not clear a required date: emptying the text restores the last value', () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Date" value="2026-12-10" clearable={false} onChange={onChange} />);
    const input = screen.getByLabelText('Date');
    type(input, '');
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('2083-08-24');
  });

  it('accepts slashes and single digits and sends the API date part of a timestamp unchanged', () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Date" value="2026-12-10T00:00:00" onChange={onChange} />);
    const input = screen.getByLabelText('Date');
    expect(input).toHaveValue('2083-08-24');
    type(input, '2083/8/25');
    expect(onChange).toHaveBeenCalledWith('2026-12-11');
  });

  it('picks from the BS grid, with the month length and min/max respected', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    // Mangsir 2083 has 29 days in nepali-date-converter (2083-09-01 = 2026-12-16); 2026-12-10 = 2083-08-24
    render(<DateInput aria-label="Date" value="2026-12-10" min="2026-12-05" max="2026-12-12" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Choose date' }));
    const grid = screen.getByRole('grid');
    const days = within(grid).getAllByRole('button');
    expect(days).toHaveLength(29);
    expect(within(grid).getByRole('button', { name: '2083-08-18 BS' })).toBeDisabled(); // 2026-12-04 < min
    expect(within(grid).getByRole('button', { name: '2083-08-27 BS' })).toBeDisabled(); // 2026-12-13 > max
    await user.click(within(grid).getByRole('button', { name: '2083-08-26 BS' }));
    expect(onChange).toHaveBeenCalledWith('2026-12-12');
  });

  it('opens and picks inside a modal dialog', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Dialog open>
        <DialogContent title="Reservation">
          <DateInput aria-label="Date" value="2026-12-10" onChange={onChange} />
        </DialogContent>
      </Dialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Choose date' }));
    await user.click(screen.getByRole('button', { name: '2083-08-25 BS' }));
    expect(onChange).toHaveBeenCalledWith('2026-12-11');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('binds to react-hook-form inside FormField: label, value and validation all work', async () => {
    const onSubmit = vi.fn();
    const schema = z.object({ d: z.string().min(1, 'Enter a date') });
    function Form() {
      const form = useForm<{ d: string }>({ defaultValues: { d: '' }, resolver: zodResolver(schema) });
      return (
        <form onSubmit={form.handleSubmit((v) => onSubmit(v))}>
          <FormField label="Joined" error={form.formState.errors.d?.message}>
            <DateField control={form.control} name="d" />
          </FormField>
          <button type="submit">Go</button>
        </form>
      );
    }
    const user = userEvent.setup();
    render(<Form />);
    await user.click(screen.getByRole('button', { name: 'Go' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a date');
    expect(screen.getByLabelText('Joined')).toHaveAttribute('aria-invalid', 'true');
    type(screen.getByLabelText('Joined'), '2083-08-24');
    await user.click(screen.getByRole('button', { name: 'Go' }));
    expect(onSubmit).toHaveBeenCalledWith({ d: '2026-12-10' });
  });
});
