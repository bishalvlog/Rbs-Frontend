import { toast } from 'sonner';
import { setMonitoringModule } from '@/shared/lib/monitoring';
import { notify, showProblem } from './ProblemToast';

vi.mock('sonner', async (orig) => ({
  ...(await orig<typeof import('sonner')>()),
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

describe('showProblem', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => setMonitoringModule(null));

  it('says nothing when the user cancelled', () => {
    showProblem({ status: 0, title: 'Cancelled', cancelled: true });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('explains network failures', () => {
    showProblem({ status: 0, title: 'x', network: true });
    expect(toast.error).toHaveBeenCalledWith('No connection to the server', expect.anything());
  });

  it('summarises validation errors', () => {
    showProblem({
      status: 400,
      title: 'One or more validation errors occurred.',
      errors: { Qty: ['Must be positive'] },
    });
    expect(toast.error).toHaveBeenCalledWith('Please check the form', { description: 'Must be positive' });
  });

  it('names the missing permission on 403', () => {
    showProblem({ status: 403, title: 'Forbidden', permission: 'bill.void' });
    expect(toast.error).toHaveBeenCalledWith("You don't have permission", { description: 'bill.void' });
  });

  it('warns about concurrency conflicts on 409', () => {
    showProblem({ status: 409, title: 'Conflict' });
    expect(toast.warning).toHaveBeenCalledWith('This record was changed by someone else', expect.anything());
  });

  it('shows the lockout detail on 423', () => {
    showProblem({ status: 423, title: 'Locked', detail: 'Try later' });
    expect(toast.error).toHaveBeenCalledWith('Locked', { description: 'Try later' });
  });

  it('shows the error log reference on 5xx when the API gave one', () => {
    showProblem({ status: 500, title: 'Something went wrong', correlationId: 'corr-9', referenceId: 'ERR-7K3QX9' });
    expect(toast.error).toHaveBeenCalledWith('Server error, please retry', { description: 'Reference: ERR-7K3QX9' });
  });

  it('shows the reference of a network failure when its report got one', () => {
    showProblem({ status: 0, title: 'x', network: true, referenceId: 'ERR-Q2W8RT' });
    expect(toast.error).toHaveBeenCalledWith('No connection to the server', {
      description: 'Check the network and try again. Reference: ERR-Q2W8RT',
    });
  });

  it('shows the support reference and reports 5xx errors', () => {
    const captureException = vi.fn();
    const setTag = vi.fn();
    setMonitoringModule({ withScope: (fn: (s: unknown) => void) => fn({ setTag }), captureException } as never);
    showProblem({ status: 500, title: 'Server error', correlationId: 'corr-9' });
    expect(toast.error).toHaveBeenCalledWith('Server error, please retry', {
      description: 'Support reference: corr-9',
    });
    expect(setTag).toHaveBeenCalledWith('correlation_id', 'corr-9');
    expect(captureException).toHaveBeenCalledOnce();
  });

  it('uses detail, then title, then the fallback for other statuses', () => {
    showProblem({ status: 422, title: 'Rule', detail: 'Bill already paid' });
    showProblem({ status: 404, title: 'Not found' });
    expect(toast.error).toHaveBeenNthCalledWith(1, 'Bill already paid');
    expect(toast.error).toHaveBeenNthCalledWith(2, 'Not found');
  });

  it('exposes plain notifications', () => {
    notify.success('Saved');
    notify.info('Info', 'more');
    notify.warning('Careful');
    expect(toast.success).toHaveBeenCalledWith('Saved', { description: undefined });
    expect(toast.info).toHaveBeenCalledWith('Info', { description: 'more' });
    expect(toast.warning).toHaveBeenCalledWith('Careful', { description: undefined });
  });
});
