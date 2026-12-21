import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { qk } from '@/api/queryKeys';
import { bill } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { TenderPanel } from './TenderPanel';

describe('TenderPanel', () => {
  it('shows the change due and settles a cash payment with an idempotency key', async () => {
    const seen: { body: unknown; key: string | null }[] = [];
    server.use(
      http.post(apiUrl('/bills/9/payments'), async ({ request }) => {
        seen.push({ body: await request.json(), key: request.headers.get('Idempotency-Key') });
        return HttpResponse.json(bill({ paidAmount: 949, balance: 0, status: 'Paid' }));
      }),
    );
    const onSettled = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={onSettled} />);

    const pay = screen.getByRole('button', { name: /pay and print/i });
    expect(pay).toBeDisabled(); // no cash entered yet

    await user.type(screen.getByLabelText('Cash received', { selector: 'input' }), '1000');
    expect(screen.getByText('Change due').nextSibling).toHaveTextContent('Rs. 51.00');

    await user.click(pay);
    await waitFor(() => expect(onSettled).toHaveBeenCalledWith(expect.objectContaining({ status: 'Paid' })));
    expect(seen).toHaveLength(1);
    expect(seen[0]!.body).toEqual({ method: 'Cash', amount: 949, tenderedAmount: 1000, referenceNo: null });
    expect(seen[0]!.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('blocks short cash and explains why', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={vi.fn()} />);
    await user.type(screen.getByLabelText('Cash received', { selector: 'input' }), '900');
    expect(screen.getByText('Cash received is less than the amount')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pay and print/i })).toBeDisabled();
  });

  it('offers only Cash and QR, and records a QR part payment without the cashier typing a reference', async () => {
    let body: unknown;
    server.use(
      http.post(apiUrl('/bills/9/payments'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(bill({ paidAmount: 500, balance: 449, status: 'PartiallyPaid' }));
      }),
    );
    const onSettled = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={onSettled} />);

    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Cash', 'QR']);
    await user.click(screen.getByRole('button', { name: 'Split payment' }));
    const amount = screen.getByLabelText('Amount', { selector: 'input' });
    await user.clear(amount);
    await user.type(amount, '500');
    await user.click(screen.getByRole('radio', { name: 'QR' }));

    const dialog = await screen.findByRole('dialog', { name: 'Scan to pay' });
    expect(within(dialog).getByText('To pay now').nextSibling).toHaveTextContent('Rs. 500.00');
    expect(screen.queryByLabelText('Reference no.')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /payment received/i }));

    await waitFor(() =>
      expect(body).toEqual({ method: 'FonepayQr', amount: 500, tenderedAmount: null, referenceNo: null }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('fills the exact cash with one tap', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Exact' }));
    expect(screen.getByLabelText('Cash received', { selector: 'input' })).toHaveValue('949');
    expect(screen.getByRole('button', { name: /pay and print/i })).toBeEnabled();
  });
  it('reuses the idempotency key when the same payment is retried after a network error', async () => {
    const keys: (string | null)[] = [];
    let calls = 0;
    server.use(
      http.post(apiUrl('/bills/9/payments'), ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        calls += 1;
        return calls === 1
          ? HttpResponse.error()
          : HttpResponse.json(bill({ paidAmount: 949, balance: 0, status: 'Paid' }));
      }),
    );
    const onSettled = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={onSettled} />);
    await user.type(screen.getByLabelText('Cash received', { selector: 'input' }), '949');
    await user.click(screen.getByRole('button', { name: /pay and print/i }));
    await waitFor(() => expect(calls).toBe(1));
    await user.click(screen.getByRole('button', { name: /pay and print/i }));
    await waitFor(() => expect(onSettled).toHaveBeenCalled());
    expect(keys[0]).toBe(keys[1]);
  });

  it('opens the outlet QR in a popup with the amount after discount', async () => {
    const user = userEvent.setup();
    const { client } = renderWithProviders(
      <TenderPanel bill={bill({ discountAmount: 51, grandTotal: 949, balance: 949 })} onSettled={vi.fn()} />,
    );
    client.setQueryData(qk.settings, {
      paymentMethods: ['FonepayQr'],
      paymentQrUrl: '/api/v1/public/outlets/1/paymentqr?v=1',
    });

    await waitFor(() => expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['QR']));
    expect(screen.getByRole('radio', { name: 'QR' })).toHaveAttribute('aria-checked', 'true'); // Cash is off
    await user.click(screen.getByRole('radio', { name: 'QR' }));

    const dialog = await screen.findByRole('dialog', { name: 'Scan to pay' });
    expect(within(dialog).getByRole('img', { name: 'Payment QR code' }).getAttribute('src')).toContain(
      '/paymentqr?v=1',
    );
    expect(within(dialog).getByText('Discount').nextSibling).toHaveTextContent('-Rs. 51.00');
    expect(within(dialog).getByText('To pay now').nextSibling).toHaveTextContent('Rs. 949.00');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('tells the cashier when no QR picture is uploaded', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={vi.fn()} />);
    await user.click(screen.getByRole('radio', { name: 'QR' }));
    expect(within(await screen.findByRole('dialog')).getByText(/No QR picture yet/)).toBeInTheDocument();
  });
});
