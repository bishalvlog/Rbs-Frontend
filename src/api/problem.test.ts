import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { fieldErrors, isProblem, toProblem } from './problem';

const axiosError = (status?: number, data?: unknown, statusText = '') => {
  const response =
    status === undefined
      ? undefined
      : ({ status, statusText, data, headers: {}, config: { headers: new AxiosHeaders() } } as AxiosResponse);
  return new AxiosError('Network Error', 'ERR', undefined, undefined, response);
};

describe('problem', () => {
  it('recognises problem objects', () => {
    expect(isProblem({ status: 400, title: 'Bad' })).toBe(true);
    expect(isProblem({ status: 400 })).toBe(false);
    expect(isProblem(null)).toBe(false);
    expect(isProblem('x')).toBe(false);
  });

  it('passes a problem through unchanged', () => {
    const p = { status: 422, title: 'Rule' };
    expect(toProblem(p)).toBe(p);
  });

  it('marks a request with no response as a network failure', () => {
    expect(toProblem(axiosError())).toMatchObject({ status: 0, network: true });
  });

  it('keeps the API problem body and the HTTP status', () => {
    const p = toProblem(axiosError(500, { title: 'Server error', correlationId: 'abc-123' }));
    expect(p).toEqual({ title: 'Server error', correlationId: 'abc-123', status: 500 });
  });

  it('falls back to the status text when the body is not a problem', () => {
    expect(toProblem(axiosError(502, '<html/>', 'Bad Gateway'))).toEqual({ status: 502, title: 'Bad Gateway' });
    expect(toProblem(axiosError(502, undefined))).toEqual({ status: 502, title: 'Request failed' });
  });

  it('wraps plain errors and unknown values', () => {
    expect(toProblem(new Error('boom'))).toEqual({ status: 0, title: 'boom' });
    expect(toProblem(42)).toEqual({ status: 0, title: 'Unexpected error' });
  });

  it('maps validation errors to camelCase field names, first message only', () => {
    expect(
      fieldErrors({
        status: 400,
        title: 'x',
        errors: { Quantity: ['Too small', 'Other'], 'items[0].Price': ['Bad'], Empty: [] },
      }),
    ).toEqual({
      quantity: 'Too small',
      'items[0].Price': 'Bad',
    });
    expect(fieldErrors({ status: 400, title: 'x' })).toEqual({});
  });
});
