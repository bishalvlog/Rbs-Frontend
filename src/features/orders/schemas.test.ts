import { describe, expect, it } from 'vitest';
import { cartProblem } from './schemas';

const line = (quantity: number, note = '') => ({ quantity, note });

describe('cartProblem (AddItemsRequestValidator)', () => {
  it('accepts normal lines', () => {
    expect(cartProblem([line(1), line(2.5, 'No onion')])).toBeNull();
  });
  it('allows at most 100 lines per send', () => {
    expect(cartProblem(Array.from({ length: 100 }, () => line(1)))).toBeNull();
    expect(cartProblem(Array.from({ length: 101 }, () => line(1)))).toBe('Send at most 100 lines at a time');
  });
  it('keeps each quantity between 1 and 999 with at most 2 decimals', () => {
    expect(cartProblem([line(0)])).toBe('Each quantity must be between 1 and 999');
    expect(cartProblem([line(1000)])).toBe('Each quantity must be between 1 and 999');
    expect(cartProblem([line(1.005)])).toBe('Each quantity must be between 1 and 999');
    expect(cartProblem([line(999)])).toBeNull();
  });
  it('limits a note to 200 characters', () => {
    expect(cartProblem([line(1, 'x'.repeat(201))])).toBe('A note may be at most 200 characters');
  });
});
