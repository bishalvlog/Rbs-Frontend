import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LockKeyhole, UtensilsCrossed } from 'lucide-react';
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
import { useSingleFlight } from '@/shared/hooks';
import { localDateTime } from '@/shared/lib/dates';
import { outletImageUrl } from '@/shared/lib/outletImages';
import { safeNext } from '@/shared/lib/redirect';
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
  const brandOutletId = lastOutletId ?? (Number(import.meta.env.VITE_DEFAULT_OUTLET_ID) || null);
  // the restaurant's own logo and banner, when this device has signed in before (404 until they are uploaded)
  const [missing, setMissing] = useState<{ logo?: boolean; banner?: boolean }>({});
  const logo = brandOutletId != null && !missing.logo ? outletImageUrl(brandOutletId, 'logo') : null;
  const banner = brandOutletId != null && !missing.banner ? outletImageUrl(brandOutletId, 'banner') : null;
  const login = useLogin();
  const once = useSingleFlight();
  const [show, setShow] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '', rememberMe: false },
  });

  const next = safeNext(params.get('next'));
  const goHome = () => {
    const me = useAuthStore.getState().user;
    if (!me) return;
    navigate(me.mustChangePassword ? '/profile?mustChange=1' : (next ?? homePath(me)), { replace: true });
  };

  if (user) return <Navigate to={next ?? homePath(user)} replace />;

  // validated locally first (nothing is sent with an empty or over-long field); one sign-in at a time
  const onSubmit = form.handleSubmit((values) =>
    once(async () => {
      setProblem(null);
      try {
        await login.mutateAsync(values);
        goHome();
      } catch (e) {
        if (isProblem(e)) setProblem(e);
        form.setValue('password', '');
      }
    }),
  );

  const errorText = problem
    ? problem.status === 423 && problem.lockoutEnd
      ? t('Too many failed attempts. Your account is locked until {{time}}.', {
          time: localDateTime(problem.lockoutEnd),
        })
      : problem.status === 429
        ? t('Too many sign-in attempts from this device. Wait a minute and try again.')
        : (problem.detail ?? problem.title)
    : null;

  const brandMark = logo ? (
    <img
      src={logo}
      alt=""
      className="rounded-input size-11 bg-white object-contain p-1"
      onError={() => setMissing((m) => ({ ...m, logo: true }))}
    />
  ) : (
    <span className="bg-accent text-accent-ink rounded-input grid size-11 place-items-center" aria-hidden>
      <UtensilsCrossed className="size-6" />
    </span>
  );

  return (
    <div className="tablet:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] grid min-h-dvh">
      <aside className="bg-sidebar text-sidebar-ink tablet:flex relative hidden flex-col gap-10 overflow-hidden px-14 py-12">
        {banner ? (
          <>
            <img
              src={banner}
              alt=""
              className="absolute inset-0 size-full object-cover"
              onError={() => setMissing((m) => ({ ...m, banner: true }))}
            />
            <div className="from-sidebar via-sidebar/70 to-sidebar/40 absolute inset-0 bg-gradient-to-t" aria-hidden />
          </>
        ) : (
          <svg
            viewBox="0 0 200 200"
            fill="none"
            aria-hidden
            className="absolute top-10 -right-28 size-[420px] opacity-90"
          >
            <g className="animate-breathe origin-center [transform-box:fill-box]">
              <circle cx="100" cy="100" r="96" stroke="var(--color-sidebar-line)" strokeWidth="2" />
            </g>
            <g className="animate-breathe origin-center [animation-delay:-4s] [transform-box:fill-box]">
              <circle cx="100" cy="100" r="70" stroke="var(--color-sidebar-line)" strokeWidth="2" />
            </g>
            <g className="animate-float">
              <path d="M40 104h120a60 60 0 0 1-120 0Z" fill="var(--color-accent)" />
              {[78, 100, 122].map((x, i) => (
                <path
                  key={x}
                  d={`M${x} 84c0-8 6-11 6-20`}
                  stroke="var(--color-accent)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="animate-steam"
                  style={{ animationDelay: `${i * 0.45}s` }}
                />
              ))}
            </g>
          </svg>
        )}
        <div className="font-display relative flex items-center gap-3 text-2xl font-bold">
          {brandMark}
          {t('Restaurant Billing System')}
        </div>
        <div className="animate-fade-up relative mt-auto max-w-lg [animation-delay:150ms]">
          <p className="text-accent text-[13px] font-semibold tracking-[0.12em] uppercase">
            {t('Restaurant billing & POS')}
          </p>
          <h1 className="font-display mt-4 text-[44px] leading-[1.05] font-semibold tracking-tight text-white">
            {t('From first order to final bill, in one place.')}
          </h1>
          <p className="text-sidebar-muted mt-5 text-[17px] leading-relaxed">
            {t(
              'Take orders at the table, send KOTs to the kitchen and print IRD-ready invoices with VAT and service charge.',
            )}
          </p>
        </div>
        <div className="animate-fade-up relative flex flex-wrap items-center gap-3 [animation-delay:300ms]">
          {[t('IRD-ready VAT bills'), t('Kitchen display'), t('Nepali and English')].map((f) => (
            <span key={f} className="rounded-full bg-white/8 px-3.5 py-2 text-[13px]">
              {f}
            </span>
          ))}
          <LanguageSwitch dark className="ms-auto" />
        </div>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="animate-fade-up w-full max-w-[400px]">
          <div className="tablet:hidden mb-8 flex items-center justify-between">
            {brandMark}
            <LanguageSwitch />
          </div>
          <h2 className="font-display text-[32px] leading-tight font-semibold tracking-tight">{t('Welcome back')}</h2>
          <p className="text-muted mt-2 mb-6 text-[15px]">{t('Sign in with your staff account or PIN.')}</p>
          {logoutReason === 'expired' && (
            <p className="rounded-input bg-warning-tint text-warning mb-4 p-3 text-sm">
              {t('Your session ended. Please sign in again.')}
            </p>
          )}
          <Tabs defaultValue="password">
            <TabsList variant="segmented" aria-label={t('Sign-in method')}>
              <TabsTrigger value="password">{t('Password')}</TabsTrigger>
              <TabsTrigger value="pin">{t('Staff PIN')}</TabsTrigger>
            </TabsList>
            <TabsContent value="password">
              <form onSubmit={(e) => void onSubmit(e)} className="space-y-4 pt-2" noValidate>
                <FormField
                  label={t('Username')}
                  error={form.formState.errors.username && t(form.formState.errors.username.message!)}
                >
                  <Input autoComplete="username" autoFocus className="h-12" {...form.register('username')} />
                </FormField>
                <div className="relative">
                  <FormField
                    label={t('Password')}
                    error={form.formState.errors.password && t(form.formState.errors.password.message!)}
                  >
                    <Input
                      type={show ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="h-12 pr-12"
                      {...form.register('password')}
                    />
                  </FormField>
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="text-muted absolute top-7 right-0.5 grid size-10 place-items-center pointer-coarse:size-12"
                    aria-label={show ? t('Hide password') : t('Show password')}
                    aria-pressed={show}
                  >
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.watch('rememberMe')}
                    onCheckedChange={(v) => form.setValue('rememberMe', !!v)}
                  />
                  {t('Keep me signed in on this device')}
                </label>
                {errorText && (
                  <p
                    className="bg-danger-tint text-danger rounded-input flex items-start gap-2 p-3 text-sm"
                    role="alert"
                  >
                    <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {errorText}
                  </p>
                )}
                <Button type="submit" size="xl" className="w-full" loading={login.isPending}>
                  {t('Sign in')}
                </Button>
                <p className="text-muted text-center text-xs">
                  {t('Forgot your password? Ask your admin to reset it.')}
                </p>
              </form>
            </TabsContent>
            <TabsContent value="pin">
              <PinSwitch outletId={brandOutletId} onSignedIn={goHome} />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
