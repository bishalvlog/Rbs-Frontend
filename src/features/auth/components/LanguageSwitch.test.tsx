import { http, HttpResponse } from 'msw';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import { server } from '@/test/server';
import { me } from '@/test/fixtures';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { LanguageSwitch } from './LanguageSwitch';

describe('LanguageSwitch', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
    useUiStore.getState().setDeviceLanguage('en');
  });

  it("saves a signed-in user's choice on their account, not on the device", async () => {
    let saved: unknown;
    server.use(
      http.put('*/auth/language', async ({ request }) => {
        saved = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    useAuthStore.getState().setUser(me({ userId: 7, language: null }));
    render(<LanguageSwitch />);

    await userEvent.click(screen.getByRole('button', { name: 'नेपाली' }));

    expect(saved).toEqual({ language: 'ne' });
    expect(useUiStore.getState()).toMatchObject({ language: 'ne', deviceLanguage: 'en' });

    // the cashier signs out and the admin, who never chose, gets the device language
    useAuthStore.getState().logout();
    expect(useUiStore.getState().language).toBe('en');
    useAuthStore.getState().setUser(me({ userId: 1, language: null }));
    expect(useUiStore.getState().language).toBe('en');

    // the cashier comes back and gets Nepali again
    useAuthStore.getState().setUser(me({ userId: 7, language: 'ne' }));
    expect(useUiStore.getState().language).toBe('ne');
  });

  it('sets the device language on the sign-in screen', async () => {
    render(<LanguageSwitch />);
    await userEvent.click(screen.getByRole('button', { name: 'नेपाली' }));
    expect(useUiStore.getState()).toMatchObject({ language: 'ne', deviceLanguage: 'ne' });
  });
});
