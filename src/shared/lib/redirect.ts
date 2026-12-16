/**
 * Returns `next` only when it is a path inside this app. "//host", "/\host" and absolute URLs are rejected:
 * browsers read them as another site, so a crafted ?next= link could send a user away after they sign in.
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  // the browser drops tabs and newlines inside URLs, so "/\t/host" would become "//host"
  if ([...next].some((c) => c.charCodeAt(0) < 0x20)) return null;
  return next;
}
