import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as rest, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { http } from '@/api/client';
import { PinDialog } from '@/shared/components/PinDialog';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { withOverride } from './override';

const forbidden = () =>
  HttpResponse.json(
    {
      status: 403,
      title: 'Forbidden',
      detail: 'Voiding a bill needs bill.void.',
      permission: 'bill.void',
      overridable: true,
    },
    { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
  );

describe('manager PIN override (FR-AUTH-05)', () => {
  it('asks for a manager PIN on an overridable 403 and retries once with the token', async () => {
    const overrideHeaders: (string | null)[] = [];
    let verifyBody: unknown;
    server.use(
      rest.post(apiUrl('/bills/9/void'), ({ request }) => {
        const token = request.headers.get('X-Override-Token');
        overrideHeaders.push(token);
        return token ? HttpResponse.json({ status: 'Void' }) : forbidden();
      }),
      rest.get(apiUrl('/auth/approvers'), () =>
        HttpResponse.json([{ userId: 3, displayName: 'Sita Shrestha', role: 'Manager' }]),
      ),
      rest.post(apiUrl('/auth/verify-pin'), async ({ request }) => {
        verifyBody = await request.json();
        return HttpResponse.json({
          token: 'one-use-token',
          expiresAt: '2099-01-01T00:00:00Z',
          approverName: 'Sita Shrestha',
        });
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<PinDialog />);

    const result = withOverride((h) =>
      http.post<{ status: string }>('/bills/9/void', { reason: 'Wrong table' }, { headers: h }),
    );
    expect(await screen.findByRole('dialog', { name: 'Manager approval' })).toBeInTheDocument();
    expect(await screen.findByText('Sita Shrestha')).toBeInTheDocument();
    await user.type(screen.getByLabelText('PIN', { selector: 'input' }), '4821');
    await user.click(screen.getByRole('button', { name: 'Approve' }));

    await expect(result).resolves.toEqual({ status: 'Void' });
    expect(verifyBody).toEqual({ approverUserId: 3, pin: '4821', permission: 'bill.void' });
    expect(overrideHeaders).toEqual([null, 'one-use-token']);
  });

  it('shows a wrong PIN and lets the cashier cancel', async () => {
    server.use(
      rest.post(apiUrl('/bills/9/void'), forbidden),
      rest.get(apiUrl('/auth/approvers'), () =>
        HttpResponse.json([{ userId: 3, displayName: 'Sita Shrestha', role: 'Manager' }]),
      ),
      rest.post(apiUrl('/auth/verify-pin'), () =>
        HttpResponse.json(
          { status: 401, title: 'Wrong PIN' },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<PinDialog />);
    const result = withOverride((h) => http.post('/bills/9/void', { reason: 'Wrong table' }, { headers: h }));
    result.catch(() => undefined); // asserted below; keeps the rejection from being reported as unhandled first
    await screen.findByText('Sita Shrestha');
    await user.type(screen.getByLabelText('PIN', { selector: 'input' }), '1111');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong PIN');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await expect(result).rejects.toMatchObject({ cancelled: true });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('passes other errors through untouched', async () => {
    server.use(
      rest.post(apiUrl('/bills/9/void'), () =>
        HttpResponse.json({ status: 422, title: 'Only same-day bills can be voided.' }, { status: 422 }),
      ),
    );
    await expect(withOverride((h) => http.post('/bills/9/void', {}, { headers: h }))).rejects.toMatchObject({
      status: 422,
    });
  });

  it('sends one PIN check for a double Enter, and none for a PIN that is too short (QA)', async () => {
    let checks = 0;
    server.use(
      rest.post(apiUrl('/bills/9/void'), forbidden),
      rest.get(apiUrl('/auth/approvers'), () =>
        HttpResponse.json([{ userId: 3, displayName: 'Sita Shrestha', role: 'Manager' }]),
      ),
      rest.post(apiUrl('/auth/verify-pin'), async () => {
        checks += 1;
        await new Promise((r) => setTimeout(r, 30));
        return HttpResponse.json(
          { status: 401, title: 'Wrong PIN' },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<PinDialog />);
    const result = withOverride((h) => http.post('/bills/9/void', { reason: 'Wrong table' }, { headers: h }));
    result.catch(() => undefined);
    await screen.findByText('Sita Shrestha');
    const pin = screen.getByLabelText('PIN', { selector: 'input' });

    await user.type(pin, '123{Enter}');
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();

    await user.type(pin, '4{Enter}{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong PIN');
    expect(checks).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await expect(result).rejects.toMatchObject({ cancelled: true });
  });
});
