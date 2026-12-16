import { AxiosError } from 'axios';

/** RFC 7807 Problem Details as the API returns them (see ProblemDetailsHandler.cs). */
export interface Problem {
  status: number;
  title: string;
  detail?: string;
  errors?: Record<string, string[]>;
  code?: string;
  permission?: string;
  overridable?: boolean;
  lockoutEnd?: string;
  correlationId?: string;
  /** Error log reference the user can quote (ERR-XXXXXX): from the API, or from the web app's own report of the failure. */
  referenceId?: string;
  /** True when the request never reached the server (offline, DNS, CORS, timeout). */
  network?: boolean;
  /** True when the user closed a PIN or confirm dialog; nothing to report. */
  cancelled?: boolean;
}

export const isProblem = (e: unknown): e is Problem =>
  typeof e === 'object' && e !== null && 'status' in e && 'title' in e && typeof (e as Problem).title === 'string';

export function toProblem(error: unknown): Problem {
  if (isProblem(error)) return error;
  if (error instanceof AxiosError) {
    const res = error.response;
    if (!res) return { status: 0, title: 'No connection to the server', detail: error.message, network: true };
    const body = res.data as Partial<Problem> | undefined;
    if (body && typeof body === 'object' && 'title' in body)
      return { ...body, status: res.status, title: body.title ?? res.statusText } as Problem;
    return { status: res.status, title: res.statusText || 'Request failed' };
  }
  return { status: 0, title: error instanceof Error ? error.message : 'Unexpected error' };
}

/** First validation message per field, keyed by the camelCase field name. */
export function fieldErrors(p: Problem): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.errors ?? {})) if (v[0]) out[k.charAt(0).toLowerCase() + k.slice(1)] = v[0];
  return out;
}
