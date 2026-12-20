import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Combobox, matchOption, type ComboboxOption } from './Combobox';

const options: ComboboxOption<string>[] = [
  { id: 1, value: 'momo', label: 'Chicken momo', keywords: ['MOMO'], group: 'Snacks' },
  { id: 2, value: 'chowmein', label: 'Veg chowmein', keywords: ['CHW'], group: 'Snacks' },
  { id: 3, value: 'dal', label: 'दाल भात', keywords: ['DB'], group: 'Meals' },
  { id: 4, value: 'thali', label: 'Thali', keywords: ['MO'], group: 'Meals', disabled: true },
];

const setup = (props: Partial<Parameters<typeof Combobox<string>>[0]> = {}) => {
  const onSelect = vi.fn();
  render(<Combobox options={options} onSelect={onSelect} label="Search menu" {...props} />);
  return { onSelect, input: screen.getByRole('combobox', { name: 'Search menu' }), user: userEvent.setup() };
};

describe('matchOption', () => {
  it('matches label and keywords case-insensitively, including Devanagari', () => {
    expect(matchOption(options[0]!, 'MOMO')).toBe(true);
    expect(matchOption(options[0]!, 'chick')).toBe(true);
    expect(matchOption(options[2]!, 'भात')).toBe(true);
    expect(matchOption(options[1]!, 'paneer')).toBe(false);
  });
});

describe('Combobox', () => {
  it('filters as you type, grouped under headings, and closes with Escape', async () => {
    const { input, user } = setup();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await user.type(input, 'veg');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Veg chowmein']);
    expect(screen.getByText('Snacks')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
  });

  it('highlights an exact code first, so a typed or scanned code plus Enter chooses it', async () => {
    const { input, user, onSelect } = setup();
    await user.type(input, 'mo{Enter}');
    // "MO" is the code of Thali, which is disabled: Enter does not choose it
    expect(onSelect).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, 'momo{Enter}');
    expect(onSelect).toHaveBeenCalledWith('momo');
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });

  it('moves with arrows, Home and End and sets aria-activedescendant', async () => {
    const { input, user, onSelect } = setup();
    await user.click(input);
    await user.keyboard('{ArrowDown}');
    const active = () => document.getElementById(input.getAttribute('aria-activedescendant')!);
    expect(active()).toHaveTextContent('Veg chowmein');
    await user.keyboard('{End}');
    expect(active()).toHaveTextContent('Thali');
    await user.keyboard('{Home}');
    expect(active()).toHaveTextContent('Chicken momo');
    expect(active()).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith('dal');
  });

  it('chooses with a tap and reports disabled options instead of choosing them', async () => {
    const onDisabledSelect = vi.fn();
    const { input, user, onSelect } = setup({ onDisabledSelect });
    await user.click(input);
    await user.click(screen.getByRole('option', { name: /Thali/ }));
    expect(onDisabledSelect).toHaveBeenCalledWith('thali');
    expect(onSelect).not.toHaveBeenCalled();
    await user.click(screen.getByRole('option', { name: /दाल भात/ }));
    expect(onSelect).toHaveBeenCalledWith('dal');
  });

  it('passes unmatched text to onEnter and clears when it was handled', async () => {
    const onEnter = vi.fn(() => true);
    const { input, user } = setup({ onEnter });
    await user.type(input, 'XYZ{Enter}');
    expect(onEnter).toHaveBeenCalledWith('XYZ');
    expect(input).toHaveValue('');
  });

  it('virtualises long lists', async () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ id: i, value: `v${i}`, label: `Item ${i}`, group: 'All' }));
    const onSelect = vi.fn();
    render(<Combobox options={many} onSelect={onSelect} label="Search" />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox'));
    // jsdom has no layout, so the virtualiser renders only a window of rows, never all 500
    expect(screen.queryAllByRole('option').length).toBeLessThan(500);
    await user.keyboard('{End}{Enter}');
    expect(onSelect).toHaveBeenCalledWith('v499');
  });
});
