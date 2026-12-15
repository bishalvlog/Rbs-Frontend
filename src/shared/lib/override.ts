import { isProblem, type Problem } from '@/api/problem';
import { usePinStore } from '@/stores/pinStore';

export type OverrideHeaders = Record<string, string> | undefined;

/**
 * Manager override (FR-AUTH-05): runs the call; when the API answers 403 for an overridable permission,
 * asks for a manager PIN and repeats the call once with the one-use X-Override-Token.
 */
export async function withOverride<T>(run: (headers: OverrideHeaders) => Promise<T>): Promise<T> {
  try {
    return await run(undefined);
  } catch (e) {
    if (isProblem(e) && e.status === 403 && e.overridable && e.permission) {
      const token = await usePinStore.getState().open(e.permission, e.detail);
      if (!token) throw { status: 0, title: 'Cancelled', cancelled: true } satisfies Problem;
      return run({ 'X-Override-Token': token });
    }
    throw e;
  }
}
