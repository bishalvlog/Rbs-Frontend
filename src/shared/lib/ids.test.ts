import { newId } from './ids';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
  it('returns distinct v4 UUIDs', () => {
    const a = newId();
    expect(a).toMatch(UUID);
    expect(newId()).not.toBe(a);
  });

  it('falls back to Math.random when crypto.randomUUID is missing', () => {
    vi.stubGlobal('crypto', {});
    try {
      expect(newId()).toMatch(UUID);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
