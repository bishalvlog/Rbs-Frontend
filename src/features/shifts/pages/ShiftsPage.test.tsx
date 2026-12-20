import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ShiftDto, ShiftReportDto } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { me } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { Component as ShiftsPage } from './ShiftsPage';

const shift: ShiftDto = {
  shiftId: 3,
  userId: 7,
  cashierName: 'Ram Thapa',
  openedAt: '2026-12-16T03:00:00Z',
  closedAt: null,
  openingCash: 500,
  expectedCash: 1500,
  closingCash: null,
  cashDifference: null,
  status: 'Open',
  closedByName: null,
};

const report = (over: Partial<ShiftReportDto> = {}): ShiftReportDto => ({
  type: 'X',
  shiftId: 3,
  outletName: 'Thamel Kitchen',
  cashierName: 'Ram Thapa',
  openedAt: shift.openedAt,
  closedAt: null,
  openingCash: 500,
  methods: [{ method: 'Cash', expected: 1500, counted: null, difference: null }],
  billCount: 4,
  grossSales: 1000,
  discountTotal: 0,
  serviceChargeTotal: 0,
  vatTotal: 0,
  netSales: 1000,
  voidCount: 0,
  voidTotal: 0,
  refundTotal: 0,
  depositsTaken: 0,
  creditSettlements: 0,
  generatedAt: '2026-12-16T10:00:00Z',
  ...over,
});

beforeEach(() => {
  useAuthStore.getState().setAccessToken('jwt', '2099-01-01T00:00:00Z');
  useAuthStore.getState().setUser(me());
  server.use(http.get(apiUrl('/shifts'), () => HttpResponse.json([])));
});

describe('ShiftsPage', () => {
  it('shows an error with retry, not the Open shift form, when the current shift cannot be loaded (PM-4)', async () => {
    server.use(
      http.get(apiUrl('/shifts/current'), () =>
        HttpResponse.json({ status: 500, title: 'Server down' }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<ShiftsPage />);
    expect(await screen.findByText('Server down')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open shift' })).not.toBeInTheDocument();

    server.use(http.get(apiUrl('/shifts/current'), () => new HttpResponse(null, { status: 204 })));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Open shift' })).toBeInTheDocument();
  });

  it('shows an error with retry and no Close button when the X report fails (QA-3)', async () => {
    let closeCalls = 0;
    server.use(
      http.get(apiUrl('/shifts/current'), () => HttpResponse.json(shift)),
      http.get(apiUrl('/shifts/3/report'), () =>
        HttpResponse.json({ status: 500, title: 'Report failed' }, { status: 500 }),
      ),
      http.post(apiUrl('/shifts/3/close'), () => {
        closeCalls++;
        return HttpResponse.json(report({ type: 'Z' }));
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<ShiftsPage />);
    await user.click(await screen.findByRole('button', { name: 'Close shift' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Report failed')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Close shift and print Z report' })).not.toBeInTheDocument();
    expect(closeCalls).toBe(0);
  });

  it('keeps the closed-shift summary on screen after the shift closes (QA-8)', async () => {
    let open = true;
    server.use(
      http.get(apiUrl('/shifts/current'), () =>
        open ? HttpResponse.json(shift) : new HttpResponse(null, { status: 204 }),
      ),
      http.get(apiUrl('/shifts/3/report'), () => HttpResponse.json(report())),
      http.post(apiUrl('/shifts/3/close'), () => {
        open = false;
        return HttpResponse.json(
          report({ type: 'Z', methods: [{ method: 'Cash', expected: 1500, counted: 1400, difference: -100 }] }),
        );
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<ShiftsPage />);
    await user.click(await screen.findByRole('button', { name: 'Close shift' }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Close shift and print Z report' });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Cash'), '1400');
    await user.click(submit);

    // the current shift is now null and the page shows the Open shift form (behind the modal), but the summary stays up
    expect(await screen.findByRole('button', { name: 'Open shift', hidden: true })).toBeInTheDocument();
    const summary = screen.getByRole('dialog', { name: 'Shift closed' });
    expect(within(summary).getByText('-Rs. 100.00')).toBeInTheDocument();
    await user.click(within(summary).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
