import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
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

  it('records a part payment by card and needs a reference, never a card number field', async () => {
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

    await user.click(screen.getByRole('radio', { name: 'Card' }));
    const amount = screen.getByLabelText('Amount', { selector: 'input' });
    await user.clear(amount);
    await user.type(amount, '500');
    const add = screen.getByRole('button', { name: 'Add payment' });
    expect(add).toBeDisabled();
    await user.type(screen.getByLabelText('Reference no.'), 'APP-778812');
    await user.click(add);

    await waitFor(() =>
      expect(body).toEqual({ method: 'Card', amount: 500, tenderedAmount: null, referenceNo: 'APP-778812' }),
    );
    expect(onSettled).not.toHaveBeenCalled();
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

  it('asks for a customer before paying on credit', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TenderPanel bill={bill()} onSettled={vi.fn()} />);
    await user.click(screen.getByRole('radio', { name: 'Credit' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Attach a customer to the bill to pay on credit.');
    expect(screen.getByRole('button', { name: /pay and print/i })).toBeDisabled();
  });
});
