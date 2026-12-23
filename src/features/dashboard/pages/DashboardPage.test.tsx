import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { DashboardSummaryDto } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { me } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { Component as DashboardPage } from './DashboardPage';

const summary: DashboardSummaryDto = {
  date: '2026-12-23',
  todaySales: 1000,
  billCount: 4,
  averageBill: 250,
  openTables: 1,
  totalTables: 8,
  openOrders: 2,
  topItems: [],
  hourly: [],
  paymentSplit: [],
  lowStock: [],
  yesterdaySales: 0,
  totalSales: 125000,
  activeEmployees: 12,
};

beforeEach(() => {
  useAuthStore.getState().setAccessToken('jwt', '2099-01-01T00:00:00Z');
  useAuthStore.getState().setUser(me({ permissions: ['report.view'] }));
  server.use(
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json(summary)),
    http.get(apiUrl('/reports/:key'), () => HttpResponse.json({ columns: [], rows: [], totals: null })),
  );
});

test('shows total sales for all time and the number of active employees', async () => {
  renderWithProviders(<DashboardPage />);
  const figures = within(await screen.findByRole('region', { name: 'Key figures' }));
  expect(figures.getByText('Total sales').parentElement).toHaveTextContent('1,25,000.00');
  expect(figures.getByText('All time')).toBeInTheDocument();
  expect(figures.getByText('Active employees').parentElement).toHaveTextContent('12');
});

test('a past day labels the total as sales up to that date', async () => {
  renderWithProviders(<DashboardPage />, { route: '/?date=2026-01-05' });
  expect(await screen.findByText('Up to this date')).toBeInTheDocument();
  expect(screen.queryByText('All time')).not.toBeInTheDocument();
});
