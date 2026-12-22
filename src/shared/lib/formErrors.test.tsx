import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { applyServerErrors } from './formErrors';

vi.mock('sonner', async (orig) => ({
  ...(await orig<typeof import('sonner')>()),
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

const setup = () => renderHook(() => useForm({ defaultValues: { name: '', price: 0 } })).result;

describe('applyServerErrors', () => {
  beforeEach(() => vi.mocked(toast.error).mockClear());

  it('puts 400 field errors next to the matching inputs', () => {
    const form = setup();
    act(() =>
      applyServerErrors(form.current, {
        status: 400,
        title: 'One or more validation errors occurred.',
        errors: { Name: ['Name is required'] },
      }),
    );
    expect(form.current.getFieldState('name').error?.message).toBe('Name is required');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows a toast when no field on the form matches', () => {
    const form = setup();
    act(() => applyServerErrors(form.current, { status: 400, title: 'Invalid', errors: { Other: ['Bad'] } }));
    expect(toast.error).toHaveBeenCalledWith('Invalid', { description: 'Bad' });
  });

  it('shows a toast for business-rule errors', () => {
    const form = setup();
    act(() => applyServerErrors(form.current, { status: 422, title: 'Rule', detail: 'Shift is closed' }));
    expect(toast.error).toHaveBeenCalledWith('Shift is closed');
  });
});
