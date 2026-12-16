import { safeNext } from './redirect';

describe('safeNext', () => {
  it.each(['/orders/5', '/shifts?next=%2Fbill', '/'])('keeps in-app path %s', (p) => expect(safeNext(p)).toBe(p));

  it.each([
    null,
    undefined,
    '',
    'orders',
    '//evil.example',
    '/\\evil.example',
    'https://evil.example',
    '/\t/evil.example',
    'javascript:alert(1)',
  ])('rejects %s', (p) => expect(safeNext(p)).toBeNull());
});
