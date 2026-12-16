import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { adminApi } from '../api';
import { errorFilterFrom, StatusForm } from './ErrorLogPage';

describe('error log filters', () => {
  it('reads valid filters from the address and ignores unknown values', () => {
    const f = errorFilterFrom(
      new URLSearchParams('type=Database&severity=Loud&status=New&module=Bills&search=ERR-7K3QX9&page=3'),
    );
    expect(f).toMatchObject({
      type: ['Database'],
      severity: undefined,
      status: ['New'],
      module: 'Bills',
      search: 'ERR-7K3QX9',
      page: 3,
      pageSize: 50,
    });
    expect(errorFilterFrom(new URLSearchParams('page=-4')).page).toBe(1);
  });

  it('sends repeated filters the way the API binds arrays', async () => {
    let query = '';
    server.use(
      http.get(apiUrl('/error-logs'), ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({ items: [], total: 0, page: 1, pageSize: 50 });
      }),
    );
    await adminApi.errors({ type: ['Database', 'Api'], status: ['New'], search: 'boom', page: 2, pageSize: 50 });
    expect(query).toContain('type=Database&type=Api');
    expect(query).toContain('status=New');
    expect(query).not.toContain('%5B');
  });
});

describe('StatusForm', () => {
  it('asks for a note before resolving and does not call the API without one', async () => {
    const user = userEvent.setup();
    const calls: unknown[] = [];
    server.use(
      http.patch(apiUrl('/error-logs/7/status'), async ({ request }) => {
        calls.push(await request.json());
        return HttpResponse.json({});
      }),
    );
    renderWithProviders(<StatusForm e={{ errorLogId: 7, status: 'New', resolutionNote: null }} />);
    await user.selectOptions(screen.getByLabelText('Status'), 'Resolved');
    expect(screen.getByLabelText('Note (required)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save status' }));
    expect(await screen.findByText('Say what was done (or why it is ignored).')).toBeInTheDocument();
    expect(calls).toHaveLength(0);

    await user.type(screen.getByLabelText('Note (required)'), 'Fixed in 1.0.1');
    await user.click(screen.getByRole('button', { name: 'Save status' }));
    await waitFor(() => expect(calls).toEqual([{ status: 'Resolved', resolutionNote: 'Fixed in 1.0.1' }]));
  });

  it('reopens without a note', async () => {
    const user = userEvent.setup();
    const calls: unknown[] = [];
    server.use(
      http.patch(apiUrl('/error-logs/8/status'), async ({ request }) => {
        calls.push(await request.json());
        return HttpResponse.json({});
      }),
    );
    renderWithProviders(<StatusForm e={{ errorLogId: 8, status: 'Resolved', resolutionNote: null }} />);
    await user.selectOptions(screen.getByLabelText('Status'), 'InProgress');
    await user.click(screen.getByRole('button', { name: 'Save status' }));
    await waitFor(() => expect(calls).toEqual([{ status: 'InProgress', resolutionNote: null }]));
  });
});
