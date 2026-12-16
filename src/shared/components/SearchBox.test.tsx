import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { SearchBox } from './SearchBox';

/** A page like OrderPage: Enter on a known code adds the item and clears the search. */
function Harness({ onEnter, seen }: { onEnter: (v: string) => boolean; seen: string[] }) {
  const [search, setSearch] = useState('');
  return (
    <>
      <SearchBox
        value={search}
        onChange={(v) => {
          seen.push(v);
          setSearch(v);
        }}
        onEnter={(v) => {
          const added = onEnter(v);
          if (added) setSearch('');
          return added;
        }}
        shortcut={false}
      />
      <output aria-label="search state">{search}</output>
    </>
  );
}

describe('SearchBox Enter (QA-6)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('clears itself and cancels the pending debounce when Enter is handled within the delay', () => {
    const seen: string[] = [];
    render(<Harness onEnter={(v) => v === 'P01'} seen={seen} />);
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'P01' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(1000));
    expect(box).toHaveValue('');
    expect(seen).not.toContain('P01');
    expect(screen.getByLabelText('search state')).toHaveTextContent('');
  });

  it('keeps the text when Enter is not handled (unknown code)', () => {
    const seen: string[] = [];
    render(<Harness onEnter={() => false} seen={seen} />);
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'ZZZ' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(1000));
    expect(box).toHaveValue('ZZZ');
    expect(seen).toEqual(['ZZZ']);
  });
});
