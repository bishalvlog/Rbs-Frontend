import { initMonitoring, reportError, setMonitoringModule } from './monitoring';

type Sentry = Parameters<typeof setMonitoringModule>[0];

function fakeSentry() {
  const scope = { setTag: vi.fn() };
  const captureException = vi.fn();
  const module = { withScope: (fn: (s: typeof scope) => void) => fn(scope), captureException } as unknown as Sentry;
  return { module, scope, captureException };
}

describe('monitoring', () => {
  afterEach(() => setMonitoringModule(null));

  it('stays off without a DSN', async () => {
    expect(await initMonitoring('')).toBe(false);
    expect(() => reportError(new Error('x'))).not.toThrow();
  });

  it('tags reports with the API correlation id and status', () => {
    const { module, scope, captureException } = fakeSentry();
    setMonitoringModule(module);
    const error = new Error('Server error');
    reportError(error, { correlationId: 'corr-1', status: 500 });
    expect(scope.setTag).toHaveBeenCalledWith('correlation_id', 'corr-1');
    expect(scope.setTag).toHaveBeenCalledWith('http_status', '500');
    expect(captureException).toHaveBeenCalledWith(error);
  });

  it('wraps non-Error values so Sentry gets a stack', () => {
    const { module, scope, captureException } = fakeSentry();
    setMonitoringModule(module);
    reportError({ status: 503, title: 'Down' });
    reportError('text failure');
    expect(scope.setTag).not.toHaveBeenCalled();
    expect(captureException.mock.calls.map(([e]) => (e as Error).message)).toEqual([
      'Unexpected error',
      'text failure',
    ]);
  });
});
