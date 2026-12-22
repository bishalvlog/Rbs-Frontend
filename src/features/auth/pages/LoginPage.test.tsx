import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import { me } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { Component as LoginPage } from './LoginPage';

const renderLogin = (route = '/login') =>
  renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/billing" element={<p>Billing home</p>} />
      <Route path="/tables" element={<p>Floor plan</p>} />
      <Route path="/profile" element={<p>Profile</p>} />
    </Routes>,
    { route },
  );

const token = { accessToken: 'jwt', expiresAt: '2099-01-01T00:00:00Z' };

describe('LoginPage', () => {
  it('validates the form before calling the API', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your username')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
  });

  it('signs a cashier in and opens their home screen', async () => {
    let body: unknown;
    server.use(
      http.post(apiUrl('/auth/login'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(token);
      }),
      http.get(apiUrl('/auth/me'), () => HttpResponse.json(me())),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Username'), 'cashier1');
    await user.type(screen.getByLabelText('Password', { selector: 'input' }), 'Cashier@123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Billing home')).toBeInTheDocument();
    expect(body).toEqual({ username: 'cashier1', password: 'Cashier@123', rememberMe: false });
    expect(useAuthStore.getState().user?.role).toBe('Cashier');
  });

  it('returns to the page the user asked for', async () => {
    server.use(
      http.post(apiUrl('/auth/login'), () => HttpResponse.json(token)),
      http.get(apiUrl('/auth/me'), () => HttpResponse.json(me({ role: 'Waiter' }))),
    );
    const user = userEvent.setup();
    renderLogin('/login?next=%2Ftables');
    await user.type(screen.getByLabelText('Username'), 'waiter1');
    await user.type(screen.getByLabelText('Password', { selector: 'input' }), 'Waiter@123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Floor plan')).toBeInTheDocument();
  });

  it('shows when a locked account opens again (FR-AUTH-04)', async () => {
    server.use(
      http.post(apiUrl('/auth/login'), () =>
        HttpResponse.json(
          { status: 423, title: 'Account locked', lockoutEnd: '2026-12-10T06:15:00Z' },
          { status: 423, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Username'), 'cashier1');
    await user.type(screen.getByLabelText('Password', { selector: 'input' }), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your account is locked until 2026-12-10 12:00.');
    await waitFor(() => expect(screen.getByLabelText('Password', { selector: 'input' })).toHaveValue(''));
  });

  it('sends users who must change their password to the profile page', async () => {
    server.use(
      http.post(apiUrl('/auth/login'), () => HttpResponse.json(token)),
      http.get(apiUrl('/auth/me'), () => HttpResponse.json(me({ mustChangePassword: true }))),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Username'), 'newbie');
    await user.type(screen.getByLabelText('Password', { selector: 'input' }), 'Temp@1234');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Profile')).toBeInTheDocument();
  });
});
