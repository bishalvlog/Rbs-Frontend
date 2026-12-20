import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/authStore';
import { me } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import type { LayoutSettingsDto } from '../api';
import { Component as NavigationEditorPage } from './NavigationEditorPage';

vi.mock('sonner', async (orig) => ({
  ...(await orig<typeof import('sonner')>()),
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

const savedReports = [{ key: 'daily-sales', hidden: false, label: 'Sales' }];

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  useAuthStore.getState().setAccessToken('jwt', '2099-01-01T00:00:00Z');
  useAuthStore.getState().setUser(me({ permissions: ['settings.manage'] }));
});

const rowNames = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((li) => within(li).getByRole('textbox').getAttribute('placeholder'));

// a 14-row editor with many interactions is slow in jsdom under a parallel full run
describe('NavigationEditorPage', { timeout: 20_000 }, () => {
  it('reorders, saves the whole list with the report layout unchanged, and refreshes the layout', async () => {
    let body: LayoutSettingsDto | null = null;
    let gets = 0;
    server.use(
      http.get(apiUrl('/settings/layout'), () => {
        gets++;
        return HttpResponse.json({ nav: [], reports: savedReports });
      }),
      http.put(apiUrl('/settings/layout'), async ({ request }) => {
        body = (await request.json()) as LayoutSettingsDto;
        return HttpResponse.json(body);
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<NavigationEditorPage />);

    expect(await screen.findByRole('button', { name: 'Move Tables up' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Navigation menu' })).toBeInTheDocument();
    expect(rowNames().slice(0, 3)).toEqual(['Home', 'Dashboard', 'Tables']);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Home up' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Move Tables up' }));
    expect(rowNames().slice(0, 3)).toEqual(['Home', 'Tables', 'Dashboard']);
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Move Tables down' }));
    expect(rowNames().slice(0, 3)).toEqual(['Home', 'Dashboard', 'Tables']);
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move Tables up' }));
    await user.click(screen.getByRole('textbox', { name: 'Custom name for Billing' }));
    await user.paste('Cash desk');
    await user.click(screen.getByRole('switch', { name: 'Show Reservations' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Navigation menu saved', expect.anything()));
    expect(body!.reports).toEqual(savedReports);
    expect(body!.nav.slice(0, 3).map((e) => e.key)).toEqual(['home', 'tables', 'dashboard']);
    expect(body!.nav.find((e) => e.key === 'billing')).toEqual({
      key: 'billing',
      label: 'Cash desk',
      hidden: false,
      section: null,
    });
    expect(body!.nav.find((e) => e.key === 'reservations')?.hidden).toBe(true);
    expect(body!.nav).toHaveLength(15);
    expect(gets).toBeGreaterThan(1);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('never lets the settings entry be hidden', async () => {
    server.use(
      http.get(apiUrl('/settings/layout'), () =>
        HttpResponse.json({ nav: [{ key: 'settings', hidden: true }], reports: [] }),
      ),
    );
    renderWithProviders(<NavigationEditorPage />);
    const toggle = await screen.findByRole('switch', { name: 'Show Settings' });
    expect(toggle).toBeDisabled();
    expect(toggle).toBeChecked();
    expect(screen.getByText('Always shown, so settings can always be reached.')).toBeInTheDocument();
  });

  it('shows the defaults when the layout cannot be loaded and says so when saving is not available yet', async () => {
    server.use(
      http.get(apiUrl('/settings/layout'), () =>
        HttpResponse.json({ status: 404, title: 'Not Found' }, { status: 404 }),
      ),
      http.put(apiUrl('/settings/layout'), () =>
        HttpResponse.json({ status: 404, title: 'Not Found' }, { status: 404 }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<NavigationEditorPage />);
    expect(
      await screen.findByText('The saved layout could not be loaded, so the defaults are shown.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Move Tables up' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Saving the layout is not available yet');
    // the edit is kept
    expect(rowNames()[1]).toBe('Tables');
  });

  it('resets to the defaults after confirmation by saving an empty navigation list', async () => {
    let body: LayoutSettingsDto | null = null;
    server.use(
      http.get(apiUrl('/settings/layout'), () =>
        HttpResponse.json({ nav: [{ key: 'menu', hidden: false, label: 'Food' }], reports: savedReports }),
      ),
      http.put(apiUrl('/settings/layout'), async ({ request }) => {
        body = (await request.json()) as LayoutSettingsDto;
        return HttpResponse.json(body);
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<NavigationEditorPage />);
    expect(await screen.findByDisplayValue('Food')).toBeInTheDocument();
    expect(rowNames()[0]).toBe('Menu');

    await user.click(screen.getByRole('button', { name: 'Reset to default' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Reset to default' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Default layout restored', expect.anything()));
    expect(body).toEqual({ nav: [], reports: savedReports });
    expect(rowNames()[0]).toBe('Home');
    expect(screen.queryByDisplayValue('Food')).not.toBeInTheDocument();
  });
});
