import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import { me } from '@/test/fixtures';
import { Can, ProtectedRoute } from './Can';

const renderAt = (path: string, perm?: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>Login screen</p>} />
        <Route element={<ProtectedRoute perm={perm} />}>
          <Route path="/billing" element={<p>Billing screen</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('permission helpers', () => {
  it('Can shows children only with the permission', () => {
    useAuthStore.getState().setUser(me());
    render(
      <>
        <Can perm="bill.create">
          <span>Create bill</span>
        </Can>
        <Can perm="user.manage" fallback={<span>No access</span>}>
          <span>Manage users</span>
        </Can>
      </>,
    );
    expect(screen.getByText('Create bill')).toBeInTheDocument();
    expect(screen.queryByText('Manage users')).not.toBeInTheDocument();
    expect(screen.getByText('No access')).toBeInTheDocument();
  });

  it('ProtectedRoute sends signed-out users to login', () => {
    renderAt('/billing', 'bill.create');
    expect(screen.getByText('Login screen')).toBeInTheDocument();
  });

  it('ProtectedRoute shows 403 without the permission and the page with it', () => {
    useAuthStore.getState().setUser(me());
    const { unmount } = renderAt('/billing', 'user.manage');
    expect(screen.getByText("You don't have permission")).toBeInTheDocument();
    unmount();
    renderAt('/billing', 'bill.create');
    expect(screen.getByText('Billing screen')).toBeInTheDocument();
  });
});
