import { http, HttpResponse } from 'msw';
import { apiUrl, server } from '@/test/server';
import {
  buildReport,
  flushQueuedReports,
  initMonitoring,
  MAX_PER_MINUTE,
  MAX_QUEUED,
  queuedReports,
  reportError,
  resetReportLimit,
  sendReport,
  setMonitoringModule,
  type ClientErrorReport,
} from './monitoring';

type Sentry = Parameters<typeof setMonitoringModule>[0];

function fakeSentry() {
  const scope = { setTag: vi.fn() };
  const captureException = vi.fn();
  const module = { withScope: (fn: (s: typeof scope) => void) => fn(scope), captureException } as unknown as Sentry;
  return { module, scope, captureException };
}

/** Collects what the web app posts to /client-errors and answers with a reference. */
function captureReports(reference = 'ERR-ABCDEF') {
  const received: ClientErrorReport[] = [];
  const auth: (string | null)[] = [];
  server.use(
    http.post(apiUrl('/client-errors'), async ({ request }) => {
      received.push((await request.json()) as ClientErrorReport);
      auth.push(request.headers.get('Authorization'));
      return HttpResponse.json({ referenceId: reference }, { status: 202 });
    }),
  );
  return { received, auth };
}

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });

describe('monitoring', () => {
  beforeEach(() => {
    resetReportLimit();
    localStorage.clear();
    setOnline(true);
  });
  afterEach(() => setMonitoringModule(null));

  it('stays off without a DSN', async () => {
    captureReports();
    expect(await initMonitoring('')).toBe(false);
    await expect(reportError(new Error('x'))).resolves.toBe('ERR-ABCDEF');
  });

  it('tags Sentry reports with the API correlation id and status', async () => {
    const { module, scope, captureException } = fakeSentry();
    setMonitoringModule(module);
    const error = new Error('Server error');
    await reportError(error, { correlationId: 'corr-1', status: 500, server: false });
    expect(scope.setTag).toHaveBeenCalledWith('correlation_id', 'corr-1');
    expect(scope.setTag).toHaveBeenCalledWith('http_status', '500');
    expect(captureException).toHaveBeenCalledWith(error);
  });

  it('wraps non-Error values so Sentry gets a stack', async () => {
    const { module, scope, captureException } = fakeSentry();
    setMonitoringModule(module);
    await reportError({ status: 503, title: 'Down' }, { server: false });
    await reportError('text failure', { server: false });
    expect(scope.setTag).not.toHaveBeenCalled();
    expect(captureException.mock.calls.map(([e]) => (e as Error).message)).toEqual([
      'Unexpected error',
      'text failure',
    ]);
  });

  it('posts a page crash to the error log and returns its reference', async () => {
    const { received } = captureReports('ERR-Q2W8RT');
    window.history.pushState({}, '', '/bills/42?tab=items');
    const ref = await reportError(new TypeError("Cannot read properties of undefined (reading 'items')"), {
      kind: 'PageCrash',
    });
    expect(ref).toBe('ERR-Q2W8RT');
    expect(received[0]).toMatchObject({ kind: 'PageCrash', errorName: 'TypeError', pageUrl: '/bills/42?tab=items' });
    expect(received[0]!.message).toContain('reading');
    expect(received[0]!.stack).toBeTruthy();
  });

  it('cuts long stacks so a report stays under the server limit', () => {
    const e = new Error('boom');
    e.stack = 'x'.repeat(50_000);
    const report = buildReport(e, 'Script');
    expect(report.stack!.length).toBeLessThanOrEqual(4001);
    expect(JSON.stringify(report).length).toBeLessThan(16 * 1024);
  });

  it('keeps reports made offline (newest 20) and sends them when back online', async () => {
    const { received } = captureReports();
    setOnline(false);
    for (let i = 0; i < MAX_QUEUED + 5; i++)
      expect(await sendReport(buildReport(`offline ${i}`, 'Script'))).toBeUndefined();
    const queued = queuedReports();
    expect(queued).toHaveLength(MAX_QUEUED);
    expect(queued[0]!.message).toBe('offline 5');
    const firstTime = queued[0]!.occurredAt;

    setOnline(true);
    flushQueuedReports();
    await vi.waitFor(() => expect(received).toHaveLength(10)); // then the per-minute limit stops the rest
    expect(received[0]!.occurredAt).toBe(firstTime);
    expect(queuedReports()).toHaveLength(0);
  });

  it('queues a report when the server cannot be reached', async () => {
    server.use(http.post(apiUrl('/client-errors'), () => HttpResponse.error()));
    expect(await sendReport(buildReport('down', 'Script'))).toBeUndefined();
    expect(queuedReports().map((r) => r.message)).toEqual(['down']);
  });

  it(`never sends more than ${MAX_PER_MINUTE} reports a minute`, async () => {
    const { received } = captureReports();
    for (let i = 0; i < MAX_PER_MINUTE + 5; i++) await sendReport(buildReport(`flood ${i}`, 'Script'));
    expect(received).toHaveLength(MAX_PER_MINUTE);
  });

  it('never throws, even when the server refuses the report', async () => {
    server.use(http.post(apiUrl('/client-errors'), () => HttpResponse.json({ title: 'Too large' }, { status: 413 })));
    await expect(sendReport(buildReport('big', 'Script'))).resolves.toBeUndefined();
  });
});
