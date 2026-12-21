import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { OutletSettingsDto } from '@/api/types';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { PaymentSettings, SettingsEditor } from './OutletSections';

const settings = {
  outletId: 1,
  name: 'Thamel',
  address: null,
  phone: null,
  panVatNo: null,
  vatRate: 13,
  serviceChargeRate: 10,
  currencyCode: 'NPR',
  receiptHeader: null,
  receiptFooter: null,
  discountApprovalLimitPct: 10,
  reservationSlotMinutes: 120,
  noShowAfterMinutes: 30,
  loyaltyPointsPer100: 1,
  loyaltyPointValue: 1,
  kotAmberMinutes: 10,
  kotRedMinutes: 20,
  currentFiscalYear: '2083/84',
  logoUrl: null,
  bannerUrl: null,
  calendarSystem: 'BS',
} as OutletSettingsDto;

describe('Settings > General', () => {
  it('renders and switches the calendar toggle', () => {
    renderWithProviders(<SettingsEditor settings={settings} />);
    const bs = screen.getByRole('button', { name: 'BS' });
    const ad = screen.getByRole('button', { name: 'AD' });
    expect(bs).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(ad);
    expect(ad).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders for an API that does not send calendarSystem yet', () => {
    const { calendarSystem: _omit, ...old } = settings;
    renderWithProviders(<SettingsEditor settings={old as OutletSettingsDto} />);
    expect(screen.getByRole('button', { name: 'BS' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches payment methods on and off, but never the last one', async () => {
    const sent: unknown[] = [];
    server.use(
      http.put(apiUrl('/settings/payment-methods'), async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...settings, paymentMethods: ['Cash'] });
      }),
    );
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <PaymentSettings settings={{ ...settings, paymentMethods: ['Cash', 'FonepayQr'] }} />,
    );
    const qr = screen.getByRole('switch', { name: 'QR' });
    expect(qr).toBeChecked();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeInTheDocument();
    await user.click(qr);
    await waitFor(() => expect(sent).toEqual([{ methods: ['Cash'] }]));

    rerender(<PaymentSettings settings={{ ...settings, paymentMethods: ['Cash'] }} />);
    await user.click(screen.getByRole('switch', { name: 'Cash' }));
    expect(sent).toHaveLength(1); // the last method stays on
  });
});
