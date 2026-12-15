import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { isProblem, type Problem } from '@/api/problem';
import { FormField } from '@/shared/components/FormField';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Checkbox } from '@/shared/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { localDateTime } from '@/shared/lib/dates';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { PinSwitch } from '../components/PinSwitch';
import { homePath } from '../home';
import { useLogin } from '../hooks';
import { loginSchema, type LoginForm } from '../schemas';

/** Sign in (FR-AUTH-01, FR-AUTH-04): password or quick PIN switch, lockout message with the unlock time. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const logoutReason = useAuthStore((s) => s.logoutReason);
  const lastOutletId = useUiStore((s) => s.lastOutletId);
  const login = useLogin();
  const [show, setShow] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const form = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { username: '', password: '', rememberMe: false } });

  const next = params.get('next');
  const goHome = () => {
    const me = useAuthStore.getState().user;
    if (!me) return;
    navigate(me.mustChangePassword ? '/profile?mustChange=1' : next && next.startsWith('/') ? next : homePath(me), { replace: true });
  };

  if (user) return <Navigate to={next && next.startsWith('/') ? next : homePath(user)} replace />;

  const onSubmit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      await login.mutateAsync(values);
      goHome();
    } catch (e) {
      if (isProblem(e)) setProblem(e);
      form.setValue('password', '');
    }
  });

  const errorText = problem
    ? problem.status === 423 && problem.lockoutEnd
      ? t('Too many failed attempts. Your account is locked until {{time}}.', { time: localDateTime(problem.lockoutEnd) })
      : problem.status === 429
        ? t('Too many sign-in attempts from this device. Wait a minute and try again.')
        : (problem.detail ?? problem.title)
    : null;

  return (
    <div className="grid min-h-dvh tablet:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-primary p-10 text-white tablet:flex">
        <div className="flex items-center gap-3 text-lg font-semibold">
          <img src="/favicon.svg" alt="" className="size-10 rounded-[8px] ring-1 ring-white/20" />
          {t('Restaurant Billing System')}
        </div>
        <div className="space-y-4">
          <h1 className="text-2xl leading-tight font-semibold">{t('Orders, kitchen and billing in one place.')}</h1>
          <p className="max-w-md text-white/75">{t('Take orders at the table, send KOTs to the kitchen and print IRD-ready invoices with VAT and service charge.')}</p>
        </div>
        <LanguageSwitch dark className="self-start" />
      </aside>
      <main className="flex items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-md rounded-[8px] border border-border bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center justify-between tablet:hidden">
            <img src="/favicon.svg" alt="" className="size-10" />
            <LanguageSwitch />
          </div>
          <h2 className="text-xl font-semibold">{t('Sign in')}</h2>
          <p className="mb-6 text-sm text-muted">{t('Use your staff account.')}</p>
          {logoutReason === 'expired' && <p className="mb-4 rounded-[6px] bg-amber-50 p-3 text-sm text-amber-900">{t('Your session ended. Please sign in again.')}</p>}
          <Tabs defaultValue="password">
            <TabsList>
              <TabsTrigger value="password">{t('Password')}</TabsTrigger>
              <TabsTrigger value="pin">{t('Quick PIN switch')}</TabsTrigger>
            </TabsList>
            <TabsContent value="password">
              <form onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
                <FormField label={t('Username')} error={form.formState.errors.username && t(form.formState.errors.username.message!)}>
                  <Input autoComplete="username" autoFocus {...form.register('username')} />
                </FormField>
                <div className="relative">
                  <FormField label={t('Password')} error={form.formState.errors.password && t(form.formState.errors.password.message!)}>
                    <Input type={show ? 'text' : 'password'} autoComplete="current-password" className="pr-12" {...form.register('password')} />
                  </FormField>
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-6 right-0 grid size-11 place-items-center text-muted" aria-label={show ? t('Hide password') : t('Show password')} aria-pressed={show}>
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={form.watch('rememberMe')} onCheckedChange={(v) => form.setValue('rememberMe', !!v)} />
                  {t('Keep me signed in on this device')}
                </label>
                {errorText && (
                  <p className="flex items-start gap-2 rounded-[6px] bg-danger-tint p-3 text-sm text-danger" role="alert">
                    <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {errorText}
                  </p>
                )}
                <Button type="submit" size="lg" className="w-full" loading={login.isPending}>{t('Sign in')}</Button>
                <p className="text-center text-xs text-muted">{t('Forgot your password? Ask your admin to reset it.')}</p>
              </form>
            </TabsContent>
            <TabsContent value="pin">
              <PinSwitch outletId={lastOutletId ?? (Number(import.meta.env.VITE_DEFAULT_OUTLET_ID) || null)} onSignedIn={goHome} />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
