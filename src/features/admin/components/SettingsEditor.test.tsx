import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { OutletSettingsDto } from '@/api/types';
import { renderWithProviders } from '@/test/render';
import { SettingsEditor } from './OutletSections';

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
});
